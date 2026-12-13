import { query } from '../config/db.js';
import { validEmail, validPhone } from '../services/validation.js';

export const sliders = () => query('SELECT placement,path,alt,title,description FROM slider_images WHERE active ORDER BY placement,position');
export const services = () => query('SELECT slug,title,description,category_id AS category,image FROM services WHERE active ORDER BY position,id');
export const faqs = () => query('SELECT question,answer FROM faqs WHERE active ORDER BY position,id');
export async function settings() {
  return Object.fromEntries((await query('SELECT name,value FROM website_settings')).map(({ name,value }) => [name,value]));
}

export function profile(data) {
  const configuredMail = data.business_email || process.env.BUSINESS_EMAIL;
  const phone = validPhone(data.business_phone) ? data.business_phone : '';
  const digits = phone.replace(/\D/g,'');
  const whatsapp = digits ? 'https://wa.me/' + (digits.length === 10 ? '91' : '') + digits : '';
  const social = {};
  for (const [network, domains] of Object.entries({
    facebook:['facebook.com'], instagram:['instagram.com'], x:['x.com','twitter.com'], linkedin:['linkedin.com'],
  })) {
    try {
      const url = new URL(data['social_' + network] || '');
      if (url.protocol === 'https:' && !url.username && !url.password && url.pathname.length > 1 &&
          domains.some(domain => url.hostname === domain || url.hostname.endsWith('.' + domain))) social[network] = url.href;
    } catch { /* Show configured official profiles only. */ }
  }
  if (whatsapp) social.whatsapp = whatsapp;
  return { phone,whatsapp,social,email:validEmail(configuredMail) ? configuredMail : '',location:data.business_location || 'Jaipur, Rajasthan, India' };
}

export async function publicContent() {
  const [data, gallery, offerings, questions] = await Promise.all([settings(),sliders(),services(),faqs()]);
  const paragraphs = Object.fromEntries(Object.entries(data).filter(([name]) => name.startsWith('about_') || name === 'site_description'));
  return { profile:profile(data),gallery,services:offerings,faqs:questions,paragraphs };
}
