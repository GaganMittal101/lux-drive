import { randomBytes } from 'node:crypto';
import { first, production, query } from '../config/db.js';
import { digest, fail } from './http.js';

const cookieName = 'lux_session';
const sessionHours = 12;
const rememberedHours = 24 * 21;
const options = { httpOnly:true, sameSite:'lax', secure:production, path:'/' };

export function cookie(req, name) {
  const part = req.get('Cookie')?.split(';').map(value => value.trim()).find(value => value.startsWith(name + '='));
  return part?.slice(name.length + 1) ?? '';
}

export async function accountSession(req, _res, next) {
  const token = cookie(req, cookieName);
  if (/^[0-9a-f]{64}$/.test(token)) {
    req.sessionHash = digest('session:' + token);
    req.account = await first(`SELECT u.id,u.name,u.email,u.phone,u.verified_at, a.user_id IS NOT NULL AS admin,
      s.mfa_verified,s.mfa_pending, a.mfa_secret
      FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN admins a ON a.user_id=u.id
      WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP(3) AND u.active`, [req.sessionHash]);
  }
  next();
}

export function requireAccount(req, _res, next) {
  if (!req.account?.mfa_verified) fail(401, 'Sign in to continue.');
  next();
}

export function requireAdmin(req, _res, next) {
  if (!req.account) fail(401,'Sign in as an administrator.');
  if (!req.account.admin || !req.account.mfa_verified) fail(403,'Verified administrator access is required.');
  next();
}

export async function createSession(req, res, account, remember, db) {
  if (req.sessionHash) await query('DELETE FROM sessions WHERE token_hash=?', [req.sessionHash], db);
  const token = randomBytes(32).toString('hex');
  const hours = remember && !account.admin ? rememberedHours : sessionHours;
  const maxAge = hours * 3600000;
  await query('INSERT INTO sessions (token_hash,user_id,mfa_verified,expires_at) VALUES (?,?,?,?)',
    [digest('session:' + token), account.id, !account.mfa, new Date(Date.now() + maxAge)], db);
  res.cookie(cookieName, token, { ...options, ...(remember && !account.admin ? { maxAge } : {}) });
}

export async function endSession(req, res) {
  if (req.sessionHash) await query('DELETE FROM sessions WHERE token_hash=?', [req.sessionHash]);
  res.clearCookie(cookieName, options);
}
