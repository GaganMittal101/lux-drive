import { api,requestId } from './ui.js';

const form = document.querySelector('#contact-form');
const submit = form.querySelector('button[type=submit]');
const status = document.querySelector('#contact-status');
const captchaStatus = document.querySelector('#captcha-status');
const reload = document.querySelector('#captcha-reload');
const local = document.querySelector('#local-captcha');
const google = document.querySelector('#google-captcha');
const human = document.querySelector('#human');
const label = document.querySelector('#challenge-label');
const answer = document.querySelector('#challenge-answer');
let puzzle,widget,fingerprint,reference,visibleReceipt;
let scriptLoad;
function loadGoogle() {
  if (window.grecaptcha) return Promise.resolve();
  if (!scriptLoad) scriptLoad = new Promise((resolve,reject)=>{
    const script = document.createElement('script');
    script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
    script.onload = resolve;
    script.onerror = () => { script.remove();scriptLoad=null;reject(new Error('The reCAPTCHA script did not load.')); };
    document.head.append(script);
  });
  return scriptLoad;
}
async function challenge() {
  submit.disabled = true;
  reload.hidden = true;
  puzzle = null;
  captchaStatus.textContent = 'Loading security check…';
  try {
    const next = await api('/contact/captcha');
    if (next.provider === 'google') {
      await loadGoogle();
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error('reCAPTCHA did not load.')),7000);
        window.grecaptcha.ready(()=>{
          clearTimeout(timer);
          try {
            google.hidden=false;
            if (widget === undefined) widget=window.grecaptcha.render(google,{sitekey:next.siteKey,size:matchMedia('(max-width: 460px)').matches?'compact':'normal'});
            else window.grecaptcha.reset(widget);
            resolve();
          } catch (error) { reject(error); }
        });
      });
    } else {
      local.hidden = false;
      human.required = true;
      human.checked = false;
      label.hidden = true;
      answer.required = false;
      answer.value = '';
      document.querySelector('#challenge-question').textContent = next.prompt;
    }
    puzzle = next;
    captchaStatus.textContent = '';
    submit.disabled = false;
  } catch {
    captchaStatus.textContent = 'The security check did not load. Try reloading it.';
    reload.hidden = false;
  }
}
human.addEventListener('change',()=>{
  label.hidden = !human.checked;
  answer.required = human.checked;
  if (human.checked) answer.focus();
});
reload.addEventListener('click',challenge);
challenge();

function showReceipt(emailStatus) {
  const message = 'Thank you. Your query has been submitted.';
  if (emailStatus === 'accepted') status.textContent = message + ' We sent a confirmation email.';
  else if (emailStatus === 'pending') status.textContent = message + ' Your confirmation email is queued.';
  else status.textContent = message;
}

async function watchReceipt(id) {
  for (let attempt=0; attempt<6; attempt++) {
    await new Promise(resolve=>setTimeout(resolve,attempt === 0 ? 700 : 2200));
    if (visibleReceipt !== id) return;
    try {
      const result = await api('/contact/receipts/' + id);
      if (visibleReceipt !== id) return;
      showReceipt(result.emailStatus);
      if (result.emailStatus !== 'pending') return;
    } catch { return; }
  }
}

form.addEventListener('submit',async event=>{
  event.preventDefault();
  if (!puzzle) return;
  const captcha = puzzle.provider === 'google' ? { token:window.grecaptcha.getResponse(widget) } : { id:puzzle.id,answer:answer.value.trim() };
  if (puzzle.provider === 'google' && !captcha.token) {status.textContent='Complete the “I’m not a robot” check.';return;}
  const body = Object.fromEntries(new FormData(form));
  const draft = JSON.stringify(body);
  if (draft !== fingerprint) { fingerprint=draft;reference=requestId(); }
  visibleReceipt = null;
  submit.disabled = true;
  status.textContent = 'Sending your message…';
  try {
    const result = await api('/contact',{ ...body,reference,captcha });
    form.reset();
    fingerprint = null;
    visibleReceipt = reference;
    showReceipt(result.emailStatus);
    if (result.emailStatus === 'pending') watchReceipt(reference);
    await challenge();
  } catch (error) {
    status.textContent = error.message;
    if (error.details?.captchaRequired) await challenge();
  } finally { submit.disabled = !puzzle; }
});
