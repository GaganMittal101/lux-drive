import { api,node,indiaTime } from './ui.js';

export function enquiryConversation(reference) {
  const detail=node('details');
  const log=node('ol',undefined,'enquiry-thread');
  const form=node('form');
  const status=node('p',undefined,'note');
  status.setAttribute('role','status');
  const label=node('label','Your message');
  const field=node('textarea');
  field.name='message';
  field.rows=2;
  field.maxLength=1500;
  field.minLength=2;
  field.required=true;
  const send=node('button','Send Message','button outline');
  const refresh=node('button','Refresh','button quiet');
  refresh.type='button';
  label.append(field);
  form.append(label,send,refresh);
  detail.append(node('summary','Enquiry conversation'),log,form,status);
  const url='/enquiries/'+encodeURIComponent(reference)+'/messages';
  async function show() {
    const { messages }=await api(url);
    log.replaceChildren();
    if (!messages.length) log.append(node('li','No messages yet.'));
    for (const entry of messages) {
      const item=node('li');
      item.append(node('strong',entry.role==='operator'?'Lux Drive':'Customer'),
        node('p',entry.message),node('p',indiaTime.format(new Date(entry.created))+' IST','note'));
      log.append(item);
    }
    status.textContent='';
  }
  function report(error) { status.textContent=error.message; }
  detail.addEventListener('toggle',()=>{if(detail.open) show().catch(report);});
  refresh.addEventListener('click',()=>show().catch(report));
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    send.disabled=true;
    try { await api(url,{ message:field.value }); field.value=''; await show(); }
    catch(error) {report(error);}
    finally {send.disabled=false;}
  });
  return detail;
}
