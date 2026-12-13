import { query, first, showSamples } from '../config/db.js';
import { fail } from '../middleware/http.js';
import { settings, profile, faqs } from '../models/content.js';
import { indiaDate, recordActivity } from '../services/activity.js';
import { text, uuid } from '../services/validation.js';
import { findVehicles } from '../models/catalogue.js';

const questions = {
  docs:/licen[cs]e|document|aadhaar|aadhar|passport|permit/iu,
  deposit:/deposit|refund|security/iu,
  mileage:/mileage|kilomet|\bkm\b|fuel|petrol|charge level|battery/iu,
  cancellation:/cancel|reschedul/iu,
  location:/pickup|route|location|district|where|destination|route|outstation/iu,
  price:/price|rate|rent cost|how much|hour|duration|day|\bcost\b|₹/iu,
  fleet:/available|availability|vehicle|\bcar\b|motorcycle|scooter|bike|recommend|driver|compare/iu,
  contact:/contact|\bphone\b|email|whatsapp|book now|i am ready|i'm ready/iu,
};
function redact(value) {
  return value.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g,'[email]').replace(/(?:\+?\d[\s().-]*){7,}/g,'[number]');
}

async function classify(question) {
  const key = process.env.OPENAI_API_KEY;
  const local = Object.entries(questions).find(([,pattern]) => pattern.test(question))?.[0];
  if (!key || local) return local;
  const daily = await first("SELECT COUNT(*) AS total FROM daily_activity WHERE activity_date=? AND kind='provider_answer'",[indiaDate()]);
  if (Number(daily.total) >= Number(process.env.ASSISTANT_DAILY_LIMIT || 500)) return null;
  try {
    await recordActivity('provider_answer');
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method:'POST',headers:{ Authorization:'Bearer ' + key,'Content-Type':'application/json' },
      body:JSON.stringify({ model:process.env.OPENAI_ASSISTANT_MODEL || 'gpt-4.1-mini',max_completion_tokens:12,
        messages:[
          { role:'system',content:'Classify this Lux Drive question. Respond only with one word: docs, deposit, mileage, cancellation, location, price, fleet, contact, or other.' },
          { role:'user',content:question },
        ] }),
      signal:AbortSignal.timeout(6000),
    });
    const data = response.ok && await response.json();
    const topic = data?.choices?.[0]?.message?.content?.trim().toLowerCase();
    return Object.hasOwn(questions,topic) ? topic : null;
  } catch { return null; }
}

export async function answer(req,res) {
  const question = redact(text(req.body.question,600,'rental question',2));
  const thread = req.body.thread;
  if (typeof thread !== 'string' || !uuid.test(thread)) fail(400,'Open a new chat and try again.');
  const data = await settings();
  let response;
  let action;
  if (req.account.admin) {
    if (/fleet|price|rental|availab/i.test(question)) {
      response = 'Manage listings, published rates and verified pickup windows in the admin dashboard. Confirm bookings from Enquiries after checking an available window.';
      action = { href:'/admin#vehicle', label:'Open fleet' };
    } else if (/chat|user|visit|today/i.test(question)) {
      const activity = await query('SELECT kind,COUNT(*) AS total FROM daily_activity WHERE activity_date=? GROUP BY kind',[indiaDate()]);
      const count = Object.fromEntries(activity.map(row => [row.kind,row.total]));
      response = 'Today in IST: ' + (count.visit || 0) + ' visitors, ' + (count.customer_signin || 0) + ' customer sign-ins and ' + (count.assistant || 0) + ' rental assistant replies.';
    } else {
      response = 'The dashboard has the fleet, enquiries, bookings, customer messages and website settings.';
      action = { href:'/admin',label:'Open dashboard' };
    }
  } else {
    const topic = await classify(question);
    const links = profile(data);
    const channel = { href:links.whatsapp || '/support',label:links.whatsapp ? 'Chat on WhatsApp' : 'Contact Us' };
    const paragraph = (await faqs()).find(row => row.question.toLowerCase().includes(({docs:'documents',deposit:'deposits',mileage:'mileage',cancellation:'cancel',location:'beyond'})[topic] || '_________________'));
    if (topic === 'contact') {
      await recordActivity('contact_reveal');
      response = 'Share your trip details with the Lux Drive team.' + (links.email ? ' Email ' + links.email + '.' : '') + (links.phone ? ' Call ' + links.phone + '.' : '');
      action = channel;
    } else if (['price','deposit','mileage','fleet'].includes(topic) && req.body.trip?.city) {
      let options = [];
      try { options = await findVehicles({ ...req.body.trip,limit:30,offset:0 }); }
      catch (error) { if (!error.status) throw error; }
      const name = typeof req.body.vehicle === 'string' ? req.body.vehicle : '';
      const chosen = (name ? options.filter(row => row.slug === name) : options).slice(0, 4);
      response = chosen.map(row => row.name + (row.sample ? ' (sample guide)' : '') + ': ' +
        (row.price == null ? 'ask for a quote' : '₹' + row.price + ' estimated rental') +
        (row.includedKm == null ? '' : ', ' + row.includedKm + ' km included') +
        (row.excessKm == null ? '' : ', ₹' + row.excessKm + ' per extra km') +
        (row.deposit == null ? '' : ', ₹' + row.deposit + ' deposit')).join('\n');
      response = response ? response + '\nConfirm the total and pickup arrangements with the rental team.' : 'No verified rate matches those trip details. Contact the team for a quote.';
      action = channel;
    } else {
      response = paragraph?.answer || (['price','fleet'].includes(topic) ? 'Choose a pickup city, vehicle type and dates in Find a Vehicle to compare current rates and options.' :
        'I can help with vehicles, rates, deposits, mileage and rental terms. For other requests, contact the rental team with your trip details.');
      action = ['price','fleet'].includes(topic) ? { href:'/solutions#find-vehicle',label:'Find a vehicle' } : channel;
    }
    await query('INSERT INTO assistance_messages (user_id,thread_id,question,answer) VALUES (?,?,?,?)',[req.account.id,thread,question,response]);
    await recordActivity('assistant');
  }
  res.json({ answer:response, action });
}
