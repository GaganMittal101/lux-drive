import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const parameters = { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 };
const dummySalt = randomBytes(16);
export const validPassword = value => typeof value === 'string' && value.length >= 12 && value.length <= 256;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 64, parameters);
  return salt.toString('hex') + ':' + key.toString('hex');
}

export async function checkPassword(password, encoded) {
  const parts = typeof encoded === 'string' && /^[a-f\d]{32}:[a-f\d]{128}$/i.test(encoded) ? encoded.split(':') : null;
  const actual = await derive(password, parts ? Buffer.from(parts[0], 'hex') : dummySalt, 64, parameters);
  return Boolean(parts && timingSafeEqual(actual, Buffer.from(parts[1], 'hex')));
}
