import { api,node,link,image,icon,saveState,readState,today,tomorrow,requestId } from './ui.js';

const nav = document.querySelector('#public-nav');
const menu = document.querySelector('.nav-toggle');
const small = matchMedia('(max-width: 800px)');
function closeMenu() {
  menu.hidden = !small.matches;
  nav.hidden = small.matches;
  nav.toggleAttribute('data-collapsible',small.matches);
  menu.setAttribute('aria-expanded','false');
  menu.setAttribute('aria-label','Open menu');
}
menu.addEventListener('click',()=>{
  const open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open?'Close menu':'Open menu');
  nav.hidden = !open;
});
document.addEventListener('keydown',event=>{
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { closeMenu(); menu.focus(); }
});
closeMenu();
small.addEventListener('change',closeMenu);
const normalize = path => path.replace(/\/index\.html$/,'/').replace(/\.html$/,'').replace(/\/$/,'') || '/';
for (const item of nav.querySelectorAll('a')) {
  if (normalize(item.pathname) === normalize(location.pathname) || item.pathname === '/solutions' && location.pathname.startsWith('/vehicles')) {
    item.setAttribute('aria-current','page');
  }
}
const signIn = document.querySelector('[data-signin]');
const profile = document.querySelector('[data-profile]');
const signOut = document.querySelector('[data-logout]');
let currentAccount;
export const account = api('/auth/session').then(({ account:value }) => {
  if (!value) return null;
  currentAccount = value;
  signIn.hidden = true;
  profile.hidden = false;
  signOut.hidden = false;
  return value;
}).catch(() => {
  document.querySelector('.nav-status').textContent = 'The sign-in service is temporarily unavailable.';
  return null;
});
signOut.addEventListener('click', async ()=>{
  signOut.disabled = true;
  try {
    await api('/auth/logout',{});
    saveState('chat-greeting',null);
    saveState('assistant-vehicle',null);
    location.assign('/');
  } catch (error) {
    document.querySelector('.nav-status').textContent = error.message;
    signOut.disabled = false;
  }
});
document.querySelector('[data-year]').textContent = new Date().getFullYear();
export const contents = api('/content').then(data => {
  for (const element of document.querySelectorAll('[data-business]')) {
    const key = element.dataset.business;
    const value = data.profile[key];
    if (!value) continue;
    element.hidden = false;
    if (key === 'phone') element.href = 'tel:' + value.replace(/[^+\d]/g,'');
    if (key === 'email') element.href = 'mailto:' + value.split('@').map(encodeURIComponent).join('@');
    if (key === 'whatsapp') element.href = value;
    else element.textContent = value;
  }
  for (const item of document.querySelectorAll('[data-social-profile]')) {
    const href = data.profile.social[item.dataset.socialProfile];
    if (!href) continue;
    const anchor = link('',href,'social-icon');
    anchor.append(item.querySelector('img'));
    item.replaceChildren(anchor);
  }
  const map = document.querySelector('[data-business-map]');
  if (map && data.profile.location) {
    const url = new URL('https://www.google.com/maps/search/');
    url.search = new URLSearchParams({ api:'1',query:data.profile.location });
    map.href = url.href;
  }
  return data;
}).catch(()=>null);
if (location.pathname === '/' || location.pathname === '/index.html') api('/visit',{}).catch(()=>{});

let citiesPromise;
export function getCities() {
  if (!citiesPromise) citiesPromise = api('/cities').then(data=>data.cities).catch(error=>{ citiesPromise = undefined; throw error; });
  return citiesPromise;
}
const cityDialog = document.querySelector('#city-dialog');
const cityQuery = document.querySelector('#city-query');
const cityStatus = document.querySelector('#city-status');
const cityOptions = document.querySelector('#city-options');
const clearDestination = document.querySelector('#clear-destination');
let cityMode, cities;
const findCity = (items,filter) => items.filter(city=>city.name.toLowerCase().includes(filter.toLowerCase()));
export function selectCity(city, mode = 'explore') {
  const selected = { slug:city?.slug || '',name:city?.name || '' };
  if (cityDialog.open) cityDialog.close();
  if (document.querySelector('#trip-search')) {
    document.dispatchEvent(new CustomEvent('lux-city',{ detail:{ ...selected,mode } }));
  } else {
    const current = readState('trip') || {};
    if (mode === 'destination') Object.assign(current,{ destination:selected.slug,destinationName:selected.name });
    else Object.assign(current,{ city:selected.slug,cityName:selected.name });
    if (mode === 'explore') Object.assign(current,{ destination:selected.slug,destinationName:selected.name });
    saveState('trip',current);
    location.assign('/solutions?' + new URLSearchParams({ city:current.city || '',destination:current.destination || '' }) + '#find-vehicle');
  }
}
export function cityButton(city, callback) {
  const button = node('button',undefined,'city-list-button');
  button.type = 'button';
  if (city.image) button.append(image(city.image,'',64,42));
  else button.append(icon('pin',19));
  button.append(node('span',city.name),node('span','→'));
  button.lastElementChild.setAttribute('aria-hidden','true');
  button.addEventListener('click',()=>callback(city));
  return button;
}
function renderCities() {
  cityOptions.replaceChildren();
  const term = cityQuery.value.trim();
  const matches = findCity(cities || [],term);
  cityStatus.textContent = matches.length ? '' : 'No cities found. Try another name.';
  const append = (label,items) => {
    if (!items.length) return;
    cityOptions.append(node('h3',label));
    const list = node('ul',undefined,'city-options-grid');
    for (const city of items) {
      const row = node('li');
      row.append(cityButton(city,value=>selectCity(value,cityMode)));
      list.append(row);
    }
    cityOptions.append(list);
  };
  if (!term) append('Popular Cities',matches.filter(city=>city.popular).sort((a,b)=>a.popular-b.popular));
  append(term ? 'Search Results' : 'All Pickup Cities',matches);
  cityOptions.scrollTop = 0;
}
export async function openCities(mode = 'explore') {
  cityMode = mode;
  cityQuery.value = '';
  clearDestination.hidden = mode !== 'destination';
  document.querySelector('#city-dialog-title').textContent =
    mode === 'pickup' ? 'Select Pickup City' : mode === 'destination' ? 'Select Destination' : 'Find a City';
  if (!cityDialog.open) cityDialog.showModal();
  cityQuery.focus();
  cityStatus.textContent = 'Loading cities…';
  cityOptions.replaceChildren();
  try { cities = await getCities(); if (cityDialog.open) renderCities(); }
  catch { cityStatus.textContent = 'The city directory did not load. Close this box and try again.'; }
}
document.addEventListener('click',event=>{
  const trigger = event.target.closest('[data-city-mode]');
  if (trigger) openCities(trigger.dataset.cityMode);
});
cityQuery.addEventListener('input',renderCities);
document.querySelector('#city-clear').addEventListener('click',()=>{ cityQuery.value = ''; cityQuery.focus(); renderCities(); });
clearDestination.addEventListener('click',()=>selectCity(null,'destination'));

const assistant = document.querySelector('#assistant-dialog');
const chat = document.querySelector('#assistant-form');
const welcome = document.querySelector('#assistant-welcome');
const guest = document.querySelector('#assistant-guest');
const log = document.querySelector('#assistant-log');
const chatStatus = document.querySelector('#assistant-status');
const greetingKey = 'chat-greeting';
let greeting = readState(greetingKey) || {};
let selectedVehicle;
let thread;
function chatLine(author,message,action) {
  const row = node('li');
  row.dataset.author = author;
  row.append(node('strong',author === 'you' ? 'You':'Lux Drive'),node('p',message));
  if (action) row.append(link(action.label,action.href,'text-link'));
  log.append(row);
  row.scrollIntoView({ block:'nearest',behavior:'instant' });
}
function chatStep() {
  const admin = currentAccount?.role === 'admin';
  const ready = Boolean(admin || greeting.name && greeting.city);
  guest.hidden = Boolean(currentAccount);
  welcome.hidden = !currentAccount || ready;
  chat.hidden = !currentAccount || !ready;
  welcome.name.disabled = Boolean(greeting.name);
  welcome.city.disabled = !greeting.name;
  document.querySelector('#assistant-name-row').hidden = Boolean(greeting.name);
  document.querySelector('#assistant-city-row').hidden = !greeting.name;
  document.querySelector('#assistant-contact').hidden = admin;
}
async function openAssistant(vehicle) {
  if (vehicle) saveState('assistant-vehicle',vehicle);
  selectedVehicle = vehicle || readState('assistant-vehicle');
  if (!assistant.open) assistant.showModal();
  if (!await account) { chatStep(); return; }
  if (!thread) thread = requestId();
  try {
    if (!welcome.city.options.length) for (const city of await getCities()) welcome.city.add(new Option(city.name,city.slug));
    const selection = readState('trip');
    if (!greeting.city && selection?.city) welcome.city.value = selection.city;
  } catch { chatStatus.textContent = 'The city directory is temporarily unavailable.'; }
  chatStep();
}
document.querySelector('#assistant-open').addEventListener('click',()=>openAssistant());
document.addEventListener('lux-assistant',event=>openAssistant(event.detail));
if (location.hash === '#assistant' || location.hash === '#rental-chat') openAssistant();
welcome.addEventListener('submit',event=>{
  event.preventDefault();
  if (!greeting.name) greeting.name = welcome.name.value.trim().slice(0,32);
  else {
    greeting.city = welcome.city.value;
    if (greeting.city) chatLine('assistant','Hi ' + greeting.name + '. Ask about vehicles, prices or rental terms.');
  }
  saveState(greetingKey,greeting);
  chatStep();
  (chat.hidden ? welcome.city : chat.question).focus();
});
async function sendQuestion(question) {
  if (!question || !thread || chat.querySelector('button').disabled) return;
  const submit = chat.querySelector('button');
  submit.disabled = true;
  chatStatus.textContent = 'Checking your question…';
  chatLine('you',question);
  try {
    const trip = { ...readState('trip') };
    trip.city = trip.city || greeting.city;
    if (!trip.date || trip.date < today()) trip.date = tomorrow();
    trip.time = trip.time || '09:00';
    trip.hours = trip.hours || 24;
    if (selectedVehicle?.category) trip.category = selectedVehicle.category;
    const result = await api('/assistant',{ thread, question,trip,vehicle:selectedVehicle?.slug });
    chatLine('assistant',result.answer,result.action);
    chatStatus.textContent = '';
  } catch (error) { chatStatus.textContent = error.message; }
  finally { submit.disabled = false; }
}
chat.addEventListener('submit',event=>{
  event.preventDefault();
  const question = chat.question.value.trim();
  chat.reset();
  sendQuestion(question);
});
document.querySelector('#assistant-contact').addEventListener('click',()=>sendQuestion('I am ready to contact the rental team.'));
