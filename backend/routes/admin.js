import { Router } from 'express';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { first, query, transaction } from '../config/db.js';
import { fail, limit } from '../middleware/http.js';
import { requireAdmin } from '../middleware/session.js';
import { approveBooking } from '../controllers/enquiries.js';
import { assetPath, integer, slug, text, validEmail, validPhone, uuid } from '../services/validation.js';
import { indiaDate } from '../services/activity.js';
import { retryContactMail } from '../services/contact-mail.js';
import { sendPasswordReset } from '../services/account-mail.js';

export const uploads = process.env.UPLOAD_DIR || fileURLToPath(new URL('../../uploads/',import.meta.url));
export const admin = Router();
admin.use(requireAdmin);
const group = {
  vehicle:{ title:'Vehicles',table:'vehicles',fields:{ slug:'slug',category_id:'category',name:100,description:900,seats:'?seats',fuel:'?fuel',transmission:'?transmission',active:'check' }, order:'name' },
  images:{title:'Vehicle images',table:'vehicle_images',fields:{vehicle_id:'vehicle',path:'vehicleImage',alt:180,position:'number'}},
  locations:{title:'Vehicle locations',table:'vehicle_locations',fields:{vehicle_id:'vehicle',city_id:'city'}},
  rates:{title:'Rental rates',table:'rental_rates',fields:{vehicle_id:'vehicle',city_id:'city',hours:'package',price:'positive',included_km:'?number',extra_km_rate:'?number',deposit:'?money'}},
  availability:{title:'Availability',table:'vehicle_availability',fields:{vehicle_id:'vehicle',city_id:'city',starts_at:'date',ends_at:'date'}},
  cities:{title:'Cities',table:'cities',fields:{slug:'slug',name:100,image:'?cityImage',popular_order:'?order',active:'check'},order:'name'},
  services:{title:'Services',table:'services',fields:{slug:'slug',title:120,description:850,category_id:'?category',image:'?scene',active:'check',position:'number'}},
  slides:{title:'Slider images',table:'slider_images',fields:{placement:'placement',position:'number',path:'scene',alt:180,title:120,description:'?description',active:'check'}},
  faqs:{title:'FAQs',table:'faqs',fields:{question:200,answer:1500,position:'number',active:'check'}},
};
const list = {
  category:['car','scooter','motorcycle','cab'], placement:['home','about'],
  transmission:['automatic','manual'], fuel:['petrol','diesel','hybrid','electric','cng'], package:['8','12','24'],
};
const titles = {
  customers:'Customers', enquiries:'Enquiries', bookings:'Bookings', messages:'Contact messages',
  chats:'Assistant history', settings:'Business and website settings',
};
const settingsFields = {
  business_phone:'Public phone', business_email:'Public business email', business_location:'Location', site_description:'Website description',
  about_intro:'About introduction', about_story:'Our story',about_vision:'Our vision',about_mission:'Our mission',
  travel_policy:'Rental policy',social_facebook:'Facebook URL',social_instagram:'Instagram URL',social_x:'X URL',social_linkedin:'LinkedIn URL',
};
const processField = (value,type,key) => {
  const title = key.replaceAll('_',' ');
  if (type === 'check') return value === true || value === 1;
  if (typeof type === 'number') return text(value,type,title);
  const optional = type.startsWith('?');
  const base = optional ? type.slice(1) : type;
  if (optional && (value == null || value === '')) return base === 'description' ? '' : null;
  if (list[base]) {
    if (!list[base].includes(String(value))) fail(400,'Choose a valid ' + title + '.');
    return String(value);
  }
  if (base === 'slug') {
    if (typeof value !== 'string' || value.length > 96 || !slug.test(value)) fail(400,'Use a slug with lowercase letters, numbers and hyphens.');
    return value;
  }
  const numeric = {
    vehicle:[1,4294967295],city:[1,4294967295],positive:[1,1000000],number:[0,30000],money:[0,1000000],seats:[1,60],order:[1,45],
  }[base];
  if (numeric) return integer(value,...numeric,title);
  if (base === 'date') {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) fail(400,'Enter ' + title + ' in IST.');
    const date = new Date(value + ':00+05:30');
    if (!Number.isFinite(+date) || new Date(+date+19800000).toISOString().slice(0,16) !== value) fail(400,'Enter a valid ' + title + '.');
    return date;
  }
  if (base === 'description') return text(value,750,title,0);
  if (typeof value === 'string' && value.startsWith('/assets/uploads/')) return assetPath(value,'uploads');
  return assetPath(value,({ vehicleImage:'vehicles',cityImage:'cities',scene:'images' })[base]);
};
function resource(key) {
  if (!Object.hasOwn(group,key)) fail(404,'This admin tool could not be found.');
  return group[key];
}

admin.get('/overview', async (_req,res) => {
  const [activity,counts] = await Promise.all([
    query('SELECT kind,COUNT(*) AS total FROM daily_activity WHERE activity_date=? GROUP BY kind',[indiaDate()]),
    first(`SELECT (SELECT COUNT(*) FROM enquiries WHERE status='received') AS enquiries,
       (SELECT COUNT(*) FROM contact_messages WHERE status='new') AS messages,
       (SELECT COUNT(*) FROM bookings WHERE status='confirmed') AS confirmed,
       (SELECT COUNT(*) FROM vehicles WHERE active AND NOT is_sample) AS liveVehicles`),
  ]);
  res.json({ activity,counts });
});

admin.get('/tools', async (_req,res) => {
  const [vehicles,cities] = await Promise.all([
    query('SELECT id,name,is_sample FROM vehicles ORDER BY name'),
    query('SELECT id,name FROM cities ORDER BY name'),
  ]);
  res.json({ group,titles,settingsFields,list,vehicles,cities });
});
admin.post('/uploads', limit('admin-uploads',12,60), async (req,res) => {
  const { data } = req.body;
  if (typeof data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) fail(400,'Choose a WebP, PNG or JPEG image.');
  const bytes = Buffer.from(data,'base64');
  if (bytes.length < 32 || bytes.length > 1500000) fail(400,'Choose an image smaller than 1.5 MB.');
  const ext = bytes.subarray(0,4).toString() === 'RIFF' && bytes.subarray(8,12).toString() === 'WEBP' ? 'webp'
    : bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a' ? 'png'
    : bytes.subarray(0,3).toString('hex') === 'ffd8ff' ? 'jpg' : null;
  if (!ext) fail(400,'Choose a WebP, PNG or JPEG image.');
  const name = createHash('sha256').update(bytes).digest('hex') + '.' + ext;
  await mkdir(uploads,{ recursive:true });
  try { await writeFile(join(uploads,name),bytes,{ flag:'wx',mode:0o640 }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  res.status(201).json({ path:'/assets/uploads/' + name });
});

admin.get('/data/:name', async (req,res) => {
  const name = req.params.name;
  const offset = integer(req.query.offset ?? 0,0,100000,'page offset');
  const paging = ' LIMIT 45 OFFSET '+offset;
  const reads = {
    customers:`SELECT u.id,u.name,u.email,u.phone,u.active,u.created_at FROM users u
      LEFT JOIN admins a ON a.user_id=u.id WHERE a.user_id IS NULL ORDER BY u.created_at DESC`,
    enquiries:`SELECT e.id,e.reference,e.customer_name,e.email,e.phone,v.name AS vehicle,e.pickup_at,e.return_at,c.name AS city,
      d.name AS destination,e.requirements,e.status,e.email_status,e.created_at,v.is_sample FROM enquiries e
      JOIN vehicles v ON v.id=e.vehicle_id JOIN cities c ON c.id=e.city_id LEFT JOIN cities d ON d.id=e.destination_id ORDER BY e.created_at DESC`,
    bookings:`SELECT b.id,e.reference,b.pickup_at,b.return_at,b.total_price,b.status,e.customer_name,v.name AS vehicle
      FROM bookings b JOIN enquiries e ON e.id=b.enquiry_id JOIN vehicles v ON v.id=b.vehicle_id ORDER BY b.created_at DESC`,
    messages:'SELECT id,name,email,phone,subject,message,status,admin_email_status,customer_email_status,created_at FROM contact_messages ORDER BY created_at DESC',
    chats:`SELECT t.id,t.thread_id,u.name,t.question,t.answer,t.created_at FROM assistance_messages t JOIN users u ON u.id=t.user_id
      WHERE t.created_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY ORDER BY t.created_at DESC`,
    settings:'SELECT name,value FROM website_settings ORDER BY name',
  };
  if (Object.hasOwn(reads,name)) return res.json({ rows:await query(reads[name] + (name === 'settings' ? '' : paging)) });
  const config = resource(name);
  const order = config.order || (name === 'locations' ? 'vehicle_id,city_id' : 'id DESC');
  return res.json({ rows:await query('SELECT * FROM ' + config.table + ' ORDER BY ' + order + paging) });
});

admin.post('/data/:name/save', async (req,res) => {
  const name = req.params.name;
  if (name === 'settings') {
    for (const [key,value] of Object.entries(req.body)) {
      if (!Object.hasOwn(settingsFields,key)) continue;
      const cleaned = text(value,2000,'setting',0);
      if (cleaned && key === 'business_email' && !validEmail(cleaned)) fail(400,'Enter a valid public email.');
      if (cleaned && key === 'business_phone' && !validPhone(cleaned)) fail(400,'Enter a valid public phone.');
      if (cleaned && key.startsWith('social_') && !/^https:\/\//.test(cleaned)) fail(400,'Social profiles must use HTTPS.');
    }
    await transaction(async db => {
      for (const [key,value] of Object.entries(req.body)) if (Object.hasOwn(settingsFields,key)) {
        await query('INSERT INTO website_settings (name,value) VALUES (?,?) ON DUPLICATE KEY UPDATE value=?',[key,value.trim(),value.trim()],db);
      }
    });
    return res.json({ saved:true });
  }
  const config = resource(name);
  const keys = Object.keys(config.fields);
  const values = keys.map(key => processField(req.body[key],config.fields[key],key));
  if (name === 'availability') {
    if (+values[3] <= +values[2]) fail(400,'Availability must end after it starts.');
    const vehicle = await first('SELECT is_sample FROM vehicles WHERE id=?',[values[0]]);
    if (!vehicle || vehicle.is_sample) fail(400,'Availability applies to verified live vehicles.');
    if (req.body.verified !== true) fail(400,'Confirm the availability before saving.');
    keys.push('verified_by');
    values.push(req.account.id);
  }
  try {
    if (req.body.id && name !== 'locations') {
      await query('UPDATE ' + config.table + ' SET ' + keys.map(k=>k+'=?').join(',') + ' WHERE id=?',
        [...values,integer(req.body.id,1,4294967295,'record')]);
    } else {
      await query('INSERT INTO ' + config.table + ' (' + keys.join(',') + ') VALUES (' + keys.map(()=>'?').join(',') + ')',values);
    }
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') fail(409,'A record already uses these details.');
    if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.code === 'ER_ROW_IS_REFERENCED_2') fail(409,'Check the linked vehicle, city or rental record.');
    throw error;
  }
  res.json({ saved:true });
});

admin.post('/data/:name/remove', async (req,res) => {
  const name = req.params.name;
  const config = resource(name);
  const id = name === 'locations' ? integer(req.body.vehicle_id,1,4294967295,'vehicle') : integer(req.body.id,1,4294967295,'record');
  const address = name === 'locations' ? 'vehicle_id=? AND city_id=?' : 'id=?';
  const params = name === 'locations' ? [id,integer(req.body.city_id,1,4294967295,'city')] : [id];
  try {
    if (name === 'vehicle' || name === 'cities') await query('UPDATE ' + config.table + ' SET active=FALSE WHERE ' + address,params);
    else await query('DELETE FROM ' + config.table + ' WHERE ' + address,params);
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') fail(409,'This record is linked to a booking or enquiry.');
    throw error;
  }
  res.json({ saved:true });
});

admin.post('/enquiries/:id/approve', approveBooking);
admin.post('/messages/:id/retry-email',limit('admin-contact-retry',12,600),async (req,res)=>{
  await retryContactMail(integer(req.params.id,1,4294967295,'contact message'));
  res.json({ message:'Pending emails queued for delivery.' });
});
admin.post('/customers/:id/send-password-reset',limit('admin-password-reset',6,900),async (req,res)=>{
  const { id } = req.params;
  if (!uuid.test(id)) fail(404,'This customer account is unavailable.');
  const user = await first(`SELECT u.id,u.email FROM users u LEFT JOIN admins a ON a.user_id=u.id
    WHERE u.id=? AND u.active AND a.user_id IS NULL`,[id]);
  if (!user) fail(404,'This customer account is unavailable.');
  const result = await sendPasswordReset(user);
  if (result === 'unconfigured') fail(503,'Configure the mail sender and website address to send password resets.');
  if (result !== 'accepted') fail(503,'The mail server did not accept the password reset. Try again later.');
  res.json({ message:'Password reset email sent.' });
});
admin.post('/record/:name', async (req,res) => {
  const name = req.params.name;
  const { status } = req.body;
  if (name === 'customers') {
    const { id,active } = req.body;
    if (typeof id !== 'string' || !uuid.test(id) || typeof active !== 'boolean') fail(400,'Choose a customer account.');
    await transaction(async db => {
      const updated = await query(`UPDATE users u LEFT JOIN admins a ON a.user_id=u.id SET u.active=?
        WHERE u.id=? AND a.user_id IS NULL`,[active,id],db);
      if (updated.affectedRows && !active) await query('DELETE FROM sessions WHERE user_id=?',[id],db);
    });
  } else {
    const states = { enquiries:['reviewing','declined'],bookings:['cancelled','completed'],messages:['reviewed','closed'] };
    const table = { enquiries:'enquiries',bookings:'bookings',messages:'contact_messages' }[name];
    if (!Object.hasOwn(states,name) || !states[name].includes(status)) fail(400,'Choose a valid update.');
    const current = { enquiries:" AND status IN ('received','reviewing')",bookings:" AND status='confirmed'",messages:'' }[name];
    const guard = name === 'bookings' && status === 'completed' ? ' AND return_at <= UTC_TIMESTAMP(3)' : '';
    const changed = await query('UPDATE '+table+' SET status=? WHERE id=?'+current+guard,[status,integer(req.body.id,1,4294967295,'record')]);
    if (!changed.affectedRows) fail(409,'This status update is unavailable for the selected record.');
  }
  res.json({ saved:true });
});

admin.get('/enquiries.csv', async (_req,res) => {
  const rows = await query(`SELECT reference,customer_name,email,phone,status,pickup_at,return_at,created_at FROM enquiries ORDER BY id DESC LIMIT 10000`);
  const columns = ['reference','customer_name','email','phone','status','pickup_at','return_at','created_at'];
  const value = item => {
    const content = item instanceof Date ? item.toISOString() : String(item ?? '');
    return '"' + (/^[\s=+\-@]/.test(content) ? "'" : '') + content.replaceAll('"','""') + '"';
  };
  res.attachment('lux-drive-enquiries.csv').type('text/csv').send([columns.join(','), ...rows.map(row=>columns.map(name=>value(row[name])).join(','))].join('\r\n'));
});
