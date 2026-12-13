import { account } from './site.js';
import { api,node,indiaTime,inr,link } from './ui.js';
import { enquiryConversation } from './enquiry-conversation.js';
const history = document.querySelector('#profile-history');
const summary = document.querySelector('#profile-summary');
const person = await account;
if (person) {
  summary.textContent = person.name + ' · ' + person.email;
  if (person.role === 'admin') history.append(link('Open Dashboard','/admin','button outline'));
}
try {
  const { enquiries } = await api('/account/history');
  if (!enquiries.length) history.append(node('p','Your enquiries and confirmed bookings will appear here.','note'));
  for (const row of enquiries) {
    const card = node('article',undefined,'card');
    card.append(node('h3',row.vehicle),node('p',row.city+(row.destination?' → '+row.destination:'')),
      node('p',indiaTime.format(new Date(row.pickup))+' – '+indiaTime.format(new Date(row.returnAt))+' IST'),
      node('p','Enquiry '+row.reference+' · '+row.status,'note'));
    if (row.bookingStatus) card.append(node('p','Booking '+row.bookingStatus+' · '+inr.format(row.bookingPrice)));
    card.append(enquiryConversation(row.reference));
    history.append(card);
  }
} catch (error) { history.textContent = error.message; }
