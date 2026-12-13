import { account,getCities } from './site.js';
import { api,readState,saveState,requestId,today,tomorrow,dates,durationHours,indiaTime,fillDuration,enableCustomDuration } from './ui.js';
const form = document.querySelector('#enquiry-form');
const status = document.querySelector('#enquiry-status');
const submit = form.querySelector('button');
const selected = new URLSearchParams(location.search).get('vehicle') || readState('enquiry-vehicle');
if (selected) saveState('enquiry-vehicle',selected);
const prior = readState('trip') || {};
let vehicle, fingerprint, reference;
function refresh() {
  enableCustomDuration(form,'[data-days]');
  const window = dates(form.date.value,form.time.value,durationHours(form));
  form.returnTime.value = window ? indiaTime.format(window.end) : '';
  form.time.setCustomValidity(window && +window.pickup < Date.now() ? 'Choose a pickup time in the future (IST).':'');
  return window;
}
try {
  const [person,cities,option] = await Promise.all([account,getCities(),api('/vehicles/'+encodeURIComponent(selected||''))]);
  if (!person || !option.id) throw new Error('Choose a vehicle from the catalogue to request a quote.');
  vehicle = option;
  form.name.value = person.name;
  form.email.value = person.email;
  form.phone.value = person.phone || '';
  form.vehicleName.value = vehicle.name;
  form.city.add(new Option('Select a pickup city',''));
  form.destination.add(new Option('No destination selected',''));
  for (const city of cities) {
    if (option.sample || option.locations.some(location=>location.slug===city.slug)) form.city.add(new Option(city.name,city.slug));
    form.destination.add(new Option(city.name,city.slug));
  }
  form.city.value = prior.city || option.locations[0]?.slug || '';
  form.destination.value = prior.destination || '';
  form.date.min = today();
  form.date.value = prior.date >= today() ? prior.date : tomorrow();
  form.time.value = prior.time || '09:00';
  fillDuration(form,prior.hours || (option.category==='cab'?8:24));
  refresh();
  submit.disabled = false;
} catch (error) { status.textContent = error.message; }
form.addEventListener('input',refresh);
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if (!vehicle) return;
  const window = refresh();
  if (!window || +window.pickup < Date.now()) { form.reportValidity(); return; }
  const body = Object.fromEntries(new FormData(form));
  const { name,phone,city,destination,date,time,requirements } = body;
  const details = { name,phone,city,destination,date,time,requirements,hours:durationHours(form),vehicle:vehicle.id };
  const draft = JSON.stringify(details);
  if (draft !== fingerprint) { reference=requestId();fingerprint=draft; }
  submit.disabled = true;
  status.textContent = 'Sending your enquiry…';
  try {
    const receipt = await api('/enquiries',{ ...details,reference });
    const target = document.querySelector('#enquiry-receipt');
    target.querySelector('p').textContent = 'Reference '+receipt.reference+'. Lux Drive will review this request before confirming your booking.'+
      (receipt.emailStatus==='accepted'?' The mail server accepted the acknowledgement.':'');
    form.hidden = true;
    target.hidden = false;
    target.querySelector('h2').focus();
  } catch (error) { status.textContent=error.message; }
  finally { submit.disabled=false; }
});
