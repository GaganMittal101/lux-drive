import { randomInt, randomUUID } from 'node:crypto';
import { first, origin, query, transaction } from '../config/db.js';
import { uuid } from './validation.js';

const { RECAPTCHA_SITE_KEY:siteKey, RECAPTCHA_SECRET_KEY:secret } = process.env;
export const googleCaptcha = Boolean(siteKey && secret);
if ((siteKey || secret || process.env.REQUIRE_RECAPTCHA === 'true') && (!googleCaptcha || !origin)) {
  throw new Error('Set both reCAPTCHA keys and PUBLIC_ORIGIN to use Google reCAPTCHA.');
}
export async function issue() {
  if (googleCaptcha) return { provider:'google',siteKey };
  const id = randomUUID();
  const a = randomInt(2,10), b = randomInt(2,10);
  await query('INSERT INTO captcha_challenges (id,answer,expires_at) VALUES (?,?,?)', [id,a+b,new Date(Date.now()+600000)]);
  return { provider:'local',id,prompt:'What is ' + a + ' + ' + b + '?' };
}
export async function verify(proof) {
  if (googleCaptcha) {
    if (typeof proof?.token !== 'string' || !proof.token || proof.token.length > 4096) return false;
    try {
      const response = await fetch('https://www.google.com/recaptcha/api/siteverify',{
        method:'POST',body:new URLSearchParams({ secret,response:proof.token }),signal:AbortSignal.timeout(5500),
      });
      const data = response.ok && await response.json();
      return data.success === true && data.hostname === new URL(origin).hostname;
    } catch { return false; }
  }
  if (typeof proof?.id !== 'string' || !uuid.test(proof.id) || !/^\d{1,2}$/.test(proof.answer)) return false;
  return transaction(async db => {
    const row = await first('SELECT answer FROM captcha_challenges WHERE id=? AND expires_at>UTC_TIMESTAMP(3) FOR UPDATE',[proof.id],db);
    if (!row) return false;
    await query('DELETE FROM captcha_challenges WHERE id=?',[proof.id],db);
    return row.answer === Number(proof.answer);
  });
}
