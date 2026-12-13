import { first, query, transaction } from '../config/db.js';
import { digest, fail } from '../middleware/http.js';
import { validEmail, uuid, text } from '../services/validation.js';
import { contactFields } from './enquiries.js';
import { issue, verify } from '../services/captcha.js';
import { mailEnabled } from '../services/mail.js';
import { enqueueContactMail, flushContactMail } from '../services/contact-mail.js';

export async function captcha(_req,res) { res.json(await issue()); }
const receipt = row => ({
  saved:true,
  emailStatus:!mailEnabled && row.customer_email_status === 'pending' ? 'unconfigured' : row.customer_email_status,
});
const findReceipt = reference => first('SELECT payload_hash,customer_email_status FROM contact_messages WHERE reference=?',[reference]);

export async function contactReceipt(req,res) {
  if (!uuid.test(req.params.reference)) fail(404,'This receipt was not found.');
  const row = await findReceipt(req.params.reference);
  if (!row) fail(404,'This receipt was not found.');
  res.json(receipt(row));
}

function replay(row,hash,res) {
  if (row?.payload_hash !== hash) fail(409,'The message has changed. Start a new submission.');
  return res.json(receipt(row));
}

export async function submitContact(req,res) {
  const { reference,email } = req.body;
  if (typeof reference !== 'string' || !uuid.test(reference) || !validEmail(email)) fail(400,'Enter a valid email address and try again.');
  const { name,phone } = contactFields(req.body);
  const subject = text(req.body.subject,150,'subject',2).replace(/[\r\n]+/g,' ');
  const message = text(req.body.message,2000,'message',10);
  const hash = digest(JSON.stringify([name,email,phone,subject,message]));
  const previous = await findReceipt(reference);
  if (previous) return replay(previous,hash,res);
  if (!await verify(req.body.captcha)) return res.status(400).json({ error:'Complete the “I’m not a robot” check before sending.',captchaRequired:true });
  try {
    await transaction(async db=>{
      const row = await query(`INSERT INTO contact_messages
        (reference,payload_hash,name,email,phone,subject,message,admin_email_status,customer_email_status)
        VALUES (?,?,?,?,?,?,?,'pending','pending')`,[reference,hash,name,email,phone,subject,message],db);
      await enqueueContactMail({ id:row.insertId },db);
    });
  } catch (error) {
    if (error.code !== 'ER_DUP_ENTRY') throw error;
    return replay(await findReceipt(reference),hash,res);
  }
  flushContactMail();
  res.status(201).json(receipt({ customer_email_status:'pending' }));
}
