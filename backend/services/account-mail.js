import { randomBytes } from 'node:crypto';
import { origin, query } from '../config/db.js';
import { digest } from '../middleware/http.js';
import { accountMailEnabled, sendMail } from './mail.js';

export async function issueAccountToken(table,id,minutes) {
  const token = randomBytes(32).toString('hex');
  await query(`INSERT INTO ${table} (token_hash,user_id,expires_at) VALUES (?,?,?)`,
    [digest(token),id,new Date(Date.now() + minutes * 60000)]);
  return token;
}

export async function sendPasswordReset(user) {
  if (!accountMailEnabled) return 'unconfigured';
  const token = await issueAccountToken('password_reset_tokens',user.id,30);
  return sendMail(user.email,'Reset your Lux Drive password',
    'Open the link within 30 minutes to choose a new password:\n' + origin + '/login#reset=' + token);
}
