// The public page of one business. It opens over any page as ?business=<id>, so it can be shared, refreshed and left
// with the browser's back button.
import { categoryOf } from '../config/categories';
import { formatHours } from '../lib/hours';
import { $, $$, catLabel, closeModal, esc, fill, getJson, hoursText, icon, onLanguage, t, toast } from './core.js';
import { bookingFor, directionsUrl, doctorFacts, fullAddress, isSaved, openContact, openLabel, photo, showPhone, toListing, whatsappUrl } from './listings.js';
import { showState } from './results.js';
import { isOpen, showHome, showView } from './views.js';

const container = $('#profileContainer');
let business = null, tab = 'overview', wanted = '', opened = false;

const idInAddress = () => new URLSearchParams(location.search).get('business');
export function openProfile(id, openTab = 'overview') {
  closeModal();
  if (idInAddress() !== id) {
    const url = new URL(location.href);
    url.searchParams.set('business', id);
    history.pushState(null, '', url);
    opened = true;
  }
  load(id, openTab);
}
/** Goes back in the browser's history when the profile was opened from this page, so no extra step is left behind. */
function leave() {
  if (opened) history.back(); else showHome();
}
window.addEventListener('popstate', () => {
  const id = idInAddress();
  opened = false;
  closeModal();
  if (id) load(id, 'overview'); else if (isOpen('profile')) showView('home');
});
/** Opens the business in the address of a page that has just loaded. */
export function openFromAddress() {
  const id = idInAddress();
  if (id) load(id, 'overview');
}

async function load(id, openTab) {
  wanted = id;
  tab = openTab;
  business = null;
  container.innerHTML = '<div class="profile-skeleton" aria-busy="true"><div class="card-skeleton"></div><div class="card-skeleton"></div></div>';
  showView('profile');
  try {
    const reply = await getJson(`/api/businesses/${encodeURIComponent(id)}`);
    if (wanted !== id) return;
    business = toListing(reply.business);
    draw();
  } catch (error) {
    if (wanted !== id) return;
    const gone = error.status === 404;
    showState(container, {
      title: t(gone ? 'listingGoneTitle' : 'errorTitle'), text: t(gone ? 'listingGone' : 'errorText'),
      actions: [...(gone ? [] : [[t('tryAgain'), () => load(id, openTab)]]), [t('backToDir'), leave]],
    });
  }
}
onLanguage(() => { if (business && isOpen('profile')) draw(); });

function draw() {
  const b = business, { slug, name: category } = categoryOf(b.category), booking = bookingFor(b.category);
  const contactLabel = booking ? booking.cta : t('getBestDeal'), contactIcon = icon(booking ? 'calendar' : 'quote');
  const tabs = [
    ['overview', t('tabOverview')],
    ...(b.photos.length ? [['photos', `${t('tabPhotos')} (${b.photos.length})`]] : []),
    ['offers', b.promotions.length ? `${t('dashPromos')} (${b.promotions.length})` : t('dashPromos')],
  ];
  container.innerHTML = `
    <div class="profile-crumb">
      <div class="crumb-trail"><a href="/">${esc(t('home'))}</a><span>/</span><a href="/categories/${slug}">${esc(catLabel(category))}</a><span>/</span><b>${esc(b.name)}</b></div>
      <button type="button" class="btn btn-white" id="profileBack">${icon('back')} ${esc(t('backToDir'))}</button>
    </div>

    <section class="profile-hero-card">
      <div class="profile-hero-copy">
        <div class="profile-badges"><span class="profile-tag tag-rank">${esc(catLabel(category))}</span></div>
        <h1>${esc(b.name)}</h1>
        ${b.hours ? `<div class="profile-submeta">${openLabel(b)}<span>·</span><span>${esc(formatHours(b.hours, hoursText()))}</span></div>` : ''}
        <p class="profile-address">${icon('pin')} ${esc(fullAddress(b))}</p>
        <div class="profile-action-bar">
          ${b.whatsapp ? `<button type="button" class="btn btn-purple" data-contact-open>${contactIcon} ${esc(contactLabel)}</button>` : ''}
          <button type="button" class="btn ${b.whatsapp ? 'btn-white' : 'btn-purple'}" data-call-open>${icon('phone')} ${esc(b.phone)}</button>
          ${b.whatsapp ? `<a class="btn btn-whatsapp" target="_blank" rel="noopener" href="${whatsappUrl(b)}">${icon('whatsapp')} ${esc(t('whatsapp'))}</a>` : ''}
          <a class="btn btn-white" target="_blank" rel="noopener" href="${directionsUrl(b)}">${icon('route')} ${esc(t('directions'))}</a>
          <button type="button" class="btn btn-white" data-save="${esc(b.id)}" aria-pressed="${isSaved(b.id)}">${icon('heart')} <span>${esc(t(isSaved(b.id) ? 'saved' : 'save'))}</span></button>
          <button type="button" class="btn btn-white" id="profileShare">${icon('share')} ${esc(t('share'))}</button>
        </div>
      </div>
      <div class="profile-hero-media">${photo(b)}</div>
    </section>

    <nav class="profile-tabs" role="tablist" aria-label="${esc(t('profileSections'))}">
      ${tabs.map(([id, label]) => `<button type="button" role="tab" aria-selected="${tab === id}" class="${tab === id ? 'tab-active' : ''}" data-ptab="${id}">${esc(label)}</button>`).join('')}
    </nav>

    <div class="profile-body">
      <div class="profile-main"><section class="profile-panel">${{ photos: photosTab, offers: offersTab }[tab]?.(b) ?? overviewTab(b)}</section></div>
      <aside class="profile-side">
        <div class="quick-quote-box">
          <h3>${esc(contactLabel)}</h3>
          <p>${esc(t(b.whatsapp ? 'waFormSub' : 'noWhatsapp'))}</p>
          ${b.whatsapp
            ? `<button type="button" class="btn btn-purple" data-contact-open>${contactIcon} ${esc(contactLabel)}</button>`
            : `<button type="button" class="btn btn-purple" data-call-open>${icon('phone')} ${esc(t('callToAsk'))}</button>`}
        </div>
        <div class="profile-panel">
          <h2>${esc(t('profileMapTitle'))}</h2>
          <p>${esc(fullAddress(b))}</p>
          ${b.coords ? '<div id="profileMap" class="mini-map"></div>' : ''}
          <a class="btn btn-soft" style="width:100%" target="_blank" rel="noopener" href="${directionsUrl(b)}">${icon('route')} ${esc(t('openInMaps'))}</a>
        </div>
      </aside>
    </div>`;

  $('#profileBack').onclick = leave;
  $$('[data-contact-open]', container).forEach(button => button.onclick = () => openContact(b));
  $$('[data-call-open]', container).forEach(button => button.onclick = () => showPhone(b));
  $('#profileShare').onclick = () => navigator.clipboard?.writeText(`${b.name}, ${fullAddress(b)}\n${location.href}`)
    .then(() => toast(t('shareCopied')))
    .catch(() => toast(t('shareFailed')));
  $$('[data-ptab]', container).forEach(button => button.onclick = () => { tab = button.dataset.ptab; draw(); });
  if (b.coords) import('./map.js').then(module => module.renderProfileMap(b)).catch(() => $('#profileMap')?.remove());
}

const facts = pairs => `<dl class="profile-facts">${pairs.filter(([, value]) => value).map(([key, value]) => `<div><dt>${esc(t(key))}</dt><dd style="font-size:15px">${value}</dd></div>`).join('')}</dl>`;
function overviewTab(b) {
  const links = Object.entries({ facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', bookingUrl: t('bookOnline') })
    .filter(([key]) => /^https?:/i.test(b.socialLinks?.[key] ?? ''));
  const subheading = text => `<h3 style="font-size:15px;margin-top:18px">${esc(text)}</h3>`;
  return `<h2>${esc(b.name)}</h2>
    ${b.description ? `<p class="profile-description">${esc(b.description)}</p>` : ''}
    ${facts([
      ['rfCategory', esc(catLabel(b.category))], ...doctorFacts(b).map(([key, value]) => [key, esc(value)]),
      ['townLabel', esc(b.town)], ['districtLabel', b.district && esc(b.district)], ['rfPhone', esc(b.phone)],
      ['rfHours', b.hours && esc(formatHours(b.hours, hoursText()))], ['rfYear', b.yearEstablished && Number(b.yearEstablished)],
      ['rfWebsite', b.website && `<a href="${esc(b.website)}" target="_blank" rel="noopener nofollow ugc">${esc(b.website.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''))}</a>`],
    ])}
    ${links.length ? `${subheading(t('socialTitle'))}<div class="social-link-pills">${links.map(([key, label]) => `<a class="btn btn-soft" href="${esc(b.socialLinks[key])}" target="_blank" rel="noopener nofollow ugc">${esc(label)}</a>`).join('')}</div>` : ''}
    ${b.services?.length ? `${subheading(t('dashServices'))}<div class="payment-pills">${b.services.map(name => `<span>${esc(name)}</span>`).join('')}</div>` : ''}
    ${b.payments?.length ? `${subheading(t('rfPayments'))}<div class="payment-pills">${b.payments.map(name => `<span>${esc(t(`pay:${name}`))}</span>`).join('')}</div>` : ''}
    <p style="margin-top:16px">${esc(t('ownerSubmitted'))}</p>`;
}
function photosTab(b) {
  return `<h2>${esc(t('tabPhotos'))}</h2>
    <div class="photo-gallery">${b.photos.map((src, i) => `<img loading="lazy" decoding="async" src="${esc(src)}" alt="${esc(`${b.name} ${i + 1}`)}">`).join('')}</div>`;
}
function offersTab(b) {
  return `<h2>${esc(t('dashPromos'))}</h2>
    ${b.promotions.length ? `<div class="public-promo-grid">${b.promotions.map(p => `<article class="public-promo-card">
      ${p.bannerUrl ? `<img class="public-promo-banner" loading="lazy" decoding="async" src="${esc(p.bannerUrl)}" alt="${esc(p.title)}">` : ''}
      <div class="public-promo-copy">
        ${p.badge ? `<span class="dash-promo-badge">${esc(p.badge)}</span>` : ''}
        <h3>${esc(p.title)}</h3>
        ${p.note ? `<p>${esc(p.note)}</p>` : ''}
        ${b.whatsapp ? `<a class="btn btn-whatsapp" target="_blank" rel="noopener" href="${whatsappUrl(b, fill('waPromo', { name: b.name, title: p.title }))}">${icon('whatsapp')} ${esc(t('claimOffer'))}</a>` : ''}
      </div>
    </article>`).join('')}</div>` : `<p>${esc(t('noPromos'))}</p>`}`;
}
