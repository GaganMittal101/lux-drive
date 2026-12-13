import { api,node,indiaTime,inr } from './ui.js';
import { enquiryConversation } from './enquiry-conversation.js';

const menu = document.querySelector('#admin-tools');
const title = document.querySelector('#admin-title');
const content = document.querySelector('#admin-content');
const status = document.querySelector('#admin-status');
const add = document.querySelector('#admin-add');
const exportLink = document.querySelector('#admin-export');
const editor = document.querySelector('#admin-editor');
const form = document.querySelector('#admin-edit-form');
const editStatus = document.querySelector('#admin-edit-status');
const pageControls = document.querySelector('#admin-pagination');
const previous = document.querySelector('#admin-prev');
const next = document.querySelector('#admin-next');
const catalog = await api('/admin/tools').catch(error=>{ status.textContent=error.message; return null; });
let active = '', offset=0, latest=0;

const formatKey = value => value.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
const label = { vehicle_id:'Vehicle',city_id:'Pickup city',category_id:'Category',path:'Image path',is_sample:'Sample guide',starts_at:'Starts (IST)',ends_at:'Ends (IST)' };
function action(text,listener,activeClass='outline') {
  const button = node('button',text,'button '+activeClass);
  button.type = 'button';
  button.addEventListener('click',listener);
  return button;
}
function dateValue(value) {
  return value ? new Date(+new Date(value)+19800000).toISOString().slice(0,16) : '';
}
function buildField(key,definition,value) {
  const field = node('label',label[key] || formatKey(key));
  const optional = typeof definition === 'string' && definition.startsWith('?');
  const type = optional ? definition.slice(1):definition;
  const choices = ({ vehicle:catalog.vehicles.map(v=>[v.id,v.name + (v.is_sample?' (sample)':'')]),
    city:catalog.cities.map(v=>[v.id,v.name]) })[type] ||
    catalog.list[type]?.map(v=>[v,({ car:'Self-drive cars',scooter:'Scooters',motorcycle:'Motorcycles',cab:'With a driver' })[v] || formatKey(v)]);
  let input;
  if (choices) {
    input = node('select');
    input.add(new Option(optional?'None':'Select…',''));
    for (const [key,name] of choices) input.add(new Option(name,key));
  } else if (typeof type === 'number' && type > 350 || type === 'description') {
    input = node('textarea');
    input.rows = 3;
    input.maxLength = typeof type === 'number' ? type:750;
    field.className = 'wide';
  } else {
    input = node('input');
    if (type === 'date') { input.type='datetime-local'; value=dateValue(value); }
    else if (type === 'check') { input.type='checkbox'; input.checked=Boolean(value); field.className='inline-check'; }
    else if (['positive','number','money','order','seats'].includes(type)) { input.type='number'; input.min=type==='positive'||type==='seats'||type==='order'?1:0; }
    else if (typeof type === 'number') input.maxLength=type;
  }
  input.name = key;
  if (type !== 'check') input.value = value ?? '';
  input.required = !optional && type !== 'check' && type !== 'number';
  if (type === 'number' && !input.value) input.value = '0';
  field.append(input);
  return field;
}
function inputFile(target) {
  const label = node('label','Upload WebP, PNG or JPEG (up to 1.5 MB)','wide');
  const upload = node('input');
  upload.type = 'file';
  upload.accept = 'image/webp,image/jpeg,image/png';
  upload.addEventListener('change',()=>{
    if (!upload.files[0]) return;
    if (upload.files[0].size > 1500000) { editStatus.textContent='Choose an image below 1.5 MB.'; return; }
    const reader = new FileReader();
    reader.onload = async ()=>{
      upload.disabled = true;
      try {
        const data = await api('/admin/uploads',{ data:reader.result.split(',')[1] });
        target.value = data.path;
        editStatus.textContent = 'Image uploaded. Save this record to use it.';
      } catch (error) { editStatus.textContent=error.message; }
      finally { upload.disabled=false; }
    };
    reader.readAsDataURL(upload.files[0]);
  });
  label.append(upload);
  return label;
}
function openEditor(row = {}) {
  const section = active;
  const resource = catalog.group[section];
  form.replaceChildren();
  editStatus.textContent='';
  document.querySelector('#admin-edit-title').textContent = row.id ? 'Edit '+resource.title : 'Add to '+resource.title;
  for (const [key,kind] of Object.entries(resource.fields)) {
    const field = buildField(key,kind,row[key]);
    form.append(field);
    if (['path','image'].includes(key)) form.append(inputFile(field.lastElementChild));
  }
  if (section === 'availability') {
    const confirm = buildField('verified','check',false);
    confirm.firstChild.textContent = 'I verified this pickup window';
    confirm.lastElementChild.required = true;
    form.append(confirm);
  }
  const submit = node('button','Save Record','button dark');
  form.append(submit);
  form.onsubmit = async event=>{
    event.preventDefault();
    submit.disabled = true;
    const body = Object.fromEntries(new FormData(form));
    for (const check of form.querySelectorAll('input[type=checkbox]')) body[check.name] = check.checked;
    if (row.id) body.id=row.id;
    try {
      await api('/admin/data/'+section+'/save',body);
      editor.close();
      if (['vehicle','cities'].includes(section)) {
        const current = await api('/admin/tools');
        Object.assign(catalog,current);
      }
      await open(section,offset);
      status.textContent = 'Record saved.';
    } catch (error) { editStatus.textContent=error.message; }
    finally { submit.disabled=false; }
  };
  editor.showModal();
}
async function update(path,note,data) {
  status.textContent='';
  try {
    await api(path,data);
    await open(active,offset);
    status.textContent=note;
  } catch (error) { status.textContent=error.message; }
}
function approval(row) {
  // Quote creation requires a verified inventory and an explicit operator confirmation.
  const block = node('form',undefined,'form-grid');
  const price = buildField('price','positive','');
  price.firstChild.textContent='Final quoted amount (₹)';
  const confirmed = buildField('approved','check',false);
  confirmed.firstChild.textContent='I verified availability and the quote';
  confirmed.lastElementChild.required = true;
  const button = node('button','Confirm Booking','button dark');
  block.append(price,confirmed,button);
  block.addEventListener('submit',event=>{
    event.preventDefault();
    update('/admin/enquiries/'+row.id+'/approve','Booking confirmed.',{ price:block.price.value,approved:block.approved.checked });
  });
  return block;
}
function rowCard(name,row) {
  const card = node('details',undefined,'card');
  const title = row.name || row.title || row.question || row.subject || row.reference || row.thread_id || 'Record';
  const heading = node('summary',title);
  if (row.status) heading.append(node('span',' · '+row.status,'note'));
  card.append(heading);
  const items = node('dl');
  for (const [key,value] of Object.entries(row)) {
    if (['id','payload_hash'].includes(key) || value == null || value === '') continue;
    const formatted = key.endsWith('_at') ? indiaTime.format(new Date(value)) : ['price','total_price','deposit'].includes(key) ? inr.format(value) :
      ['active','is_sample'].includes(key) ? value ? 'Yes':'No':value;
    items.append(node('dt',label[key]||formatKey(key)),node('dd',formatted));
  }
  card.append(items);
  const actions = node('div',undefined,'form-actions');
  if (catalog.group[name]) {
    if (name !== 'locations') actions.append(action('Edit',()=>openEditor(row)));
    actions.append(action(name==='vehicle'||name==='cities'?'Hide':'Remove',()=>{
      if (confirm('Remove this record from use?')) update('/admin/data/'+name+'/remove','Record updated.',row);
    }));
  }
  if (name === 'customers') {
    actions.append(action(row.active?'Deactivate':'Activate',()=>{
      if (confirm('Change access for this customer?')) update('/admin/record/customers','Customer updated.',{ id:row.id,active:!row.active });
    }));
    if (row.active) actions.append(action('Send Password Reset',()=>{
      if (confirm('Email a password reset link to this customer?')) {
        update('/admin/customers/'+row.id+'/send-password-reset','Password reset email sent.',{});
      }
    }));
  }
  if (name === 'messages' && [row.customer_email_status,row.admin_email_status].some(state=>state !== 'accepted')) {
    actions.append(action('Retry Pending Emails',()=>{
      if (confirm('Queue any unsent confirmation or team notification for this query?')) {
        update('/admin/messages/'+row.id+'/retry-email','Pending emails queued for delivery.',{});
      }
    }));
  }
  const recordOptions = {
    enquiries:['reviewing','declined'],
    messages:['reviewed','closed'],
    bookings:['completed','cancelled'],
  };
  if (recordOptions[name]) for (const state of recordOptions[name]) {
    actions.append(action('Mark '+state,()=>update('/admin/record/'+name,'Status saved.',{ id:row.id,status:state })));
  }
  if (actions.children.length) card.append(actions);
  if (name==='enquiries') card.append(enquiryConversation(row.reference));
  if (name==='enquiries' && !row.is_sample && ['received','reviewing'].includes(row.status)) card.append(approval(row));
  return card;
}

async function open(name,start = 0) {
  const current=++latest;
  active=name;
  offset=start;
  history.replaceState(null,'','#'+name);
  for (const item of menu.querySelectorAll('button')) item.setAttribute('aria-pressed',String(item.dataset.adminTool===name));
  title.textContent=catalog.group[name]?.title || catalog.titles[name] || 'Overview';
  add.hidden = !catalog.group[name];
  exportLink.hidden = name !== 'enquiries';
  pageControls.hidden = true;
  status.textContent='Loading…';
  content.replaceChildren();
  try {
    if (name==='overview') {
      const { activity,counts } = await api('/admin/overview');
      if (current!==latest) return;
      const grid = node('div',undefined,'service-grid');
      for (const [key,value] of Object.entries({
        'Visits today':0,'Customer sign-ins today':0,'New customers today':0,'Assistant replies today':0,
        ...Object.fromEntries(activity.map(row=>[({ visit:'Visits today',customer_signin:'Customer sign-ins today',customer_signup:'New customers today',assistant:'Assistant replies today',provider_answer:'Provider calls today',contact_reveal:'Contact details viewed' })[row.kind],row.total])),
        'New enquiries':counts.enquiries,'New messages':counts.messages,'Confirmed bookings':counts.confirmed,'Live vehicles':counts.liveVehicles,
      })) {
        const panel = node('article',undefined,'card');
        panel.append(node('h3',key),node('p',value));
        grid.append(panel);
      }
      content.append(grid);
    } else {
      const { rows } = await api('/admin/data/'+name+'?offset='+start);
      if (current!==latest) return;
      if (name === 'settings') {
        const values = Object.fromEntries(rows.map(row=>[row.name,row.value]));
        const settings = node('form',undefined,'form-grid card');
        for (const [key,title] of Object.entries(catalog.settingsFields)) {
          const field = buildField(key,'?description',values[key]);
          field.firstChild.textContent = title;
          settings.append(field);
        }
        const submit=node('button','Save Settings','button dark');
        settings.append(submit);
        settings.addEventListener('submit',event=>{
          event.preventDefault();
          submit.disabled=true;
          update('/admin/data/settings/save','Settings saved.',Object.fromEntries(new FormData(settings))).finally(()=>{submit.disabled=false;});
        });
        content.append(settings);
      } else {
        const list = node('div',undefined,'admin-list');
        if (!rows.length) list.append(node('p','No records on this page.','note'));
        for (const row of rows) list.append(rowCard(name,row));
        content.append(list);
        pageControls.hidden = !start && rows.length < 45;
        previous.disabled = !start;
        next.disabled = rows.length < 45;
      }
    }
    status.textContent='';
  } catch (error) { if (current===latest) status.textContent=error.message; }
}
if (catalog) {
  for (const [name,section] of Object.entries(catalog.group)) {
    const button = action(section.title,()=>open(name));
    button.dataset.adminTool=name;
    menu.append(button);
  }
  for (const [name,text] of Object.entries(catalog.titles)) {
    const button = action(text,()=>open(name));
    button.dataset.adminTool=name;
    menu.append(button);
  }
  menu.querySelector('[data-admin-tool=overview]').addEventListener('click',()=>open('overview'));
  previous.addEventListener('click',()=>open(active,Math.max(0,offset-45)));
  next.addEventListener('click',()=>open(active,offset+45));
  add.addEventListener('click',()=>openEditor());
  const requested=location.hash.slice(1);
  open(Object.hasOwn(catalog.group,requested)||Object.hasOwn(catalog.titles,requested)?requested:'overview');
}
