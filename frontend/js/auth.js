import { api,readState } from './ui.js';
const status = document.querySelector('#auth-status');
const reset = document.querySelector('#password-reset');
const query = new URLSearchParams(location.search);
const transition = query.get('next');
const token = new URLSearchParams(location.hash.slice(1));
const nextParams = new URLSearchParams();
if (transition === 'assistant' || transition === 'enquiry') nextParams.set('next',transition);
if (transition === 'enquiry' && query.has('vehicle')) nextParams.set('vehicle',query.get('vehicle'));
const params = nextParams.size ? '?' + nextParams : '';
for (const a of document.querySelectorAll('.auth-card a[href="/register"], .auth-card a[href="/login"]')) a.href += params;
const registrationNotices = {
  created:'Your account was created. Sign in with your email and password.',
  verify:'Your account was created. Check your email to verify it before signing in.',
  resend:'Your account was created. Select Resend email verification to try sending the link again.',
};
const registration = query.get('registration');
if (document.querySelector('[data-auth="login"]') && Object.hasOwn(registrationNotices,registration)) {
  status.textContent = registrationNotices[registration];
}
function customerDestination() {
  if (transition === 'assistant') return '/#assistant';
  if (transition === 'enquiry') {
    const vehicle = query.get('vehicle') || readState('enquiry-vehicle');
    if (vehicle) return '/enquiry?vehicle='+encodeURIComponent(vehicle);
  }
  return '/';
}
for (const button of document.querySelectorAll('[data-password-toggle]')) {
  button.addEventListener('click',()=>{
    const input = document.getElementById(button.dataset.passwordToggle);
    const visible = input.type === 'password';
    input.type = visible ? 'text':'password';
    button.textContent = visible ? 'Hide password':'Show password';
    button.setAttribute('aria-pressed',String(visible));
  });
}
for (const form of document.querySelectorAll('[data-auth]')) {
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    if ('remember' in body) body.remember = true;
    if (form === reset) body.token = token.get('reset');
    if (body.confirmation !== undefined && body.confirmation !== body.password) {
      status.textContent = 'The passwords do not match.';
      return;
    }
    const submit = form.querySelector('button[type=submit], button:not([type])');
    submit.disabled = true;
    status.textContent = 'Please wait…';
    try {
      const result = await api('/auth/'+form.dataset.auth,body);
      if (form.dataset.auth === 'register' && Object.hasOwn(registrationNotices,result.registration)) {
        const destination = new URLSearchParams(nextParams);
        destination.set('registration',result.registration);
        return location.assign('/login?' + destination);
      }
      if (result.redirect) return location.assign(result.redirect === '/' ? customerDestination() : result.redirect);
      status.textContent = result.message || 'Saved.';
      if (form === reset) { history.replaceState(null,'',location.pathname+location.search); reset.hidden = true; }
      form.reset();
    } catch (error) { status.textContent = error.message; }
    finally { submit.disabled = false; }
  });
}
if (reset && token.has('reset')) {
  reset.hidden = false;
  reset.querySelector('input').focus();
}
if (reset && token.has('verify')) {
  api('/auth/verify/complete',{ token:token.get('verify') }).then(data=>{
    status.textContent = data.message;
    history.replaceState(null,'',location.pathname+location.search);
  }).catch(error=>{status.textContent=error.message;});
}
const verification = document.querySelector('#verification-help');
if (verification) api('/auth/features').then(info=>{verification.hidden=!info.verifyCustomerEmail;}).catch(()=>{});
const setup = document.querySelector('#mfa-setup');
if (setup) {
  const enrollment = document.querySelector('#mfa-enrollment');
  const instructions = document.querySelector('#mfa-instructions');
  const verify = document.querySelector('#mfa-verify');
  const setupDetails = document.querySelector('#mfa-setup-details');
  const verifyButton = verify.querySelector('button');
  api('/auth/mfa/state').then(({ needsSetup })=>{
    enrollment.hidden = !needsSetup;
    instructions.hidden = needsSetup;
    verify.hidden = needsSetup;
  }).catch(error=>{status.textContent=error.message;});
  setup.addEventListener('click',async()=>{
    const replacing = !setupDetails.hidden;
    setup.disabled = true;
    verifyButton.disabled = true;
    try {
      const { key, qrCode } = await api('/auth/mfa/setup',{});
      document.querySelector('#mfa-key').textContent = key;
      document.querySelector('#mfa-qr').src = qrCode;
      setupDetails.hidden = false;
      verify.reset();
      verify.hidden = false;
      setup.textContent = 'Generate a New Setup Key';
      status.textContent = replacing ? 'Scan the new QR code or enter the new setup key to replace the earlier one.' : '';
    } catch (error) { status.textContent=error.message; }
    finally { setup.disabled = false; verifyButton.disabled = false; }
  });
}
