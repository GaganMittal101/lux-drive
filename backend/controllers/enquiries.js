import { first, query, transaction, showSamples } from '../config/db.js';
import { fail } from '../middleware/http.js';
import { resolveCity } from '../models/catalogue.js';
import { integer, text, validPhone, rentalWindow, uuid } from '../services/validation.js';
import { sendMail, mailEnabled } from '../services/mail.js';

export function contactFields(data) {
  const name = text(data.name,100,'full name',2);
  const phone = text(data.phone,24,'mobile number');
  if (!validPhone(phone)) fail(400,'Enter a valid mobile number.');
  return { name, phone };
}

const publicReceipt = row => ({ reference:row.reference,status:row.status,emailStatus:row.email_status });
export async function requestQuote(req,res) {
  const { reference, vehicle } = req.body;
  if (typeof reference !== 'string' || !uuid.test(reference)) fail(400,'Try sending this enquiry again.');
  const replay = await first('SELECT reference,status,email_status,user_id FROM enquiries WHERE reference=?',[reference]);
  if (replay) {
    if (replay.user_id !== req.account.id) fail(409,'Please start a new enquiry.');
    return res.json(publicReceipt(replay));
  }
  const isVehicle = integer(vehicle,1,4294967295,'vehicle');
  const trip = rentalWindow(req.body);
  const { name,phone } = contactFields(req.body);
  const requirements = text(req.body.requirements ?? '',1500,'additional requirements',0);
  const pickup = await resolveCity(req.body.city);
  const destination = req.body.destination ? await resolveCity(req.body.destination) : null;
  const option = await first(`SELECT v.id,v.name,v.is_sample FROM vehicles v WHERE v.id=? AND v.active AND (NOT v.is_sample OR ?)
    AND (v.is_sample OR EXISTS (SELECT 1 FROM vehicle_locations l WHERE l.vehicle_id=v.id AND l.city_id=?))`,
    [isVehicle,showSamples,pickup.id]);
  if (!option) fail(404,'This vehicle could not be requested for the selected city.');
  try {
    await query(`INSERT INTO enquiries (reference,user_id,vehicle_id,city_id,destination_id,customer_name,email,phone,
      pickup_at,return_at,hours,requirements,email_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [reference,req.account.id,option.id,pickup.id,destination?.id ?? null,name,req.account.email,phone,trip.pickup,trip.end,trip.hours,requirements,mailEnabled?'pending':'unconfigured']);
  } catch (error) {
    if (error.code !== 'ER_DUP_ENTRY') throw error;
    const existing = await first('SELECT reference,status,email_status,user_id FROM enquiries WHERE reference=?',[reference]);
    if (existing?.user_id !== req.account.id) fail(409,'Please start a new enquiry.');
    return res.json(publicReceipt(existing));
  }
  const status = await sendMail(req.account.email,'Lux Drive received your rental enquiry',
    'Hello ' + name + ',\n\nWe received your enquiry for ' + option.name + ' in ' + pickup.name +
    '. We will check the trip details and availability.\n\nReference ' + reference + '\n\nLux Drive');
  await query('UPDATE enquiries SET email_status=? WHERE reference=?',[status,reference]);
  res.status(201).json(publicReceipt({ reference,status:'received',email_status:status }));
}

export async function customerHistory(req,res) {
  const enquiries = await query(`SELECT e.reference,e.status,e.pickup_at AS pickup,e.return_at AS returnAt,v.name AS vehicle,c.name AS city,
    d.name AS destination,b.status AS bookingStatus,b.total_price AS bookingPrice
    FROM enquiries e JOIN vehicles v ON v.id=e.vehicle_id JOIN cities c ON c.id=e.city_id
    LEFT JOIN cities d ON d.id=e.destination_id LEFT JOIN bookings b ON b.enquiry_id=e.id
    WHERE e.user_id=? ORDER BY e.created_at DESC,e.id DESC LIMIT 50`, [req.account.id]);
  res.json({ enquiries });
}

export async function approveBooking(req,res) {
  const enquiry = integer(req.params.id,1,4294967295,'enquiry');
  const price = integer(req.body.price,1,100000000,'confirmed total');
  if (req.body.approved !== true) fail(400,'Confirm the availability and final quote first.');
  const outcome = await transaction(async db => {
    const record = await first('SELECT * FROM enquiries WHERE id=? FOR UPDATE', [enquiry],db);
    if (!record || !['received','reviewing'].includes(record.status)) fail(409,'This enquiry is no longer awaiting approval.');
    if (+record.pickup_at <= Date.now()) fail(409,'The pickup time has passed.');
    const vehicle = await first('SELECT id,active,is_sample FROM vehicles WHERE id=? FOR UPDATE',[record.vehicle_id],db);
    if (!vehicle?.active || vehicle.is_sample) fail(409,'Approve bookings only for verified active vehicles.');
    const window = await first(`SELECT id FROM vehicle_availability WHERE vehicle_id=? AND city_id=?
      AND verified_by IS NOT NULL AND starts_at<=? AND ends_at>=? LIMIT 1 FOR UPDATE`,
      [vehicle.id,record.city_id,record.pickup_at,record.return_at],db);
    if (!window) fail(409,'Add an approved availability window before confirming.');
    const overlap = await first(`SELECT id FROM bookings WHERE vehicle_id=? AND status='confirmed'
      AND pickup_at<? AND return_at>? LIMIT 1 FOR UPDATE`,[vehicle.id,record.return_at,record.pickup_at],db);
    if (overlap) fail(409,'This vehicle has another booking during this trip.');
    const created = await query(`INSERT INTO bookings (enquiry_id,vehicle_id,city_id,pickup_at,return_at,total_price,approved_by)
      VALUES (?,?,?,?,?,?,?)`,[record.id,vehicle.id,record.city_id,record.pickup_at,record.return_at,price,req.account.id],db);
    await query("UPDATE enquiries SET status='approved' WHERE id=?",[enquiry],db);
    return created.insertId;
  });
  res.status(201).json({ id:outcome,status:'confirmed' });
}

async function enquiryAccess(req) {
  const reference = req.params.reference;
  if (!uuid.test(reference)) fail(404,'This enquiry could not be found.');
  const record = await first('SELECT id,user_id FROM enquiries WHERE reference=?',[reference]);
  if (!record || !req.account.admin && record.user_id !== req.account.id) fail(404,'This enquiry could not be found.');
  return record.id;
}

export async function enquiryMessages(req,res) {
  const id = await enquiryAccess(req);
  const rows = await query(`SELECT id,sender_role AS role,message,created_at AS created
    FROM enquiry_messages WHERE enquiry_id=? ORDER BY id DESC LIMIT 60`,[id]);
  res.json({ messages:rows.reverse() });
}

export async function sendEnquiryMessage(req,res) {
  const id = await enquiryAccess(req);
  const message = text(req.body.message,1500,'message',2);
  await query('INSERT INTO enquiry_messages (enquiry_id,sender_id,sender_role,message) VALUES (?,?,?,?)',
    [id,req.account.id,req.account.admin?'operator':'customer',message]);
  res.status(201).json({ saved:true });
}
