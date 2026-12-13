export function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content !== undefined) element.textContent = content;
  if (className) element.className = className;
  return element;
}
export function link(label, href, className) {
  const element = node('a',label,className);
  element.href = href;
  return element;
}
export function image(src, alt, width, height, priority = false) {
  const element = node('img');
  element.src = src;
  element.alt = alt || '';
  element.width = width;
  element.height = height;
  element.loading = priority ? 'eager' : 'lazy';
  element.decoding = 'async';
  if (priority) element.fetchPriority = 'high';
  return element;
}
export function icon(name, size = 22) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  const use = document.createElementNS(ns,'use');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('width',size);
  svg.setAttribute('height',size);
  use.setAttribute('href','/assets/icons/ui.svg#'+name);
  svg.append(use);
  return svg;
}
export async function api(path, payload, options = {}) {
  const response = await fetch('/api' + path, {
    ...options,
    ...(payload === undefined ? {} : {
      method:'POST',headers:{ 'Content-Type':'application/json' },body:JSON.stringify(payload),
    }),
  });
  const result = response.status === 204 ? null : await response.json().catch(()=>null);
  if (!response.ok) {
    const error = new Error(result?.error || 'Could not complete your request. Please try again.');
    error.status = response.status;
    error.details = result;
    throw error;
  }
  return result;
}
export function readState(key) {
  try { return JSON.parse(sessionStorage.getItem('lux:' + key)); }
  catch { return null; }
}
export function saveState(key,value) {
  try { sessionStorage.setItem('lux:' + key,JSON.stringify(value)); }
  catch { /* The page remains usable when browser storage is disabled. */ }
}
export const inr = new Intl.NumberFormat('en-IN',{ style:'currency',currency:'INR',maximumFractionDigits:0 });
export const indiaTime = new Intl.DateTimeFormat('en-IN',{ dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata' });
export const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date());
export function tomorrow() {
  const date = new Date(today() + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate()+1);
  return date.toISOString().slice(0,10);
}
export function dates(date,time,hours) {
  if (!date || !time || !Number.isInteger(hours) || hours < 8 || hours > 720) return null;
  const pickup = new Date(date+'T'+time+':00+05:30');
  return Number.isFinite(+pickup) ? { pickup,end:new Date(+pickup + hours * 3600000) } : null;
}
export const durationHours = form => form.duration.value === 'days' ? Number(form.days.value) * 24 : Number(form.duration.value);
export function fillDuration(form,prefill = 24) {
  form.duration.value = prefill > 24 ? 'days' : String(prefill);
  form.days.value = prefill > 24 ? prefill / 24 : 2;
}
export function enableCustomDuration(form, selector) {
  const custom = form.duration.value === 'days';
  form.days.disabled = !custom;
  form.querySelector(selector).hidden = !custom;
}
export function requestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6] & 15) | 64;
  bytes[8]=(bytes[8] & 63) | 128;
  const hex=Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
