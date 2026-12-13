import readline from 'node:readline/promises';
import { Writable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import { first, pool, query, transaction } from '../config/db.js';
import { hashPassword, validPassword, checkPassword } from './passwords.js';
import { validEmail } from './validation.js';

async function prompt(label, hidden = false) {
  process.stdout.write(label);
  const output = hidden ? new Writable({ write(_chunk,_encoding,done) { done(); } }) : process.stdout;
  const terminal = readline.createInterface({ input:process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
  try { return await terminal.question(''); }
  finally { terminal.close(); if (hidden) process.stdout.write('\n'); }
}
try {
  const email = (await prompt('Administrator email: ')).trim().toLowerCase();
  if (!validEmail(email)) throw new Error('Enter a valid email.');
  const current = await first('SELECT id,password_hash FROM users WHERE email=?', [email]);
  const name = current ? '' : (await prompt('Administrator name: ')).trim();
  const password = await prompt(current ? 'Current password: ' : 'New password (at least 12 characters): ',true);
  if (!validPassword(password) || current && !await checkPassword(password,current.password_hash) || !current && (!name || name.length > 100)) throw new Error('The supplied account details were invalid.');
  if (!current && password !== await prompt('Confirm password: ',true)) throw new Error('Passwords did not match.');
  const id = current?.id || randomUUID();
  const hash = current ? null : await hashPassword(password);
  await transaction(async db => {
    if (!current) await query('INSERT INTO users (id,name,email,password_hash,verified_at) VALUES (?,?,?,?,UTC_TIMESTAMP(3))', [id,name,email,hash],db);
    const added = await query('INSERT IGNORE INTO admins (user_id) VALUES (?)', [id],db);
    if (added.affectedRows) await query('DELETE FROM sessions WHERE user_id=?', [id],db);
  });
  console.log('Administrator is ready. Open /admin/login directly.');
} catch (error) {
  console.error(error.code || error.message);
  process.exitCode = 1;
} finally { await pool.end(); }
