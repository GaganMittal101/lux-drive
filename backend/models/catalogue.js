import { query, first, showSamples } from '../config/db.js';
import { fail } from '../middleware/http.js';
import { integer, rentalWindow, slug } from '../services/validation.js';

export const cityList = () => query('SELECT slug,name,image,popular_order AS popular FROM cities WHERE active ORDER BY name');
export const categoryList = () => query('SELECT id,name FROM vehicle_categories ORDER BY FIELD(id,\'car\',\'scooter\',\'motorcycle\',\'cab\'),name');
export const vehicleVisibility = 'v.active AND (NOT v.is_sample OR ?)';

export async function resolveCity(value, db) {
  if (!value || typeof value !== 'string' || value.length > 96 || !slug.test(value)) fail(400,'Choose a city from the directory.');
  const city = await first('SELECT id,name,slug FROM cities WHERE active AND slug=?', [value],db);
  if (!city) fail(400,'Choose a city from the directory.');
  return city;
}

const fields = `v.id,v.slug,v.name,v.description,v.seats,v.fuel,v.transmission,v.is_sample AS sample,
  v.category_id AS category, cat.name AS categoryName,
  (SELECT path FROM vehicle_images WHERE vehicle_id=v.id ORDER BY position LIMIT 1) AS image,
  (SELECT alt FROM vehicle_images WHERE vehicle_id=v.id ORDER BY position LIMIT 1) AS alt`;
export const intervals = `EXISTS (SELECT 1 FROM vehicle_availability a WHERE a.vehicle_id=v.id AND a.city_id=c.id
          AND a.verified_by IS NOT NULL AND a.starts_at<=? AND a.ends_at>=?)
        AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.vehicle_id=v.id AND b.status='confirmed'
          AND b.pickup_at<? AND b.return_at>?)`;

export async function findVehicles(filters) {
  const hasTrip = filters.city !== undefined || filters.date !== undefined || filters.time !== undefined;
  const tests = [vehicleVisibility];
  if (filters.publishable === 'true') tests.push('NOT v.is_sample');
  const params = [showSamples];
  for (const [input, values, column] of [
    ['category', ['car','scooter','motorcycle','cab'], 'category_id'],
    ['fuel', ['petrol','diesel','hybrid','electric','cng'], 'fuel'],
    ['transmission', ['manual','automatic'], 'transmission'],
  ]) {
    const value = filters[input];
    if (!value) continue;
    if (!values.includes(value)) fail(400,'Choose a valid ' + input + '.');
    tests.push('v.' + column + '=?');
    params.push(value);
  }
  if (filters.seats) {
    tests.push('v.seats>=?');
    params.push(integer(filters.seats,1,60,'seat count'));
  }
  const maxPrice = filters.maxPrice ? integer(filters.maxPrice,1,1000000,'maximum price') : null;
  const paging = ['LIMIT', String(integer(filters.limit || 48, 1, 60,'result limit')), 'OFFSET', String(integer(filters.offset ?? 0,0,10000,'result offset'))].join(' ');
  if (!hasTrip) {
    if (maxPrice) fail(400,'Enter your trip dates to filter by price.');
    if (filters.featured === 'true') {
      return query(`WITH featured AS (
        SELECT ${fields}, ROW_NUMBER() OVER (PARTITION BY v.category_id ORDER BY v.is_sample,v.name,v.id) AS category_rank
        FROM vehicles v JOIN vehicle_categories cat ON cat.id=v.category_id
        WHERE ${tests.join(' AND ')}
      ) SELECT featured.*,NULL AS price,NULL AS includedKm,NULL AS deposit,NULL AS available
        FROM featured WHERE category_rank=1 ORDER BY FIELD(category,'car','scooter','motorcycle','cab')`, params);
    }
    return query(`SELECT ${fields},NULL AS price,NULL AS includedKm,NULL AS deposit,NULL AS available
      FROM vehicles v JOIN vehicle_categories cat ON cat.id=v.category_id
      WHERE ${tests.join(' AND ')} ORDER BY v.is_sample,v.category_id,v.name ${paging}`, params);
  }
  const city = await resolveCity(filters.city);
  if (filters.destination) await resolveCity(filters.destination);
  const trip = rentalWindow(filters);
  const multiplier = trip.hours > 24 ? trip.hours / 24 : 1;
  const rateHours = Math.min(24,trip.hours);
  if (maxPrice) {
    tests.push('r.price * ? <= ?');
    params.push(multiplier, maxPrice);
  }
  return query(`SELECT ${fields},r.price * ? AS price,r.included_km * ? AS includedKm,
      r.extra_km_rate AS excessKm, r.deposit AS deposit,
      CASE WHEN v.is_sample THEN NULL WHEN ${intervals} THEN TRUE ELSE NULL END AS available
      FROM vehicles v JOIN vehicle_categories cat ON cat.id=v.category_id
      JOIN vehicle_locations l ON l.vehicle_id=v.id AND l.city_id=?
      JOIN cities c ON c.id=l.city_id
      LEFT JOIN rental_rates r ON r.vehicle_id=v.id AND r.city_id=c.id AND r.hours=?
      WHERE ${tests.join(' AND ')}
      ORDER BY v.is_sample,available IS NULL,r.price IS NULL,r.price,v.name ${paging}`,
  [multiplier,multiplier,trip.pickup,trip.end,trip.end,trip.pickup,city.id,rateHours,...params]);
}

export async function details(id) {
  const vehicle = await first(`SELECT ${fields} FROM vehicles v JOIN vehicle_categories cat ON cat.id=v.category_id
    WHERE v.slug=? AND ${vehicleVisibility}`, [id,showSamples]);
  if (!vehicle) fail(404,'This vehicle could not be found.');
  const [images, locations] = await Promise.all([
    query('SELECT path,alt FROM vehicle_images WHERE vehicle_id=? ORDER BY position', [vehicle.id]),
    query('SELECT c.slug,c.name FROM vehicle_locations l JOIN cities c ON c.id=l.city_id WHERE l.vehicle_id=? AND c.active ORDER BY c.name', [vehicle.id]),
  ]);
  return { ...vehicle, images, locations };
}
