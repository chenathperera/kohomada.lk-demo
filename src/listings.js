// Business cards and what a visitor can do from them: call, message, book, get directions and save.
import { categoryOf, DOCTORS_SLUG } from '../config/categories';
import { openState } from '../lib/hours';
import { formatPhone, isMobile } from '../lib/phone';
import { $, $$, artFor, catLabel, closeModal, esc, fill, getJson, icon, lang, openModal, readStore, t, toast, writeStore } from './core.js';
import { bindGalleries, gallery } from './gallery.js';
import { bookingCtaSi } from './i18n.js';

/** Every business shown so far, by id. */
export const shown = new Map();
/** Turns a record from the server into what the cards and the profile use. Only submitted details are shown. */
export function toListing(record) {
  const listing = {
    ...record,
    phone: formatPhone(record.phone),
    whatsapp: isMobile(record.phone) ? record.phone.slice(1) : '',
    coords: record.location ? [record.location.lat, record.location.lng] : null,
    website: /^https?:/i.test(record.website || '') ? record.website : '',
    photos: record.photos ?? [],
    services: record.services ?? [],
    /** What the card shows: the profile image first, then the gallery. */
    images: [...new Set([record.profileImage, ...(record.photos ?? [])].filter(Boolean))],
    promotions: record.promotions ?? [],
  };
  shown.set(listing.id, listing);
  return listing;
}

export function fullAddress({ address, town, district }) {
  const parts = [address];
  for (const part of [town, district]) if (part && !parts.join(', ').toLowerCase().includes(part.toLowerCase())) parts.push(part);
  return parts.join(', ');
}
/** Whether the business is open right now, worked out from the hours its owner gave. */
export function openLabel(b) {
  if (!b.hours) return '';
  const { open, until } = openState(b.hours);
  return `<span class="${open ? 'biz-open' : 'biz-closed'}">${esc(!open ? t('closedNow') : until ? fill('openUntil', { time: until }) : t('hoursOpen24'))}</span>`;
}
export const directionsUrl = b => `https://www.google.com/maps/dir/?api=1&destination=${b.coords ? `${Number(b.coords[0])},${Number(b.coords[1])}` : encodeURIComponent(`${fullAddress(b)}, Sri Lanka`)}`;
export const whatsappUrl = (b, text = fill('waGreeting', { name: b.name })) => `https://wa.me/${esc(b.whatsapp)}?text=${encodeURIComponent(text)}`;
/** The owner's picture, or else the logo, over the category icon. The icon stays when neither can load. */
export const photo = b => `<div class="photo${b.profileImage ? '' : ' photo-art'}">${artFor(b.category)}${b.profileImage || b.logoUrl ? `<img${b.profileImage ? '' : ' class="photo-logo"'} loading="lazy" decoding="async" src="${esc(b.profileImage || b.logoUrl)}" alt="" onerror="this.remove()">` : ''}</div>`;

/** Categories that take bookings, with the time slots a customer can ask for. */
const BOOKINGS = {
  'Barber shops': { cta: 'Book appointment', slots: ['9:30 am', '11:00 am', '1:30 pm', '3:00 pm', '5:00 pm', '6:30 pm'] },
  'Restaurants': { cta: 'Reserve a table', slots: ['12:30 pm', '1:30 pm', '6:30 pm', '7:30 pm', '8:30 pm'] },
  'Beauty salons': { cta: 'Book session', slots: ['10:00 am', '11:30 am', '2:00 pm', '3:30 pm', '5:00 pm'] },
  'Doctors & Health': { cta: 'Channel doctor', slots: ['8:30 am', '10:00 am', '11:30 am', '4:00 pm', '5:30 pm', '7:00 pm'] },
  'Vehicle services': { cta: 'Book service slot', slots: ['8:30 am', '10:00 am', '11:30 am', '2:00 pm', '3:30 pm'] },
  'Hotels': { cta: 'Book a room', slots: null },
  'Fitness': { cta: 'Book trial / session', slots: ['6:30 am', '8:00 am', '4:30 pm', '6:00 pm', '7:30 pm'] },
};
export function bookingFor(category) {
  const { name } = categoryOf(category), booking = BOOKINGS[name];
  return booking && { ...booking, cta: lang === 'si' ? bookingCtaSi[name] : booking.cta };
}

/** What a doctor's registration says about them, as [label, value] pairs. Their licence number is never public. */
export const doctorFacts = b => categoryOf(b.category).slug !== DOCTORS_SLUG ? [] : [
  ['rfSpecialty', b.doctorSpecialty], ['rfQualifications', b.doctorQualifications], ['rfHospital', b.doctorHospital],
  ['rfTreats', b.doctorTreats], ['rfChannelingFee', b.channelingFee && `LKR ${Number(b.channelingFee).toLocaleString('en-LK')}`],
].filter(([, value]) => value);

/* ---------- Cards ---------- */
/** The owner's logo in a circle, or a neutral shop sign when there is none. */
const logo = b => `<span class="biz-logo">${icon('store')}${b.logoUrl ? `<img loading="lazy" decoding="async" src="${esc(b.logoUrl)}" alt="${esc(fill('logoAlt', { name: b.name }))}" onerror="this.remove()">` : ''}</span>`;

/** The category, then what the owner says they offer. A doctor's specialty, hospital and fee count as that too. */
function chips(b) {
  const doctor = categoryOf(b.category).slug === DOCTORS_SLUG ? [b.doctorSpecialty, b.doctorHospital, b.channelingFee && `${t('feeChip')} LKR ${Number(b.channelingFee).toLocaleString('en-LK')}`] : [];
  return [catLabel(categoryOf(b.category).name), ...doctor, ...b.services].filter(Boolean).map(text => `<li title="${esc(text)}">${esc(text)}</li>`).join('');
}
function cardActions(b) {
  const booking = bookingFor(b.category), id = esc(b.id);
  const call = `<button type="button" class="biz-call" data-call="${id}">${icon('phone')} ${esc(t('call'))}</button>`;
  // A landline has no WhatsApp, and enquiries are sent there, so the call is all there is.
  return !b.whatsapp ? call : `${call}<a class="biz-whatsapp" target="_blank" rel="noopener" href="${whatsappUrl(b)}">${icon('whatsapp')} ${esc(t('whatsapp'))}</a>
      <button type="button" class="biz-deal" data-contact="${id}">${icon(booking ? 'calendar' : 'tag')} ${esc(booking ? booking.cta : t('getBestDeal'))}</button>`;
}
/**
 * The frame of a card: photos on the left and the details on the right. The card itself stacks them when it is narrow,
 * see src/style.css. `attribute` and the other parts are HTML.
 */
export const cardFrame = (b, { attribute, photos, title, meta, links, actions }) => `<article class="business-card" ${attribute}><div class="biz-body">
    ${photos}
    <div class="biz-details">
      <div class="biz-head">${logo(b)}
        <div>
          <h3>${title}</h3>
          <p class="biz-meta">${meta}</p>
        </div>
      </div>
      <p class="biz-address">${icon('pin')}<span>${esc(fullAddress(b))}</span></p>
      <ul class="biz-chips">${chips(b)}</ul>
      <div class="biz-links">${links}</div>
      <div class="biz-actions">${actions}</div>
    </div>
  </div></article>`;
export function businessCard(b) {
  const isSaved = saved.has(b.id), id = esc(b.id), offer = b.promotions[0];
  const overPhoto = `<button type="button" class="save-button${isSaved ? ' saved' : ''}" aria-label="${esc(`${t('save')}: ${b.name}`)}" aria-pressed="${isSaved}" data-save="${id}">${icon('heart')}</button>
      ${offer ? `<button type="button" class="biz-offer" data-profile="${id}" data-tab="offers">${icon('tag')}<span><b>${esc(offer.badge || offer.title)}</b>${offer.badge ? `<small>${esc(offer.title)}</small>` : ''}</span></button>` : ''}`;
  return cardFrame(b, {
    attribute: `data-business="${id}"`,
    photos: gallery(b, overPhoto),
    title: `<button type="button" data-profile="${id}" title="${esc(b.name)}">${esc(b.name)}</button>`,
    meta: `<span>${icon('star-outline')} ${esc(t('dashNoReviews'))}</span>${openLabel(b)}`,
    links: `<a target="_blank" rel="noopener" href="${directionsUrl(b)}">${icon('route')} ${esc(t('directions'))}</a>
        <button type="button" data-profile="${id}">${icon('store')} ${esc(t('viewProfile'))}</button>`,
    actions: cardActions(b),
  });
}
/** One listener for all cards on the page. Anything with these attributes works, wherever it is drawn. */
export function bindCards(openProfile) {
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-call],[data-contact],[data-save],[data-profile]');
    if (!button) return;
    const { call, contact, save, profile, tab } = button.dataset;
    if (call) showPhone(shown.get(call));
    else if (contact) openContact(shown.get(contact));
    else if (save) toggleSaved(save);
    else openProfile(profile, tab);
  });
  bindGalleries(id => shown.get(id));
}

/* ---------- Saved businesses ---------- */
const savedKey = 'kohomada-saved', LIST_MAX = 24;
// The site once had fictional businesses, and a visitor may still have some of those saved.
const saved = new Set(readStore(savedKey).filter(id => /^[a-f\d]{24}$/.test(id)));
export const isSaved = id => saved.has(id);
function syncSaved() {
  const button = $('#savedBtn');
  if (button) { $('#savedCount').textContent = String(saved.size); button.classList.toggle('has-saved', saved.size > 0); }
  $$('[data-save]').forEach(heart => {
    heart.classList.toggle('saved', saved.has(heart.dataset.save));
    heart.setAttribute('aria-pressed', String(saved.has(heart.dataset.save)));
    const label = $('span', heart);
    if (label) label.textContent = t(saved.has(heart.dataset.save) ? 'saved' : 'save');
  });
}
function toggleSaved(id) {
  if (!saved.delete(id)) saved.add(id);
  writeStore(savedKey, [...saved]);
  syncSaved();
  toast(t(saved.has(id) ? 'savedAdded' : 'savedRemoved'));
}
async function showSaved() {
  if (!saved.size) { openModal(t('savedTitle'), t('savedEmpty')); return; }
  openModal(t('savedTitle'), t('loading'), '', '', t('close'));
  try {
    const { businesses } = await getJson(`/api/businesses?ids=${[...saved].slice(-LIST_MAX)}&limit=${LIST_MAX}`);
    $('#modalText').textContent = t(businesses.length ? 'savedText' : 'savedEmpty');
    $('#modalExtra').innerHTML = `<div class="saved-list">${businesses.map(b => `<button type="button" class="saved-item" data-profile="${esc(b.id)}"><span><b>${esc(b.name)}</b><small>${esc(catLabel(b.category))} · ${esc(b.town)}</small></span>${icon('arrow')}</button>`).join('')}</div>`;
  } catch {
    $('#modalText').textContent = t('errorText');
  }
}
$('#savedBtn')?.addEventListener('click', showSaved);
syncSaved();

/* ---------- Calls and WhatsApp messages ---------- */
export function showPhone(b) {
  openModal(`${t('call')} · ${b.name}`, fullAddress(b), `<div class="profile-facts" style="grid-template-columns:1fr"><div><dt>${esc(t('rfPhone'))}</dt><dd>${esc(b.phone)}</dd></div></div>
    <div style="display:grid;gap:8px;margin-top:12px">
      <a class="btn btn-purple" href="tel:${esc(b.phone.replace(/\s+/g, ''))}">${icon('phone')} ${esc(t('call'))} ${esc(b.phone)}</a>
      ${b.whatsapp ? `<a class="btn btn-whatsapp" target="_blank" rel="noopener" href="${whatsappUrl(b)}">${icon('whatsapp')} ${esc(t('whatsapp'))}</a>` : ''}
    </div>`, '', false);
}

/** A date as YYYY-MM-DD in the visitor's own time zone. */
function isoDate(from = new Date(), offsetDays = 0) {
  const d = new Date(from);
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Asks what the visitor wants, then opens WhatsApp with the message filled in. Businesses in a category that takes
 * bookings get a date and time too. The visitor sends it from their own phone; the site stores nothing.
 */
export function openContact(b) {
  const booking = bookingFor(b.category), slots = booking?.slots;
  const what = t(booking ? 'formBookingFor' : 'formLookingFor');
  const dateField = (name, label, offset) => `<label>${esc(label)}<input type="date" name="${name}" required min="${isoDate(undefined, offset)}" value="${isoDate(undefined, offset)}"></label>`;
  openModal(`${booking ? booking.cta : t('getBestDeal')} · ${b.name}`, t('waFormSub'), `<form id="contactForm" class="registration-form">
    <label>${esc(what)}<input name="detail" required maxlength="140"></label>
    ${slots ? dateField('date', t('formDate'), 0) : ''}
    ${booking && !slots ? `<div class="booking-row-2">${dateField('date', t('formCheckIn'), 0)}${dateField('checkout', t('formCheckOut'), 1)}</div>` : ''}
    ${slots ? `<div>
      <small style="display:block;margin-bottom:6px;font-weight:600;color:var(--ink)">${esc(t('formTime'))}</small>
      <div class="slot-picker" role="group" aria-label="${esc(t('formTime'))}">${slots.map((slot, i) => `<button type="button" class="${i ? '' : 'active'}" aria-pressed="${!i}" data-slot="${esc(slot)}">${esc(slot)}</button>`).join('')}</div>
    </div>` : ''}
    <label>${esc(t('formYourName'))}<input name="customer" required maxlength="60" autocomplete="name"></label>
    <button class="btn btn-purple" type="submit">${icon('whatsapp')} ${esc(t('waContinue'))}</button>
  </form>`, '', false);

  const form = $('#contactForm'), { date, checkout } = form.elements;
  let slot = slots?.[0];
  $$('[data-slot]', form).forEach(button => button.onclick = () => {
    slot = button.dataset.slot;
    $$('[data-slot]', form).forEach(other => { other.classList.toggle('active', other === button); other.setAttribute('aria-pressed', String(other === button)); });
  });
  // Check-out must be after check-in.
  if (checkout) date.onchange = () => {
    if (!date.value) return;
    checkout.min = isoDate(`${date.value}T12:00:00`, 1);
    if (checkout.value < checkout.min) checkout.value = checkout.min;
  };
  form.onsubmit = event => {
    event.preventDefault();
    const { detail, customer } = form.elements;
    window.open(whatsappUrl(b, [
      fill('waGreeting', { name: b.name }),
      `${what} ${detail.value.trim()}`,
      checkout ? `${t('formCheckIn')}: ${date.value}\n${t('formCheckOut')}: ${checkout.value}` : slot && `${t('formDate')}: ${date.value}, ${slot}`,
      `${t('formYourName')}: ${customer.value.trim()}`,
    ].filter(Boolean).join('\n')), '_blank', 'noopener');
    closeModal();
    toast(fill('waOpened', { name: b.name }));
  };
}
