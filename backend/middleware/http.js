import { createHmac } from 'node:crypto';
import { origin, production, query, first, sessionSecret } from '../config/db.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const fail = (status, message) => { throw new HttpError(status, message); };
export const digest = value => createHmac('sha256', sessionSecret).update(String(value)).digest('hex');

export function checkRequest(req, _res, next) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const sentOrigin = req.get('Origin');
    const requestOrigin = req.protocol + '://' + req.get('Host');
    const allowedOrigin = sentOrigin === (origin || requestOrigin) || !production && sentOrigin === requestOrigin;
    if ((sentOrigin && !allowedOrigin) || ['cross-site', 'same-site'].includes(req.get('Sec-Fetch-Site'))) {
      return next(new HttpError(403, 'Please use this form from Lux Drive.'));
    }
    if (!req.is('application/json')) return next(new HttpError(415, 'Send the request as JSON.'));
  }
  next();
}

export function limit(scope, maximum, seconds = 60) {
  return async (req, res, next) => {
    const subject = digest(scope + ':' + (req.account?.id || req.ip));
    const bucket = Math.floor(Date.now() / (seconds * 1000));
    await query(`INSERT INTO rate_windows (subject,bucket,expires_at) VALUES (?,?,?)
      ON DUPLICATE KEY UPDATE attempts = attempts + 1`, [subject, bucket, new Date((bucket + 2) * seconds * 1000)]);
    const { attempts } = await first('SELECT attempts FROM rate_windows WHERE subject=? AND bucket=?', [subject, bucket]);
    if (attempts > maximum) {
      res.set('Retry-After', String(seconds));
      return next(new HttpError(429, 'Too many requests. Please wait a moment and try again.'));
    }
    next();
  };
}

export function handleErrors(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError || error.status && error.status < 500) return res.status(error.status).json({
    error: error instanceof HttpError ? error.message : error.status === 413 ? 'The request is too large.' : 'The request could not be read.',
  });
  console.error('Lux Drive request failed', req.method, error.code || error.name);
  res.status(503).json({ error: 'Lux Drive is temporarily unavailable. Please try again shortly.' });
}
