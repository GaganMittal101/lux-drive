import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import compression from 'compression';
import helmet from 'helmet';
import { first, origin, pool, port, production } from './config/db.js';
import { accountSession } from './middleware/session.js';
import { handleErrors } from './middleware/http.js';
import { api } from './routes/api.js';
import { uploads } from './routes/admin.js';
import { googleCaptcha } from './services/captcha.js';
import { slug } from './services/validation.js';
import { details } from './models/catalogue.js';
import { startContactMailer } from './services/contact-mail.js';
import { mfaRequired } from './services/owner-mfa.js';

const app = express();
const frontend = fileURLToPath(new URL('../frontend/',import.meta.url));
const load = name => readFileSync(join(frontend,name),'utf8');
const fragments = Object.fromEntries(['header','footer','dialogs','solutions','search','vehicles','cities','process'].map(name => [name,load('partials/'+name+'.html')]));
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const publicBase = origin || 'http://localhost:' + port;
const pages = {
  '/':['index','Vehicle rentals across Rajasthan','Compare self-drive cars, scooters, motorcycles and chauffeur-driven rentals at Lux Drive.'],
  '/about':['about','About Us','Get to know Lux Drive and how to plan your vehicle rental across Rajasthan.'],
  '/solutions':['solutions','Our Solutions','Search vehicle rentals and compare rental packages by pickup city and date.'],
  '/services':['services','Our Services','Explore supported rentals and find your pickup city in Rajasthan.'],
  '/vehicles':['vehicles','Vehicles','Browse the Lux Drive vehicle catalogue and request a quote.'],
  '/contact':['contact','Contact Us','Call, message or contact Lux Drive in Jaipur for help with a rental.'],
  '/login':['login','Sign In','Sign in to your Lux Drive account.'],
  '/register':['register','Create an Account','Create a Lux Drive customer account.'],
  '/rental-terms':['rental-terms','Rental Terms','Review rental documents, deposits, fuel, mileage and cancellation terms.'],
  '/privacy':['privacy','Privacy Policy','Learn how Lux Drive uses account, enquiry and contact information.'],
};
const privatePages = {
  '/profile':['profile','Your Profile','Manage your Lux Drive account.'],
  '/admin/login':['admin-login','Admin Sign in','Private Lux Drive sign-in.'],
  '/admin/security':['admin-security','Account Security','Verify administrator access.'],
  '/admin':['admin','Dashboard','Private Lux Drive dashboard.'],
};

function page(path, [name,title,description]) {
  const source = load(name + '.html');
  const structured = JSON.stringify({ '@context':'https://schema.org','@type':'AutoRental',name:'Lux Drive',url:publicBase,
    image:publicBase+'/assets/logo/lux-drive.webp',areaServed:'Rajasthan, India',address:{'@type':'PostalAddress',addressLocality:'Jaipur',addressRegion:'Rajasthan',addressCountry:'IN'} }).replaceAll('<','\\u003c');
  const meta = `<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${escape(publicBase+path)}">
<meta property="og:type" content="website"><meta property="og:title" content="${escape(title)} | Lux Drive">
<meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${escape(publicBase+path)}">
<meta property="og:image" content="${escape(publicBase)}/assets/images/self-drive.webp">` +
    (path === '/' ? '\n<script type="application/ld+json">' + structured + '</script>' : '');
  return source.replace('{{TITLE}}', () => escape(title) + ' | Lux Drive')
    .replace('<!-- META -->',()=>meta)
    .replace(/<!-- (header|footer|dialogs|solutions|search|vehicles|cities|process) -->/g, (_match,key) => fragments[key]);
}
const rendered = Object.fromEntries(Object.entries({ ...pages,...privatePages,'/404':['404','Page not found','Find the page you need at Lux Drive.'] })
  .map(([path,info]) => [path,page(path,info)]));

app.disable('x-powered-by');
if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy',Number(process.env.TRUST_PROXY_HOPS));
app.use(helmet({
  strictTransportSecurity: production,
  contentSecurityPolicy:{
    directives:{
      upgradeInsecureRequests:production ? [] : null,
      ...(googleCaptcha ? {
        scriptSrc:["'self'",'https://www.google.com/recaptcha/','https://www.gstatic.com/recaptcha/'],
        frameSrc:['https://www.google.com/recaptcha/','https://recaptcha.google.com/recaptcha/'],
        connectSrc:["'self'",'https://www.google.com/recaptcha/'],
      } : {}),
    },
  },
}));
app.use(compression());
app.use('/api/admin/uploads',express.json({limit:'2mb'}));
app.use('/api',express.json({limit:'16kb'}),api);
app.use('/assets/uploads',express.static(uploads,{ maxAge:'7d',fallthrough:false,index:false }));
for (const directory of ['assets','css','js']) {
  app.use('/'+directory,express.static(join(frontend,directory),{
    maxAge:directory === 'assets' ? '12h' : 0,index:false,
  }));
}
app.get('/sitemap.xml',(_req,res)=>res.type('xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  Object.keys(pages).filter(path=>!['/login','/register'].includes(path)).map(path=>'<url><loc>'+escape(publicBase+path)+'</loc></url>').join('')+'</urlset>'));
app.get('/robots.txt',(_req,res)=>res.type('text').send('User-agent: *\nDisallow: /admin\nDisallow: /owner\nDisallow: /profile\nDisallow: /api/\nSitemap: '+publicBase+'/sitemap.xml\n'));
for (const [path,[file]] of Object.entries(pages)) {
  app.get([path,'/'+file+'.html'],(_req,res)=>res.type('html').send(rendered[path]));
}
for (const [legacy,path] of Object.entries({
  '/support':'/contact','/support.html':'/contact','/account':'/profile','/owner':'/admin',
  '/owner/login':'/admin/login','/owner-security':'/admin/security','/account-help':'/login#help',
})) app.get(legacy,(_req,res)=>res.redirect(302,path));
app.get('/vehicles/:slug',async (req,res)=> {
  try {
    const vehicle = await details(req.params.slug);
    return res.type('html').send(page('/vehicles/' + encodeURIComponent(vehicle.slug),['vehicles',vehicle.name,vehicle.description]));
  } catch (error) {
    if (error.status === 404) return res.status(404).type('html').send(rendered['/404']);
    throw error;
  }
});
app.get('/enquiry',accountSession,(req,res)=> {
  if (!req.account?.mfa_verified) {
    const parameters = new URLSearchParams({ next:'enquiry' });
    const vehicle = req.query.vehicle;
    if (typeof vehicle === 'string' && vehicle.length <= 96 && slug.test(vehicle)) parameters.set('vehicle',vehicle);
    return res.redirect('/login?' + parameters);
  }
  return res.type('html').set('Cache-Control','no-store').send(page('/enquiry',['enquiry','Request a Quote','Request a quote for your rental.']));
});
for (const path of Object.keys(privatePages)) {
  app.get(path,accountSession,(req,res)=> {
    res.set('Cache-Control','no-store').set('X-Robots-Tag','noindex');
    const account = req.account;
    if (path === '/profile' && !account?.mfa_verified) return res.redirect('/login');
    if (path.startsWith('/admin')) {
      if (path === '/admin/login' && account?.admin) {
        if (account.mfa_verified) return res.redirect('/admin');
        if (mfaRequired) return res.redirect('/admin/security');
      }
      if (path !== '/admin/login' && !account?.admin) return res.redirect('/admin/login');
      if (path === '/admin' && !account.mfa_verified) return res.redirect(mfaRequired ? '/admin/security' : '/admin/login');
      if (path === '/admin/security') {
        if (account.mfa_verified) return res.redirect('/admin');
        if (!mfaRequired) return res.redirect('/admin/login');
      }
    }
    return res.type('html').send(rendered[path]);
  });
}
app.use((_req,res)=>res.status(404).type('html').send(rendered['/404']));
app.use(handleErrors);

await first('SELECT id FROM cities LIMIT 1');
try {
  await first('SELECT id FROM contact_mail_jobs LIMIT 1');
} catch (error) {
  if (error.code === 'ER_NO_SUCH_TABLE') throw new Error('Apply database/schema.sql before starting this update.',{ cause:error });
  throw error;
}
const stopContactMailer = startContactMailer();
const server = app.listen(port,process.env.BIND_HOST || '0.0.0.0',()=>{
  console.log('Lux Drive is ready at http://localhost:'+port+' (MySQL connected).');
});
server.on('error',async error=>{
  console.error(error.code === 'EADDRINUSE' ? 'Port '+port+' is already in use. Stop the older server or change PORT in .env.' : error.code);
  process.exitCode = 1;
  await stopContactMailer();
  await pool.end();
});
const maintenance = setInterval(async ()=>{
  try {
    for (const table of ['sessions','password_reset_tokens','verification_tokens','captcha_challenges','rate_windows']) {
      await pool.query('DELETE FROM ' + table + ' WHERE expires_at <= UTC_TIMESTAMP(3) LIMIT 1000');
    }
    await pool.query('DELETE FROM assistance_messages WHERE created_at < UTC_TIMESTAMP() - INTERVAL 30 DAY LIMIT 1000');
  } catch (error) { console.error('Maintenance could not finish',error.code); }
},600000).unref();
function close() {
  clearInterval(maintenance);
  server.close(async ()=>{ await stopContactMailer(); await pool.end(); });
  const timer = setTimeout(()=>process.exit(1),10000);
  timer.unref();
}
process.once('SIGTERM',close);
process.once('SIGINT',close);
