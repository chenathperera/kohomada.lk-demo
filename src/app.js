// Starts the public site. The markup is already on the page: lib/site-markup.ts puts one of src/screens/*.html into
// src/site.html, and the script with the same name runs that part. Everything else here is on every page.
import { $, $$, applyLanguage, catLabel, esc, hoursText, onLanguage, openModal, site, t, toast } from './core.js';
import { bindCards } from './listings.js';
import { place } from './location.js';
import { initOwner } from './owner.js';
import { openFromAddress, openProfile } from './profile.js';
import { showHome, showView } from './views.js';

const pages = {
  home: () => import('./screens/home.js'),
  category: () => import('./screens/category.js'),
  jobs: () => import('./screens/jobs.js'),
};

const owner = initOwner({
  $, $$, esc, t, catLabel, hoursText, toast, openModal, showView, showHome,
  chosenTown: () => place.town,
  listingChanged: () => window.dispatchEvent(new Event('listings-changed')),
  openListing: business => openProfile(business.id),
});
bindCards(openProfile);
window.addEventListener('map-profile', event => openProfile(event.detail));
$('#customerViewBtn').onclick = showHome;
$('#bookingsBtn')?.addEventListener('click', () => openModal(t('bookingsTitle'), t('bookingsText')));
// Buttons for things that are not open yet say so.
$$('[data-notice]').forEach(button => button.onclick = () => openModal(t(button.dataset.noticeTitle), t(button.dataset.notice)));

const now = new Date(), hour = now.getHours();
$('#year').textContent = now.getFullYear();
onLanguage(() => {
  $('#dashGreeting').textContent = t(hour < 12 ? 'greetingMorning' : hour < 17 ? 'greetingAfternoon' : 'greetingEvening');
  $('#dashDate').textContent = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  owner.onLanguage();
});

applyLanguage();
pages[site.dataset.page]()
  .then(page => page.default({ openProfile, register: owner.openRegister, openDashboard: owner.openDashboard }))
  .catch(error => console.error('This page could not start', error))
  .finally(() => {
    applyLanguage(); // again, for what the page has drawn since
    openFromAddress();
  });
