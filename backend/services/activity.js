import { randomBytes } from 'node:crypto';
import { production, query } from '../config/db.js';
import { digest } from '../middleware/http.js';
import { cookie } from '../middleware/session.js';

export const indiaDate = () => new Intl.DateTimeFormat('sv-SE', { timeZone:'Asia/Kolkata' }).format(new Date());

export function recordActivity(kind, identifier = randomBytes(16).toString('hex')) {
  return query('INSERT IGNORE INTO daily_activity (activity_date,kind,actor) VALUES (?,?,?)', [indiaDate(), kind, digest(identifier)]);
}

export async function recordVisit(req, res) {
  let actor = cookie(req, 'lux_visit');
  if (!/^[a-f0-9]{32}$/.test(actor)) {
    actor = randomBytes(16).toString('hex');
    res.cookie('lux_visit', actor, { httpOnly:true, sameSite:'lax', secure:production, maxAge: 30 * 86400000 });
  }
  await recordActivity('visit', actor);
  res.sendStatus(204);
}
