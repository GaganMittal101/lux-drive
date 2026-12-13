import { fail } from '../middleware/http.js';

export const validEmail = value => typeof value === 'string' && value.length < 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
export const validPhone = value => typeof value === 'string' && /^\+?[\d ().-]{7,24}$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, ''));
export const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function text(value, max, label, min = 1) {
  const cleaned = typeof value === 'string' ? value.trim() : '';
  if (cleaned.length < min || cleaned.length > max || cleaned.includes('\0')) fail(400, 'Enter a valid ' + label + '.');
  return cleaned;
}

export function integer(value, min, max, label) {
  const n = typeof value === 'number' || typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) fail(400, 'Enter a valid ' + label + '.');
  return n;
}

export function rentalWindow(data, future = true) {
  const { date, time } = data;
  const hours = integer(data.hours, 8, 720, 'rental duration');
  if (![8, 12, 24].includes(hours) && (hours < 48 || hours % 24)) fail(400, 'Choose a supported rental duration.');
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) fail(400, 'Enter a pickup date and time.');
  const plain = new Date(date+'T00:00:00Z');
  if (!Number.isFinite(+plain) || plain.toISOString().slice(0,10) !== date) fail(400, 'Enter a valid pickup date.');
  const pickup = new Date(date + 'T' + time + ':00+05:30');
  if (future && +pickup < Date.now()) fail(400, 'Choose a pickup time in the future (IST).');
  return { pickup, end: new Date(+pickup + hours * 3600000), hours };
}

export function assetPath(value, folder) {
  if (typeof value !== 'string' || value.length > 450 || !value.startsWith('/assets/' + folder + '/') ||
      !/^\/assets\/(?:[a-z\d-]+\/)+[a-z\d-]+\.(?:webp|jpe?g|png)$/i.test(value)) fail(400, 'Enter a valid project image path.');
  return value;
}
