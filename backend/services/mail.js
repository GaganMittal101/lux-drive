import nodemailer from 'nodemailer';
import { origin } from '../config/db.js';

const env = process.env;
const host = env.SMTP_HOST?.trim();
const user = env.SMTP_USER?.trim();
const pass = env.SMTP_PASS;
const sender = env.SMTP_FROM?.trim() || user;
const smtpPort = Number(env.SMTP_PORT || 587);
const validPort = Number.isInteger(smtpPort) && smtpPort >= 1 && smtpPort <= 65535;
const smtpConfigured = Boolean(host && sender && validPort && Boolean(user) === Boolean(pass));
const transport = smtpConfigured ? nodemailer.createTransport({
  host,
  port: smtpPort,
  secure: env.SMTP_SECURE === 'true' || smtpPort === 465,
  requireTLS: env.SMTP_REQUIRE_TLS !== 'false' && smtpPort !== 465,
  auth: user ? { user, pass } : undefined,
  connectionTimeout: 5500,
  greetingTimeout: 5500,
  socketTimeout: 6500,
}) : null;

const apiKey = env.BREVO_API_KEY?.trim();
const apiSender = env.BREVO_FROM?.trim();
const useBrevo = Boolean(apiKey && apiSender);

export const mailEnabled = useBrevo || smtpConfigured;
export const accountMailEnabled = mailEnabled && Boolean(origin);

function brevoRequest(path, message) {
  return fetch(`https://api.brevo.com/v3${path}`, {
    method: message ? 'POST' : 'GET',
    headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: message ? JSON.stringify(message) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(6500),
  });
}

export async function verifyMailConnection() {
  if (useBrevo) {
    const response = await brevoRequest('/account');
    await response.body?.cancel();
    if (!response.ok) throw new Error(`Brevo returned HTTP ${response.status}. Check the API key and its permissions.`);
    return 'Brevo API authentication verified. Submit a test message to check the sender and delivery.';
  }
  if (!transport) throw new Error('Configure SMTP or set both BREVO_API_KEY and BREVO_FROM.');
  await transport.verify();
  return 'SMTP connection and authentication verified.';
}

export async function sendMail(to, subject, text, replyTo, messageId) {
  if (!mailEnabled || !to) return 'unconfigured';
  try {
    if (useBrevo) {
      const response = await brevoRequest('/smtp/email', {
        sender: { name: 'Lux Drive', email: apiSender },
        to: [{ email: to }], subject, textContent: text,
        ...(replyTo ? { replyTo: { email: replyTo } } : {}),
      });
      if (!response.ok) {
        await response.body?.cancel();
        console.error('Brevo mail request failed', response.status);
        return 'failed';
      }
      const result = await response.json();
      return typeof result.messageId === 'string' && result.messageId ? 'accepted' : 'failed';
    }
    const response = await transport.sendMail({ from: sender, to, subject, text, replyTo, messageId });
    return response.accepted?.length ? 'accepted' : 'failed';
  } catch (error) {
    console.error('Mail request failed', error.code || error.name);
    return 'failed';
  }
}
