import { randomUUID } from 'node:crypto';
import { first, query, transaction } from '../config/db.js';
import { fail } from '../middleware/http.js';
import { settings } from '../models/content.js';
import { mailEnabled, sendMail } from './mail.js';
import { validEmail } from './validation.js';

const retryMinutes = [1, 5, 20, 60, 240];
const fromDomain = process.env.PUBLIC_ORIGIN ? new URL(process.env.PUBLIC_ORIGIN).hostname : 'lux-drive.local';
let inFlight;

export async function enqueueContactMail(message, db, retry = false) {
  const rows = [];
  if (message.customer_email_status !== 'accepted') rows.push([message.id,'customer']);
  if (message.admin_email_status !== 'accepted') rows.push([message.id,'team']);
  for (const [id,audience] of rows) {
    await query(`INSERT INTO contact_mail_jobs (message_id,audience) VALUES (?,?)
      ON DUPLICATE KEY UPDATE
      attempts=IF(state='failed',0,attempts),
      next_attempt_at=IF(state='failed',UTC_TIMESTAMP(3),next_attempt_at),
      state=IF(state='failed','pending',state)`, [id,audience],db);
  }
  if (retry && rows.length) await query(`UPDATE contact_messages SET
    customer_email_status=IF(customer_email_status='accepted','accepted','pending'),
    admin_email_status=IF(admin_email_status='accepted','accepted','pending') WHERE id=?`,[message.id],db);
  return rows.length;
}

async function claim() {
  return transaction(async db => {
    const ready = await query(`SELECT id,message_id,audience,attempts FROM contact_mail_jobs
      WHERE state='pending' AND next_attempt_at<=UTC_TIMESTAMP(3) AND (lease_until IS NULL OR lease_until<=UTC_TIMESTAMP(3))
      ORDER BY next_attempt_at,id LIMIT 4 FOR UPDATE SKIP LOCKED`,[],db);
    if (!ready.length) return [];
    const token = randomUUID();
    await query(`UPDATE contact_mail_jobs SET lease_token=?,lease_until=UTC_TIMESTAMP(3) + INTERVAL 2 MINUTE
      WHERE id IN (${ready.map(()=>'?').join(',')})`,[token,...ready.map(row=>row.id)],db);
    return ready.map(job=>({ ...job,token }));
  });
}

function compose(contact,audience,recipient) {
  if (audience === 'customer') return [
    contact.email,
    'Lux Drive received your query',
    'Hello ' + contact.name + ',\n\nThank you for contacting Lux Drive. Your query has been submitted.\n\nSubject: ' +
      contact.subject + '\n\nOur team will review your message and reply if we need more details.\n\nLux Drive',
    recipient,
  ];
  return [
    recipient,
    'New Lux Drive query — ' + contact.subject,
    'Name: ' + contact.name + '\nEmail: ' + contact.email + '\nPhone: ' + contact.phone +
      '\nSubject: ' + contact.subject + '\n\n' + contact.message,
    contact.email,
  ];
}

async function send(job,teamAddress) {
  const contact = await first('SELECT reference,name,email,phone,subject,message FROM contact_messages WHERE id=?',[job.message_id]);
  if (!contact) return;
  const mail = compose(contact,job.audience,teamAddress);
  const result = validEmail(mail[0])
    ? await sendMail(...mail,'<' + contact.reference + '.' + job.audience + '@' + fromDomain + '>')
    : 'unconfigured';
  const attempts = job.attempts + (result === 'unconfigured' ? 0 : 1);
  const state = result === 'accepted' ? 'accepted' : attempts > retryMinutes.length ? 'failed' : 'pending';
  const wait = result === 'unconfigured' ? 10 : retryMinutes[attempts - 1] || 0;
  const nextAttempt = new Date(Date.now() + wait * 60000);
  const statusColumn = job.audience === 'customer' ? 'customer_email_status' : 'admin_email_status';
  await transaction(async db => {
    await first('SELECT id FROM contact_messages WHERE id=? FOR UPDATE',[job.message_id],db);
    const updated = await query(`UPDATE contact_mail_jobs SET state=?,attempts=?,next_attempt_at=?,lease_until=NULL,lease_token=NULL
      WHERE id=? AND lease_token=?`,[state,attempts,nextAttempt,job.id,job.token],db);
    if (updated.affectedRows) {
      await query('UPDATE contact_messages SET '+statusColumn+'=? WHERE id=?',
        [result === 'unconfigured' ? 'unconfigured' : state,job.message_id],db);
    }
  });
}

export function flushContactMail() {
  if (!mailEnabled) return;
  if (!inFlight) inFlight = (async ()=>{
    const jobs = await claim();
    if (!jobs.length) return;
    const configuredInbox = process.env.CONTACT_EMAIL?.trim();
    const email = validEmail(configuredInbox) ? configuredInbox : (await settings()).business_email;
    const teamAddress = validEmail(email) ? email : undefined;
    const results = await Promise.allSettled(jobs.map(job=>send(job,teamAddress)));
    for (const result of results) if (result.status === 'rejected') {
      console.error('Contact mail job could not finish',result.reason.code || result.reason.name);
    }
  })().catch(error=>console.error('Contact mail worker could not finish',error.code || error.name)).finally(()=>{inFlight=undefined;});
  return inFlight;
}

export function startContactMailer() {
  if (!mailEnabled) return ()=>{};
  flushContactMail();
  const timer = setInterval(flushContactMail,5000).unref();
  return async ()=>{
    clearInterval(timer);
    await inFlight;
  };
}

export async function retryContactMail(id) {
  if (!mailEnabled) fail(503,'Configure the mail sender before sending confirmations.');
  await transaction(async db=>{
    const message = await first('SELECT id,customer_email_status,admin_email_status FROM contact_messages WHERE id=? FOR UPDATE',[id],db);
    if (!message) fail(404,'The contact message was not found.');
    if (!await enqueueContactMail(message,db,true)) fail(409,'Both messages have already been accepted by the mail server.');
    // A processing job keeps its lease when an operator requests a retry.
    await query(`UPDATE contact_mail_jobs SET next_attempt_at=UTC_TIMESTAMP(3)
      WHERE message_id=? AND state='pending' AND (lease_until IS NULL OR lease_until<=UTC_TIMESTAMP(3))`,[id],db);
  });
  flushContactMail();
}
