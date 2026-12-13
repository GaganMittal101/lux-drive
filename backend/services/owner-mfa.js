import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const encodedKey = process.env.APP_SECURITY_KEY;
const encryptionKey = encodedKey && /^[a-f0-9]{64}$/i.test(encodedKey) ? Buffer.from(encodedKey, 'hex') : null;
export const mfaAvailable = Boolean(encryptionKey);
export const mfaRequired = process.env.REQUIRE_OWNER_MFA === 'true';
if ((encodedKey || mfaRequired) && !mfaAvailable) throw new Error('Set APP_SECURITY_KEY to 64 hexadecimal characters for owner MFA.');

export function generateAuthenticator() {
  const secret = randomBytes(20);
  let bits = 0;
  let value = 0;
  let key = '';
  for (const byte of secret) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      key += alphabet[(value >>> bits) & 31];
    }
  }
  return { secret, key };
}

export function sealAuthenticator(secret, accountId) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey, iv);
  cipher.setAAD(Buffer.from(accountId));
  const ciphertext = Buffer.concat([cipher.update(secret), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}

function unseal(data, accountId) {
  const packed = Buffer.from(data, 'base64');
  const cipher = createDecipheriv('aes-256-gcm', encryptionKey, packed.subarray(0, 12));
  cipher.setAAD(Buffer.from(accountId));
  cipher.setAuthTag(packed.subarray(12, 28));
  return Buffer.concat([cipher.update(packed.subarray(28)), cipher.final()]);
}

export function matchAuthenticator(data, accountId, code) {
  if (!mfaAvailable || !data || typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
  const secret = unseal(data, accountId);
  const current = Math.floor(Date.now() / 30000);
  const counterBytes = Buffer.alloc(8);
  for (const counter of [current, current - 1, current + 1]) {
    counterBytes.writeBigUInt64BE(BigInt(counter));
    const digest = createHmac('sha1', secret).update(counterBytes).digest();
    const offset = digest.at(-1) & 15;
    const digits = String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
    if (timingSafeEqual(Buffer.from(digits), Buffer.from(code))) return counter;
  }
  return null;
}
