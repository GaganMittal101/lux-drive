import { api,node,link,image,saveState,readState,inr,indiaTime,today,tomorrow,dates,durationHours,fillDuration,enableCustomDuration } from './ui.js';
import { getCities } from './site.js';

const search = document.querySelector('#trip-search');
const filters = document.querySelector('#fleet-filters');
const results = document.querySelector('#fleet-results');
const status = document.querySelector('#fleet-status');
const searchStatus = document.querySelector('#trip-status');
const more = document.querySelector('#fleet-more');
const details = document.querySelector('#vehicle-dialog');
const home = document.body.classList.contains('home-page');
const parameters = new URLSearchParams(location.search);
const pageSize = 8;
const allowed = new Set(['','car','scooter','motorcycle','cab']);
const defaults = { city:'',cityName:'',destination:'',destinationName:'',category:'',date:tomorrow(),time:'09:00',hours:24 };
let selected = { ...defaults,...readState('trip') };
if (parameters.has('city')) selected.city = parameters.get('city');
if (parameters.has('destination')) selected.destination = parameters.get('destination');
if (parameters.has('type') && allowed.has(parameters.get('type'))) {
  selected.category = parameters.get('type');
  if (selected.category === 'cab') selected.hours = 8;
}
if (!selected.date || selected.date < today()) selected.date = tomorrow();
let trip = null;
let offset = 0;
let sequence = 0;
let request;

function updateForm() {
  search.category.value = allowed.has(selected.category) ? selected.category : '';
  filters.category.value = search.category.value;
  search.date.min = today();
  search.date.value = selected.date;
  search.time.value = selected.time;
  fillDuration(search,selected.hours);
  document.querySelector('#pickup-value').textContent = selected.cityName || 'Choose city';
  document.querySelector('#destination-value').textContent = selected.destinationName || 'Add a city';
  refreshTrip();
}
function refreshTrip() {
  enableCustomDuration(search,'[data-duration-days]');
  Object.assign(selected,{ category:search.category.value,date:search.date.value,time:search.time.value,hours:durationHours(search) });
  const window = dates(selected.date,selected.time,selected.hours);
  if (selected.date >= today() && window && +window.pickup >= Date.now()) search.time.setCustomValidity('');
  else if (selected.date && selected.time) search.time.setCustomValidity('Choose a pickup date and time in the future (IST).');
  document.querySelector('#return-time').textContent = window ? indiaTime.format(window.end) : 'Select duration';
  saveState('trip',selected);
  return window;
}
function specs(row) {
  return [
    row.seats ? row.seats+' seats' : '',
    row.fuel ? row.fuel === 'cng' ? 'CNG' : row.fuel[0].toUpperCase()+row.fuel.slice(1) : '',
    row.transmission ? row.transmission[0].toUpperCase()+row.transmission.slice(1) : '',
  ].filter(Boolean).join(' · ');
}
function quoteLink(row) {
  const button = link('Request a Quote','/enquiry?vehicle='+encodeURIComponent(row.slug),'button dark');
  button.addEventListener('click',()=>saveState('enquiry-vehicle',row.slug));
  return button;
}
function card(row) {
  const item = node('article',undefined,'card vehicle-card');
  if (row.image) item.append(image(row.image,row.alt||row.name,540,540));
  item.append(node('p',row.categoryName,'category-label'),node('h3',row.name));
  const summary = specs(row);
  if (summary) item.append(node('p',summary,'vehicle-specs'));
  item.append(node('p',row.price == null ? 'Ask for a quote' : inr.format(row.price)+' estimated rental','vehicle-rate'));
  if (row.includedKm != null) item.append(node('p',row.includedKm+' km included'+(row.excessKm != null ? ' · '+inr.format(row.excessKm)+'/extra km':''),'note'));
  if (row.deposit != null) item.append(node('p',inr.format(row.deposit)+' security deposit','note'));
  item.append(node('p',row.sample ? 'Sample guide • availability unverified' : row.available ? 'Verified window • booking approval required' : 'Availability on request','note'));
  const actions = node('div',undefined,'form-actions');
  actions.append(link('View Details','/vehicles/'+encodeURIComponent(row.slug),'button outline'),quoteLink(row));
  item.append(actions);
  return item;
}
async function browse(reset = true) {
  if (reset) offset = 0;
  const current = ++sequence;
  request?.abort();
  request = new AbortController();
  const showHighlights = home && !trip;
  filters.hidden = showHighlights;
  document.querySelector('[data-full-fleet]').hidden = !showHighlights;
  const values = new URLSearchParams();
  for (const [key,value] of Object.entries({ ...trip,...Object.fromEntries(new FormData(filters)),offset,limit:pageSize+1 })) if (value !== '' && value !== null) values.set(key,value);
  if (showHighlights) values.set('featured','true');
  results.setAttribute('aria-busy','true');
  status.textContent = 'Checking the catalogue…';
  more.hidden = true;
  if (reset) results.replaceChildren();
  try {
    const { vehicles } = await api('/vehicles?'+values,undefined,{ signal:request.signal });
    if (current !== sequence) return;
    const visible = vehicles.slice(0,pageSize);
    for (const row of visible) results.append(card(row));
    offset += visible.length;
    more.hidden = showHighlights || vehicles.length <= pageSize;
    status.textContent = !results.children.length ? 'No vehicles match these details. Change the filters or contact us for help.' :
      trip ? 'Showing options for '+selected.cityName+'. Confirm the final price and availability with Lux Drive.' : '';
  } catch (error) {
    if (current === sequence && error.name !== 'AbortError') status.textContent = error.message;
  } finally { if (current === sequence) results.setAttribute('aria-busy','false'); }
}
function startSearch(scroll) {
  const window = refreshTrip();
  if (!selected.city) {
    searchStatus.textContent = 'Choose a pickup city before searching.';
    if (scroll) search.querySelector('[data-city-mode=pickup]').focus();
    return;
  }
  if (!window || +window.pickup < Date.now()) {
    searchStatus.textContent = 'Choose a pickup time in the future (IST).';
    if (scroll) search.reportValidity();
    return;
  }
  searchStatus.textContent = '';
  trip = { city:selected.city,destination:selected.destination,date:selected.date,time:selected.time,hours:selected.hours };
  filters.category.value = selected.category;
  filters.maxPrice.disabled = false;
  browse();
  if (scroll) {
    document.querySelector('#fleet-title').focus({ preventScroll:true });
    document.querySelector('#browse-vehicles').scrollIntoView();
  }
}

search.addEventListener('input',()=>{
  if (search.category.value === 'cab' && selected.category !== 'cab' && search.duration.value === '24') search.duration.value = '8';
  refreshTrip();
});
search.addEventListener('submit',event=>{ event.preventDefault(); startSearch(true); });
search.addEventListener('reset',()=>{
  setTimeout(()=>{
    selected = { ...defaults };
    trip = null;
    filters.reset();
    filters.maxPrice.disabled = true;
    updateForm();
    searchStatus.textContent = '';
    browse();
  });
});
filters.addEventListener('submit',event=>{ event.preventDefault(); browse(); });
filters.addEventListener('change',()=>{
  search.category.value = filters.category.value;
  refreshTrip();
  browse();
});
more.addEventListener('click',()=>browse(false));
document.addEventListener('lux-city',event=>{
  const { slug,name,mode } = event.detail;
  if (mode === 'destination') Object.assign(selected,{ destination:slug,destinationName:name });
  if (mode === 'pickup') Object.assign(selected,{ city:slug,cityName:name });
  if (mode === 'explore') {
    Object.assign(selected,{ destination:slug,destinationName:name });
    if (!selected.city) Object.assign(selected,{ city:slug,cityName:name });
  }
  updateForm();
  document.querySelector('#find-vehicle').scrollIntoView();
  if (selected.city && mode !== 'destination' || mode === 'destination' && trip) startSearch(false);
});
updateForm();
try {
  const cities = await getCities();
  selected.cityName = cities.find(city=>city.slug===selected.city)?.name || '';
  selected.destinationName = cities.find(city=>city.slug===selected.destination)?.name || '';
  updateForm();
} catch { searchStatus.textContent = 'The pickup city directory is temporarily unavailable.'; }
if (selected.city && parameters.has('city')) startSearch(false);
else browse();

const slug = location.pathname.startsWith('/vehicles/') ? location.pathname.split('/')[2] : '';
if (details && slug) {
  const target = document.querySelector('#vehicle-details');
  details.showModal();
  try {
    const row = await api('/vehicles/'+encodeURIComponent(slug));
    document.querySelector('#vehicle-detail-title').textContent = row.name;
    if (row.images.length) {
      const gallery = node('div',undefined,'detail-gallery');
      for (const item of row.images) gallery.append(image(item.path,item.alt,540,540));
      target.append(gallery);
    }
    target.append(node('p',row.description));
    const summary = specs(row);
    if (summary) target.append(node('p',summary));
    if (row.locations.length) target.append(node('p','Pickup options: '+row.locations.map(city=>city.name).join(', ')));
    if (row.sample) target.append(node('p','Sample guide vehicle. Confirm the actual model and availability with Lux Drive.','note'));
    const actions = node('div',undefined,'form-actions');
    const ask = node('button','Ask the Assistant','button outline');
    ask.type = 'button';
    ask.addEventListener('click',()=>{
      details.close();
      document.dispatchEvent(new CustomEvent('lux-assistant',{detail:{ slug:row.slug,category:row.category }}));
    });
    actions.append(quoteLink(row),ask);
    target.append(actions);
  } catch (error) { target.textContent = error.message; }
}
