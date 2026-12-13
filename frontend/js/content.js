import { contents,getCities,cityButton,selectCity } from './site.js';
import { node,link,image,icon } from './ui.js';

function carousel(root, slides) {
  if (!slides.length) return;
  const about = root.dataset.carousel === 'about';
  const area = root.querySelector('[data-slides]');
  const control = root.querySelector('[data-carousel-control]');
  const actions = about ? null : area.querySelector('.hero-actions');
  const pictures = [];
  if (!about) area.setAttribute('aria-live','off');
  for (const [index,slide] of slides.entries()) {
    const loaded = image(slide.path,slide.alt,about || index ? 768 : 1440,about || index ? 512 : 810,index === 0);
    loaded.loading = 'eager';
    if (about) {
      const panel = node('figure');
      panel.append(loaded,node('figcaption',slide.title));
      pictures.push(panel);
    } else {
      const panel = node('article',undefined,'hero-slide');
      const scene = node('div',undefined,'hero-scene');
      scene.append(loaded);
      const copy = node('div',undefined,'hero-copy');
      copy.append(node(index === 0 ? 'h1':'h2',slide.title),node('p',slide.description),actions.cloneNode(true));
      panel.append(copy,scene);
      pictures.push(panel);
    }
  }
  area.replaceChildren(...pictures);
  let active = 0;
  function show() {
    pictures.forEach((picture,index)=>{
      picture.classList.toggle('is-current',index===active);
      picture.setAttribute('aria-hidden',String(index!==active));
    });
  }
  show();
  if (pictures.length < 2) return;
  let stopped = false;
  let hover = false;
  let timer;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function restart() {
    clearInterval(timer);
    if (!stopped && !reduced.matches && !hover && !root.contains(document.activeElement) && !document.hidden) {
      timer = setInterval(()=>{ active=(active+1)%pictures.length; show(); },4000);
    }
    control.hidden = reduced.matches;
    control.textContent = stopped ? 'Resume slideshow':'Pause slideshow';
    control.setAttribute('aria-pressed',String(stopped));
  }
  control.addEventListener('click',()=>{ stopped=!stopped; restart(); });
  root.addEventListener('mouseenter',()=>{ hover=true; restart(); });
  root.addEventListener('mouseleave',()=>{ hover=false; restart(); });
  root.addEventListener('focusin',restart);
  root.addEventListener('focusout',()=>setTimeout(restart));
  reduced.addEventListener('change',restart);
  document.addEventListener('visibilitychange',restart);
  restart();
}

function showServices(root, rows) {
  if (document.body.classList.contains('home-page')) {
    const highlights = new Set(['airport','sightseeing','outstation']);
    rows = rows.filter(service => highlights.has(service.slug));
    if (!rows.length) return;
  }
  for (const service of rows) {
    const card = node('article',undefined,'card service-card');
    const style = { car:'car',scooter:'key',motorcycle:'pin',cab:'clock' }[service.category] || 'list';
    const href = service.category ? '/solutions?type='+encodeURIComponent(service.category)+'#browse-vehicles' : '/contact';
    card.append(icon(style,25),node('h3',service.title),node('p',service.description),link(service.category?'Explore options':'Contact Us',href,'text-link'));
    root.append(card);
  }
}
const data = await contents;
if (data) {
  for (const root of document.querySelectorAll('[data-carousel]')) carousel(root,data.gallery.filter(slide=>slide.placement===root.dataset.carousel));
  for (const root of document.querySelectorAll('[data-services]')) showServices(root,data.services);
  for (const root of document.querySelectorAll('[data-faqs]')) for (const item of data.faqs) {
    const section = node('details');
    section.append(node('summary',item.question),node('p',item.answer));
    root.append(section);
  }
  for (const paragraph of document.querySelectorAll('[data-copy]')) {
    const content = data.paragraphs[paragraph.dataset.copy];
    if (content) paragraph.textContent = content;
  }
}
const popular = document.querySelector('[data-popular-cities]');
const directory = document.querySelector('#directory-list');
if (popular || directory) {
  try {
    const cities = await getCities();
    if (popular) for (const city of cities.filter(item=>item.popular).sort((a,b)=>a.popular-b.popular)) {
      const card = node('button',undefined,'city-card');
      card.type = 'button';
      const label = node('span',city.name);
      const arrow = node('b','↗');
      arrow.setAttribute('aria-hidden','true');
      label.append(arrow);
      if (city.image) card.append(image(city.image,'',192,120));
      card.append(label);
      card.addEventListener('click',()=>selectCity(city));
      popular.append(card);
    }
    if (directory) {
      const filter = document.querySelector('#directory-search');
      const status = document.querySelector('#directory-status');
      const rows = cities.map(city=>{
        const entry = node('li');
        entry.append(cityButton(city,selected=>selectCity(selected)));
        return { entry,name:city.name.toLowerCase() };
      });
      directory.replaceChildren(...rows.map(row=>row.entry));
      filter.addEventListener('input',()=>{
        const search = filter.value.trim().toLowerCase();
        let hits = 0;
        for (const row of rows) {
          row.entry.hidden = !row.name.includes(search);
          if (!row.entry.hidden) hits++;
        }
        status.textContent = !search ? '' : hits ? (hits===1?'1 city found.':hits+' cities found.') : 'No cities found. Try another name.';
      });
    }
  } catch { (directory || popular).append(node('li','The city directory is temporarily unavailable.')); }
}
