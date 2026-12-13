import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import QRCode from 'qrcode';
import { first, origin, query, transaction } from '../config/db.js';
import { fail, digest, limit } from '../middleware/http.js';
import { createSession, endSession, requireAccount } from '../middleware/session.js';
import { validEmail, validPhone, text } from '../services/validation.js';
import { hashPassword, checkPassword, validPassword } from '../services/passwords.js';
import { generateAuthenticator, matchAuthenticator, mfaRequired, sealAuthenticator } from '../services/owner-mfa.js';
import { accountMailEnabled, sendMail } from '../services/mail.js';
import { recordActivity } from '../services/activity.js';
import { issueAccountToken, sendPasswordReset } from '../services/account-mail.js';

export const auth = Router();
const verifyCustomerEmail = process.env.REQUIRE_EMAIL_VERIFICATION === 'true';
if (verifyCustomerEmail && !accountMailEnabled) throw new Error('Enable SMTP and PUBLIC_ORIGIN for customer email verification.');

const safeAccount = ({ id, name, email, phone, admin }) => ({ id,name,email,phone,role:admin ? 'admin' : 'customer' });
const canChange = ({ password, confirmation }) => validPassword(password) && password === confirmation;

auth.get('/features', (_req, res) => res.json({ accountMailEnabled, verifyCustomerEmail }));
auth.get('/session', (req,res) => res.json({ account:req.account?.mfa_verified ? safeAccount(req.account) : null }));
auth.get('/me', requireAccount, (req,res) => res.json(safeAccount(req.account)));
auth.post('/register', limit('register', 12, 900), async (req, res) => {
  if (req.account?.mfa_verified) fail(409,'Sign out to create another account.');
  const { email, phone, password } = req.body;
  const name = text(req.body.name, 100, 'full name', 2);
  if (!validEmail(email) || !validPhone(phone)) fail(400,'Enter a valid email address and mobile number.');
  if (!canChange(req.body)) fail(400,'Use a password of at least 12 characters and confirm it.');
  const id = randomUUID();
  try {
    await query('INSERT INTO users (id,name,email,phone,password_hash,verified_at) VALUES (?,?,?,?,?,?)',
      [id, name, email.toLowerCase(), phone, await hashPassword(password), verifyCustomerEmail ? null : new Date()]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') fail(409,'An account with that email already exists. Sign in or reset your password.');
    throw error;
  }
  await recordActivity('customer_signup', id);
  if (verifyCustomerEmail) {
    const token = await issueAccountToken('verification_tokens', id, 60);
    const status = await sendMail(email, 'Verify your Lux Drive email', 'Open this link to verify your Lux Drive account:\n' + origin + '/login#verify=' + token);
    return res.status(201).json({ redirect:'/login', registration:status === 'accepted' ? 'verify' : 'resend' });
  }
  res.status(201).json({ redirect:'/login', registration:'created' });
});

for (const [path, adminOnly] of [['/login',false],['/admin-login',true]]) {
  auth.post(path, limit('signin', 22, 900), async (req,res) => {
    const { email, password, remember } = req.body;
    if (!validEmail(email) || typeof password !== 'string' || password.length > 256) fail(400,'Enter your email and password.');
    const user = await first(`SELECT u.id,u.password_hash,u.verified_at,a.user_id IS NOT NULL AS admin
      FROM users u LEFT JOIN admins a ON a.user_id=u.id WHERE u.email=? AND u.active`, [email.toLowerCase()]);
    if (!await checkPassword(password,user?.password_hash) || !user || adminOnly && !user.admin) fail(401,'Email or password is incorrect.');
    if (verifyCustomerEmail && !user.admin && !user.verified_at) fail(403,'Verify your email to sign in.');
    user.mfa = user.admin && mfaRequired;
    await createSession(req,res,user,remember === true);
    if (!user.admin) await recordActivity('customer_signin');
    res.json({ redirect:user.mfa ? '/admin/security' : user.admin ? '/admin' : '/' });
  });
}

auth.post('/logout', async (req,res) => { await endSession(req,res); res.json({ redirect:'/' }); });
auth.post('/reset/request', limit('reset',7,900), async (req,res) => {
  if (!accountMailEnabled) fail(503,'Password reset email is unavailable. Contact the rental team.');
  if (!validEmail(req.body.email)) fail(400,'Enter a valid email address.');
  const user = await first('SELECT id,email FROM users WHERE email=? AND active', [req.body.email.toLowerCase()]);
  if (user) await sendPasswordReset(user);
  res.json({ message:'If the address matches an account, check your email for a reset link.' });
});

auth.post('/verify/request', limit('verify-resend', 6,900), async (req,res) => {
  if (!accountMailEnabled) fail(503,'Verification email is unavailable.');
  if (!validEmail(req.body.email)) fail(400,'Enter a valid email address.');
  const user = await first('SELECT id,email FROM users WHERE email=? AND active AND verified_at IS NULL', [req.body.email.toLowerCase()]);
  if (user) {
    const token = await issueAccountToken('verification_tokens',user.id,60);
    await sendMail(user.email,'Verify your Lux Drive email','Verify your account:\n' + origin + '/login#verify=' + token);
  }
  res.json({ message:'If verification is required, check your email.' });
});

for (const [purpose,table] of [['reset','password_reset_tokens'],['verify','verification_tokens']]) {
  auth.post('/' + purpose + '/complete', limit(purpose + '-token',12,900), async (req,res) => {
    if (typeof req.body.token !== 'string' || !/^[0-9a-f]{64}$/.test(req.body.token)) fail(400,'This link is invalid or expired.');
    if (purpose === 'reset' && !canChange(req.body)) fail(400,'Use a password of at least 12 characters and confirm it.');
    const encoded = purpose === 'reset' ? await hashPassword(req.body.password) : null;
    await transaction(async db => {
      const record = await first(`SELECT user_id FROM ${table} WHERE token_hash=? AND expires_at>UTC_TIMESTAMP(3) FOR UPDATE`, [digest(req.body.token)],db);
      if (!record) fail(400,'This link is invalid or expired.');
      if (encoded) {
        await query('UPDATE users SET password_hash=? WHERE id=?', [encoded,record.user_id],db);
        await query('DELETE FROM sessions WHERE user_id=?', [record.user_id],db);
      } else await query('UPDATE users SET verified_at=UTC_TIMESTAMP(3) WHERE id=?', [record.user_id],db);
      await query(`DELETE FROM ${table} WHERE user_id=?`, [record.user_id],db);
    });
    res.json({ message:purpose === 'reset' ? 'Password updated. Sign in with your new password.' : 'Email verified. You can now sign in.' });
  });
}

auth.get('/mfa/state', (req,res) => {
  if (!mfaRequired || !req.account?.admin) fail(403,'An authenticator session is required.');
  res.json({ needsSetup:!req.account.mfa_verified && !req.account.mfa_secret && mfaRequired });
});
auth.post('/mfa/setup', limit('mfa-setup',8,900), async (req,res) => {
  const account = req.account;
  if (!account?.admin || account.mfa_verified || account.mfa_secret || !mfaRequired) fail(403,'Sign in again to set up your authenticator.');
  const { secret,key } = generateAuthenticator();
  const issuer = 'Lux Drive';
  const parameters = new URLSearchParams({ secret:key, issuer, algorithm:'SHA1', digits:'6', period:'30' });
  const label = encodeURIComponent(issuer) + ':' + encodeURIComponent(account.email);
  const qrCode = await QRCode.toDataURL('otpauth://totp/' + label + '?' + parameters, { width:240, margin:4 });
  const pending = await query('UPDATE sessions SET mfa_pending=? WHERE token_hash=? AND NOT mfa_verified AND expires_at>UTC_TIMESTAMP(3)',
    [sealAuthenticator(secret,account.id),req.sessionHash]);
  if (!pending.affectedRows) fail(403,'Sign in again to set up your authenticator.');
  res.json({ key, qrCode });
});
auth.post('/mfa/verify', limit('mfa-verify',10,900), async (req,res) => {
  const account = req.account;
  if (!mfaRequired || !account?.admin) fail(403,'An authenticator session is required.');
  if (account.mfa_verified) return res.json({ redirect:'/admin' });
  await transaction(async db => {
    const session = await first('SELECT mfa_pending,mfa_verified FROM sessions WHERE token_hash=? AND expires_at>UTC_TIMESTAMP(3) FOR UPDATE',
      [req.sessionHash],db);
    if (!session) fail(401,'Your session expired. Sign in again.');
    if (session.mfa_verified) return;
    const secret = account.mfa_secret || session.mfa_pending;
    const counter = matchAuthenticator(secret,account.id,req.body.code);
    if (counter == null) fail(401,'Use the current six-digit code from the Lux Drive entry in your authenticator app.');
    const updated = await query(`UPDATE admins SET mfa_secret=COALESCE(mfa_secret,?),mfa_counter=?
      WHERE user_id=? AND mfa_counter<? AND mfa_secret <=> ?`, [secret,counter,account.id,counter,account.mfa_secret],db);
    if (!updated.affectedRows) fail(401,'That code was used already. Try the next code.');
    await query('UPDATE sessions SET mfa_verified=TRUE,mfa_pending=NULL WHERE token_hash=?', [req.sessionHash],db);
  });
  res.json({ redirect:'/admin' });
});
auth.post('/password', requireAccount, limit('password-edit',6,900), async (req,res) => {
  const { current, password } = req.body;
  if (typeof current !== 'string' || current.length > 256 || !canChange(req.body)) fail(400,'Enter the current password and confirm a new password of at least 12 characters.');
  const user = await first('SELECT password_hash FROM users WHERE id=?', [req.account.id]);
  if (!await checkPassword(current,user.password_hash)) fail(401,'Current password is incorrect.');
  const hash = await hashPassword(password);
  await transaction(async db => {
    const update = await query('UPDATE users SET password_hash=? WHERE id=? AND password_hash=?', [hash,req.account.id,user.password_hash],db);
    if (!update.affectedRows) fail(409,'The password changed. Please sign in again.');
    await query('DELETE FROM sessions WHERE user_id=? AND token_hash<>?', [req.account.id, req.sessionHash],db);
  });
  res.json({ message:'Password updated.' });
});
