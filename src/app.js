import { businesses, sampleJobs, JOB_CATEGORIES, sampleDoctors, DOCTOR_SPECIALTIES } from './data.js';
import { translations, categoryLabelsSi, bookingCtaSi } from './i18n.js';
import { BROWSE_CATEGORY } from '../config/categories';
import { DEFAULT_TOWN, DISTRICT_OF, TOWN_CENTERS } from '../config/locations';
import { DAYS, formatHours, openState } from '../lib/hours';
import { formatPhone, isMobile } from '../lib/phone';
import { showTownHero } from './hero.js';
import { initOwner } from './owner.js';

const langKey = 'kohomada-lang';
let currentLang = localStorage.getItem(langKey) === 'si' ? 'si' : 'en';
const t = key => (translations[currentLang] && translations[currentLang][key]) || translations.en[key] || key;
const catLabel = name => (currentLang === 'si' && categoryLabelsSi[name]) ? categoryLabelsSi[name] : name;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = name => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const art = name => `<svg class="art" aria-hidden="true"><use href="#c-${name}"/></svg>`;
const readStore = key => { try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
const writeStore = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is unavailable, keep going */ } };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let motionApi = null;
const scrollTo = (target, block = 'start') => {
  if (motionApi?.smoothScrollTo && block === 'start') { motionApi.smoothScrollTo(target); return; }
  $(target)?.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block });
};

import('./map.js')
  .then(module => { window.renderLeafletMap = module.renderLeafletMap; window.dispatchEvent(new Event('leaflet-ready')); })
  .catch(error => { console.warn('React Leaflet could not load', error); window.dispatchEvent(new Event('leaflet-failed')); });

import('./motion.js')
  .then(module => { motionApi = module; module.initMotion(); })
  .catch(error => console.warn('Motion libraries could not load', error));

/* ---------- Data ---------- */
const categories = [
  ['barber', 'Barber shops'], ['food', 'Restaurants'], ['clothes', 'Clothing'], ['beauty', 'Beauty salons'],
  ['grocery', 'Grocery stores'], ['tuk', 'Vehicle services'], ['pharmacy', 'Pharmacies'], ['doctor', 'Doctors & Health'], ['fitness', 'Fitness'],
  ['hotel', 'Hotels'], ['hardware', 'Hardware'], ['phone', 'Electronics'], ['more', 'More services'],
];
/** The home page category a business is found under. Categories without a card of their own are under "More services". */
const browseCategory = name => BROWSE_CATEGORY[name] || (categories.some(([, category]) => category === name) ? name : 'More services');
const artFor = category => categories.find(([, name]) => name === browseCategory(category))[0];
// Active towns added in the admin panel join this list once GET /api/locations has answered.
const townCenters = TOWN_CENTERS, districtOf = DISTRICT_OF;
/** Day names and wording for opening hours in the current language. */
const hoursText = () => ({
  days: Object.fromEntries(DAYS.map(day => [day, t(`day${day[0].toUpperCase()}${day.slice(1)}`)])),
  everyDay: t('dayEvery'), open24: t('hoursOpen24'), nextDay: t('hoursNextDay'),
});
const townOf = b => b.place.split(' · ')[0];
const fullAddress = b => b.address.toLowerCase().includes(townOf(b).toLowerCase()) ? b.address : `${b.address}, ${townOf(b)}`;
// `businesses` starts with the fictional samples; approved listings from the database are added in front.
const samples = [...businesses];
const findBusiness = id => businesses.find(b => b.id === id);
/** Turns a record from GET /api/businesses into a directory listing. Only submitted details are shown. */
const toListing = record => ({
  id: record.id,
  sample: false,
  name: record.name,
  category: record.category,
  place: record.town,
  address: record.address,
  phone: formatPhone(record.phone),
  whatsapp: isMobile(record.phone) ? record.phone.slice(1) : '',
  coords: record.location ? [record.location.lat, record.location.lng] : null,
  services: '',
  description: record.description,
  hours: record.hours,
  payments: record.payments,
  website: /^https?:/i.test(record.website || '') ? record.website : '',
  established: record.yearEstablished,
  logoUrl: record.logoUrl,
  profileImage: record.profileImage || null,
  socialLinks: record.socialLinks || null,
  photos: Array.isArray(record.photos) ? record.photos : [],
  promotions: Array.isArray(record.promotions) ? record.promotions : [],
  offer: Array.isArray(record.promotions) && record.promotions[0]
    ? [record.promotions[0].badge, record.promotions[0].title].filter(Boolean).join(' · ')
    : '',
});
/** Whether a real business is open right now, worked out from the hours its owner gave. */
function openLabel(b) {
  if (b.sample) return `<span class="biz-open">${esc(b.open)}</span>`;
  if (!b.hours) return '';
  const { open, until } = openState(b.hours);
  const label = !open ? t('closedNow') : until ? t('openUntil').replace('{time}', until) : t('hoursOpen24');
  return `<span class="${open ? 'biz-open' : 'biz-closed'}">${esc(label)}</span>`;
}
const PAGE = 8;

const categoryGrid = $('#categoryGrid'), businessGrid = $('#businessGrid'), townSelect = $('#townSelect'), districtSelect = $('#districtSelect');
// Favourites used to be stored by name; samples saved that way are matched to their id.
const saved = new Set(readStore('kohomada-saved').map(value => samples.find(b => b.name === value)?.id ?? value));
let activeCategory = '', sortMode = 'top', activeQuery = '', directoryView = 'list', selectedBusiness = '', showAll = false;
const quickFilters = { real: false, topRated: false, offers: false };
const helpfulStoreKey = 'kohomada-review-helpful';

/** Categories that take bookings, with the time slots a customer can ask for. */
const bookingConfigs = {
  'Barber shops': { cta: 'Book appointment', slots: ['9:30 am', '11:00 am', '1:30 pm', '3:00 pm', '5:00 pm', '6:30 pm'] },
  'Restaurants': { cta: 'Reserve a table', slots: ['12:30 pm', '1:30 pm', '6:30 pm', '7:30 pm', '8:30 pm'] },
  'Beauty salons': { cta: 'Book session', slots: ['10:00 am', '11:30 am', '2:00 pm', '3:30 pm', '5:00 pm'] },
  'Doctors & Health': { cta: 'Channel doctor', slots: ['8:30 am', '10:00 am', '11:30 am', '4:00 pm', '5:30 pm', '7:00 pm'] },
  'Vehicle services': { cta: 'Book service slot', slots: ['8:30 am', '10:00 am', '11:30 am', '2:00 pm', '3:30 pm'] },
  'Hotels': { cta: 'Book a room', slots: null },
  'Fitness': { cta: 'Book trial / session', slots: ['6:30 am', '8:00 am', '4:30 pm', '6:00 pm', '7:30 pm'] }
};
function getBookingConfig(category) {
  const mapped = browseCategory(category);
  const cfg = bookingConfigs[mapped];
  if (!cfg) return null;
  return currentLang === 'si' && bookingCtaSi[mapped] ? { ...cfg, cta: bookingCtaSi[mapped] } : cfg;
}
const whatsappUrl = (b, text = '') => `https://wa.me/${esc(b.whatsapp)}?text=${encodeURIComponent(text || t('waGreeting').replace('{name}', () => b.name))}`;
/** Opens WhatsApp with the message filled in. Nothing is sent until the visitor presses send there. */
function continueOnWhatsApp(b, message) {
  window.open(whatsappUrl(b, message), '_blank', 'noopener');
  closeModal();
  toast(t('waOpened').replace('{name}', () => b.name));
}
// Samples are fictional, so nothing on them may contact anyone.
const sampleLock = b => b.sample ? ` disabled title="${esc(t('sampleNoContact'))}"` : '';

/* ---------- Toast and dialog ---------- */
const toastEl = $('#toast');
let toastTimer;
function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2300);
}

const modal = $('#modal');
let returnFocus = null;
function openModal(title, text, extraHtml = '', mediaHtml = '', okLabel = '') {
  if (!modal.classList.contains('open')) returnFocus = document.activeElement;
  $('#modalTitle').textContent = title;
  $('#modalText').textContent = text;
  $('#modalExtra').innerHTML = extraHtml || '';
  $('#modalMedia').innerHTML = mediaHtml || '';
  const okBtn = $('#modalOk');
  okBtn.textContent = okLabel || 'Sounds good';
  okBtn.hidden = false;
  modal.classList.add('open');
  document.body.classList.add('modal-open');
  $('.modal-card').scrollTop = 0;
  $('#modalClose').focus({ preventScroll: true });
}
function closeModal() {
  modal.classList.remove('open');
  document.body.classList.remove('modal-open');
  returnFocus?.focus?.({ preventScroll: true });
}
$('#modalClose').onclick = closeModal;
$('#modalOk').onclick = closeModal;
modal.onclick = event => { if (event.target === modal) closeModal(); };
document.addEventListener('keydown', event => {
  if (!modal.classList.contains('open')) return;
  if (event.key === 'Escape') closeModal();
  if (event.key === 'Tab') {
    const stops = $$('button:not([hidden]),a[href],input,select', modal).filter(el => el.offsetParent);
    const first = stops[0], last = stops.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});

/* ---------- Categories ---------- */
function renderCategories() {
  categoryGrid.innerHTML = categories.map(([key, name]) => `<button class="category-card" data-category="${name}" aria-pressed="${activeCategory === name}">${art(key)}<b>${esc(catLabel(name))}</b><small>${esc(t(key === 'more' ? 'exploreAll' : 'browsePlaces'))}</small></button>`).join('');
  $$('[data-category]').forEach(button => button.onclick = () => {
    const picked = button.dataset.category;
    const next = activeCategory === picked ? '' : picked;
    setCategory(next);
    scrollTo(picked === 'Doctors & Health' && next === 'Doctors & Health' ? '#healthSection' : '#businesses');
  });
  motionApi?.bindSpotlightCards?.($$('.category-card'));
}
renderCategories();
function setCategory(name) {
  activeCategory = name;
  showAll = false;
  $$('[data-category]').forEach(card => card.setAttribute('aria-pressed', String(card.dataset.category === name)));
  renderBusinesses();
}

/* ---------- Directory ---------- */
function distanceKm(a, b) {
  const rad = x => x * Math.PI / 180, dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(value));
}
const fillerWords = new Set(['near', 'me', 'and', 'in', 'the', 'a', 'at', 'for', 'around']);
const queryWords = query => query.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(word => word && !fillerWords.has(word));
/** The town a search is about: one it names, or the home town of a business searched by its full name. */
function searchedTown(query) {
  const words = queryWords(query), town = Object.keys(districtOf).find(name => queryWords(name).every(word => words.includes(word)));
  if (town && words.length === queryWords(town).length) return town;
  const named = businesses.find(b => b.name.toLowerCase() === query.toLowerCase());
  if (named) return townOf(named);
  // In "Madhu Bakers" the town is only part of a business name.
  const isName = town && businesses.some(b => townOf(b) !== town && words.every(word => b.name.toLowerCase().includes(word)));
  return isName ? '' : town || '';
}
/** Samples carry a made-up distance; real listings are measured from the centre of their town. */
const listedKm = b => b.sample ? parseFloat(b.place.split('· ')[1]) : b.coords && townCenters[b.place] ? distanceKm(townCenters[b.place], b.coords) : 9999;
const directionsUrl = b => `https://www.google.com/maps/dir/?api=1&destination=${b.coords ? `${Number(b.coords[0])},${Number(b.coords[1])}` : encodeURIComponent(`${fullAddress(b)}, Sri Lanka`)}`;
const photo = (business, width) => `<div class="photo ${(business.img || business.profileImage) ? '' : 'photo-art'}">${art(artFor(business.category))}${business.profileImage ? `<img loading="lazy" src="${esc(business.profileImage)}" alt="" onerror="this.remove()">` : ''}${business.logoUrl ? `<img class="photo-logo" loading="lazy" src="${esc(business.logoUrl)}" alt="" onerror="this.remove()">` : ''}${business.img ? `<img loading="lazy" src="https://images.unsplash.com/${esc(business.img)}?auto=format&fit=crop&w=${width}&q=78" alt="" onerror="this.remove()">` : ''}</div>`;

function cardActions(b) {
  const bookCfg = getBookingConfig(b.category);
  const label = bookCfg ? `${icon('calendar')} ${esc(bookCfg.cta)}` : `${icon('quote')} ${esc(t('getBestDeal'))}`;
  const call = `<button type="button" data-call="${esc(b.id)}"${sampleLock(b)}>${icon('phone')} ${esc(t('call'))}</button>`;
  if (b.whatsapp) {
    return `${call}
      <a target="_blank" rel="noopener" href="${whatsappUrl(b)}">${icon('whatsapp')} ${esc(t('whatsapp'))}</a>
      <button type="button" class="deal-btn" data-${bookCfg ? 'book' : 'enquiry'}="${esc(b.id)}">${label}</button>`;
  }
  // A sample, or a real business that gave a landline.
  const lock = b.sample ? sampleLock(b) : ` disabled title="${esc(t('noWhatsapp'))}"`;
  return `${call}
      <button type="button"${lock}>${icon('whatsapp')} ${esc(t('whatsapp'))}</button>
      ${b.sample ? `<button type="button" class="deal-btn"${lock}>${label}</button>` : `<button type="button" class="deal-btn" data-call="${esc(b.id)}">${icon('phone')} ${esc(t('callToAsk'))}</button>`}`;
}

function businessCard(b) {
  const isSaved = saved.has(b.id), town = townOf(b);
  const rating = b.sample ? `${icon('star')}<b>${esc(b.rating)}</b> (${Number(b.reviews)})` : esc(t('newListing'));
  const where = b.sample ? `${town}, ${b.place.split(' · ')[1]}` : fullAddress(b);
  const offerRow = b.offer ? `<div class="biz-offer-line">${icon('tag')}<span>${esc(b.offer)}</span></div>` : '';
  return `<article class="business-card ${selectedBusiness === b.id ? 'card-selected' : ''}" data-business="${esc(b.id)}">
    <div class="business-image">${photo(b, 780)}
      <span class="rank-badge ${b.sample ? 'sample-badge' : ''}">${b.sample ? `<b>${esc(t('sample'))}</b> · ` : ''}${esc(catLabel(b.category))}</span>
      <button class="save-button ${isSaved ? 'saved' : ''}" aria-label="Save ${esc(b.name)}" aria-pressed="${isSaved}" data-save="${esc(b.id)}">${icon('heart')}</button>
    </div>
    <div class="biz-topline"><h3>${esc(b.name)}</h3><span class="biz-rating">${rating}</span></div>
    <p class="biz-meta">${esc(where)} ${openLabel(b)}</p>
    ${offerRow}
    <div class="biz-quick-actions">
      ${cardActions(b)}
    </div>
    <div class="biz-bottom"><span class="score">${b.sample ? `<b>${Number(b.score)}</b> ${esc(t('kohomadaScore'))}` : ''}</span>
      <a class="icon-btn" aria-label="Directions to ${esc(b.name)}" title="${esc(t('directions'))}" target="_blank" rel="noopener" href="${directionsUrl(b)}">${icon('route')}</a>
      <button class="btn btn-soft" data-profile="${esc(b.id)}">${esc(t('viewProfile'))}</button></div>
  </article>`;
}

/** With only a town chosen, the town simply has no listings yet; otherwise the filters are too narrow. */
function emptyDirectory(town) {
  const onlyTown = town && !activeCategory && !activeQuery && !Object.values(quickFilters).some(Boolean);
  const [title, text, id, label] = onlyTown
    ? [t('noTownTitle').replace('{town}', town), t('noTownSub'), 'emptyRegister', t('listBizBtn')]
    : [t('noMatchesTitle'), t('noMatchesSub'), 'resetFilters', t('clearFilters')];
  return `<div class="no-results">${art('more')}<h3>${esc(title)}</h3><p>${esc(text)}</p><button class="btn btn-purple" id="${id}">${esc(label)}</button></div>`;
}

const searchText = b => `${b.name} ${b.category} ${browseCategory(b.category)} ${b.place} ${b.services} ${b.description || ''}`.toLowerCase();
function renderBusinesses() {
  const words = queryWords(activeQuery), town = townSelect.value;
  const chosenTown = searchedTown(activeQuery) || town;
  const chosenDistrict = !chosenTown ? districtSelect.value : '';
  const stem = activeCategory.toLowerCase().replace(/s$/, '');
  const rows = businesses.filter(b => {
    const haystack = searchText(b);
    return (!activeCategory || activeCategory === 'More services' || browseCategory(b.category) === activeCategory || b.category.toLowerCase().includes(stem))
      && (!chosenTown || townOf(b) === chosenTown)
      && (!chosenDistrict || districtOf[townOf(b)] === chosenDistrict)
      && (!quickFilters.real || !b.sample)
      && (!quickFilters.topRated || parseFloat(b.rating) >= 4.8)
      && (!quickFilters.offers || Boolean(b.offer))
      && words.every(word => haystack.includes(word));
  });
  // Real listings always come before samples; within each group the chosen sort applies.
  const compare = {
    near: (a, b) => listedKm(a) - listedKm(b),
    popular: (a, b) => (b.reviews || 0) - (a.reviews || 0),
    top: (a, b) => (a.rank || 0) - (b.rank || 0)
  }[sortMode];
  rows.sort((a, b) => Number(a.sample) - Number(b.sample) || compare(a, b));

  const visible = showAll || directoryView !== 'list' ? rows : rows.slice(0, PAGE);
  businessGrid.innerHTML = visible.map(businessCard).join('')
    || emptyDirectory(chosenTown);

  $('#directoryTown').textContent = chosenTown || t('yourArea');
  const realCount = rows.filter(b => !b.sample).length, sampleCount = rows.length - realCount;
  $('#resultCount').textContent = `${realCount} ${realCount === 1 ? t('placesSingular') : t('placesPlural')}${sampleCount ? ` · ${t('sampleCount').replace('{count}', sampleCount)}` : ''}`;
  $('#activeFilters').innerHTML = [
    activeCategory && ['category', catLabel(activeCategory)],
    activeQuery && ['query', `“${activeQuery}”`],
    quickFilters.real && ['real', t('qfReal')],
    quickFilters.topRated && ['topRated', t('qfTopRated')],
    quickFilters.offers && ['offers', t('qfOffers')]
  ].filter(Boolean)
    .map(([key, label]) => `<button class="filter-chip" data-clear="${key}" aria-label="Remove filter ${esc(label)}">${esc(label)}${icon('close')}</button>`).join('');
  $$('[data-clear]').forEach(chip => chip.onclick = () => {
    const k = chip.dataset.clear;
    if (k === 'category') setCategory('');
    else if (k === 'query') clearSearch();
    else toggleQuickFilter(k, false);
  });
  const more = $('#moreBtn');
  more.parentElement.hidden = rows.length <= PAGE || directoryView !== 'list';
  more.textContent = showAll ? t('showFewer') : `${t('showAll')} (${rows.length})`;

  $$('[data-save]', businessGrid).forEach(button => button.onclick = () => {
    const id = button.dataset.save;
    if (!saved.delete(id)) saved.add(id);
    writeStore('kohomada-saved', [...saved]);
    button.classList.toggle('saved', saved.has(id));
    button.setAttribute('aria-pressed', String(saved.has(id)));
    syncSavedBadge();
    toast(saved.has(id) ? 'Saved to your local favourites' : 'Removed from your favourites');
  });
  $$('[data-profile]', businessGrid).forEach(button => button.onclick = () => openProfile(button.dataset.profile));
  $$('[data-call]', businessGrid).forEach(button => button.onclick = () => showPhoneModal(button.dataset.call));
  $$('[data-enquiry]', businessGrid).forEach(button => button.onclick = () => openEnquiry(button.dataset.enquiry));
  $$('[data-book]', businessGrid).forEach(button => button.onclick = () => openBookingModal(button.dataset.book));
  $$('[data-business]', businessGrid).forEach(card => card.onmouseenter = () => window.dispatchEvent(new CustomEvent('map-highlight', { detail: card.dataset.business })));
  $('#emptyRegister')?.addEventListener('click', () => owner.openRegister());
  $('#resetFilters')?.addEventListener('click', () => {
    activeCategory = '';
    Object.keys(quickFilters).forEach(k => toggleQuickFilter(k, false, false));
    setCategory('');
    clearSearch();
  });

  const layout = $('#directoryLayout');
  layout.classList.toggle('map-only', directoryView === 'map');
  layout.classList.toggle('split-view', directoryView === 'split');
  $('#mapShell').hidden = directoryView === 'list';
  if (window.renderLeafletMap && directoryView !== 'list') {
    $('#mapShell').classList.remove('map-unavailable');
    window.renderLeafletMap(rows.filter(b => b.coords), townCenters[chosenTown] || townCenters[DEFAULT_TOWN]);
  }
  motionApi?.animateCards?.('#businessGrid .business-card');
}

function toggleQuickFilter(key, force, rerender = true) {
  quickFilters[key] = typeof force === 'boolean' ? force : !quickFilters[key];
  const btn = $(`[data-qf="${key}"]`);
  if (btn) btn.setAttribute('aria-pressed', String(quickFilters[key]));
  if (rerender) { showAll = false; renderBusinesses(); }
}
$$('[data-qf]').forEach(btn => btn.onclick = () => toggleQuickFilter(btn.dataset.qf));

function syncSavedBadge() {
  const pill = $('#savedBtn'), count = $('#savedCount');
  if (!pill || !count) return;
  count.textContent = String(saved.size);
  pill.classList.toggle('has-saved', saved.size > 0);
}
$('#savedBtn')?.addEventListener('click', () => {
  const items = businesses.filter(b => saved.has(b.id));
  if (!items.length) {
    openModal('Your saved favourites', 'Tap the heart on any local business to save it here for quick access.');
    return;
  }
  openModal(`Saved favourites (${items.length})`, 'Quick access to the local places you’ve bookmarked.');
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<div class="saved-list">${items.map(b => `<button class="saved-item" data-saved-open="${esc(b.id)}"><span><b>${esc(b.name)}</b><small>${esc(b.category)} · ${esc(b.place.split(' · ')[0])}</small></span>${icon('arrow')}</button>`).join('')}</div>`;
  $$('[data-saved-open]', $('#modalExtra')).forEach(btn => btn.onclick = () => openProfile(btn.dataset.savedOpen));
});
syncSavedBadge();

$$('[data-sort]').forEach(button => button.onclick = () => setSort(button.dataset.sort));
function setSort(mode) {
  sortMode = mode;
  $$('[data-sort]').forEach(b => { b.classList.toggle('selected', b.dataset.sort === mode); b.setAttribute('aria-pressed', String(b.dataset.sort === mode)); });
  renderBusinesses();
}
$$('[data-view]').forEach(button => button.onclick = () => {
  directoryView = button.dataset.view;
  $$('[data-view]').forEach(b => { b.classList.toggle('selected', b === button); b.setAttribute('aria-pressed', String(b === button)); });
  renderBusinesses();
});
$('#moreBtn').onclick = () => { showAll = !showAll; renderBusinesses(); if (!showAll) scrollTo('#businesses'); };

/* ---------- Town ---------- */
let navbarLocation = '';
const locationKey = 'kohomada-location';
const heroSlugs = new Map(); // towns that have photos for the hero
/** Remembers the chosen place for the next visit and shows the town's photos, if it has any. */
function locationChanged() {
  writeStore(locationKey, [districtSelect.value, townSelect.value]);
  showTownHero(heroSlugs.get(townSelect.value));
}
/** Goes back to the place chosen last time. Nothing is drawn here: the first render follows. */
function restoreLocation() {
  const [district = '', town = ''] = readStore(locationKey), known = districtOf[town];
  if (!known && !Object.values(districtOf).includes(district)) return;
  districtSelect.value = known || district;
  populateTownOptions(districtSelect.value, town);
  navbarLocation = known ? town : district;
}
function populateTownOptions(district, town = '') {
  const towns = Object.keys(districtOf).filter(name => districtOf[name] === district);
  townSelect.innerHTML = `<option value="" data-i18n="selectTown">${esc(t('selectTown'))}</option>`
    + towns.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');
  townSelect.disabled = !district;
  townSelect.value = towns.includes(town) ? town : '';
}
function syncSearchLocationOptions() {
  const district = districtSelect.value, town = townSelect.value;
  districtSelect.innerHTML = `<option value="" data-i18n="selectDistrict">${esc(t('selectDistrict'))}</option>`
    + [...new Set(Object.values(districtOf))].map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');
  districtSelect.value = district;
  populateTownOptions(district, town);
}
syncSearchLocationOptions();
function syncTownWelcome(place = navbarLocation) {
  const strip = $('#townWelcomeStrip');
  if (!strip) return;
  const activePlace = (place || '').trim();
  strip.hidden = !activePlace;
  if (!activePlace) return;
  const nameEl = $('#townWelcomeName');
  const subEl = $('#townWelcomeSub');
  if (nameEl) nameEl.textContent = activePlace;
  const dist = districtOf[activePlace];
  if (subEl) {
    subEl.textContent = currentLang === 'si'
      ? `${dist ? `${dist} දිස්ත්‍රික්කය · ` : ''}${activePlace} අවට ව්‍යාපාර සහ සේවා සොයාගන්න.`
      : `${dist ? `${dist} District · ` : ''}Discover local spots and businesses in ${activePlace}.`;
  }
}
function syncNavbarLocation(value = navbarLocation) {
  navbarLocation = value;
  const label = $('#headerTown');
  if (label) label.textContent = value || t('selectLocation');
  syncTownWelcome(value);
}
function setTown(town, announce = true) {
  if (town && !districtOf[town]) return;
  if (town) districtSelect.value = districtOf[town];
  populateTownOptions(districtSelect.value, town);
  syncNavbarLocation(town);
  locationChanged();
  showAll = false;
  renderBusinesses();
  renderShowcaseTopScores();
  if (announce && town) toast(t('showingTown').replace('{town}', town));
}
townSelect.onchange = () => setTown(townSelect.value);
districtSelect.onchange = () => setTown('', false);
function openLocationPicker() {
  const districts = [...new Set(Object.values(districtOf))];
  const towns = Object.keys(districtOf);
  const currentDistrict = districtSelect.value || '';
  const currentTown = townSelect.value || navbarLocation || '';
  const isSi = currentLang === 'si';
  openModal(
    isSi ? 'ඔබේ ප්‍රදේශය තෝරන්න' : 'Select your location',
    isSi ? 'ඔබ අවට ජනප්‍රිය ස්ථාන බැලීමට නගරයක් තෝරන්න.' : 'Choose a district and town, or tap a popular town below.',
    `<div class="loc-modal-body">
      <div class="loc-quick-grid">
        ${Object.keys(townCenters).map(name => `<button type="button" class="loc-town-chip ${currentTown === name ? 'active' : ''}" data-pick-town="${esc(name)}">${icon('pin')}<span>${esc(name)}</span></button>`).join('')}
        <button type="button" class="loc-town-chip ${!currentTown ? 'active' : ''}" data-pick-town=""><span>${isSi ? 'සියලුම නගර' : 'All Sri Lanka'}</span></button>
      </div>
      <div class="loc-modal-selects">
        <div class="auth-field">
          <label for="modalDistrict">${esc(t('districtLabel'))}</label>
          <select id="modalDistrict">
            <option value="">${esc(t('selectDistrict'))}</option>
            ${districts.map(d => `<option value="${esc(d)}" ${currentDistrict === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}
          </select>
        </div>
        <div class="auth-field">
          <label for="modalTown">${esc(t('townLabel'))}</label>
          <select id="modalTown" ${!currentDistrict ? 'disabled' : ''}></select>
        </div>
      </div>
      <button type="button" class="btn btn-purple" id="applyModalLocation" style="width:100%">${isSi ? 'ස්ථානය තහවුරු කරන්න' : 'Apply location'}</button>
    </div>`,
    null,
    isSi ? 'වසන්න' : 'Close'
  );
  const mDist = $('#modalDistrict'), mTown = $('#modalTown');
  const syncModalTowns = (dist, selectedTown = '') => {
    const list = towns.filter(n => districtOf[n] === dist);
    mTown.innerHTML = `<option value="">${esc(t('selectTown'))}</option>`
      + list.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    mTown.disabled = !dist;
    mTown.value = list.includes(selectedTown) ? selectedTown : '';
  };
  syncModalTowns(currentDistrict, currentTown);
  mDist.onchange = () => syncModalTowns(mDist.value, '');
  $$('[data-pick-town]', $('#modalExtra')).forEach(btn => btn.onclick = () => {
    const picked = btn.dataset.pickTown;
    if (picked) {
      setTown(picked, true);
    } else {
      districtSelect.value = '';
      setTown('', false);
      toast(isSi ? 'ශ්‍රී ලංකාව පුරා ස්ථාන පෙන්වයි' : 'Showing places across Sri Lanka');
    }
    closeModal();
  });
  $('#applyModalLocation').onclick = () => {
    if (mTown.value) {
      setTown(mTown.value, true);
    } else if (mDist.value) {
      districtSelect.value = mDist.value;
      populateTownOptions(mDist.value, '');
      syncNavbarLocation(mDist.value);
      locationChanged();
      showAll = false;
      renderBusinesses();
      toast(t('showingTown').replace('{town}', mDist.value));
    } else {
      districtSelect.value = '';
      setTown('', false);
      toast(isSi ? 'ශ්‍රී ලංකාව පුරා ස්ථාන පෙන්වයි' : 'Showing places across Sri Lanka');
    }
    closeModal();
  };
}
$('#locationBtn').onclick = openLocationPicker;
$('#pickOnMap').onclick = () => toast(t('mapPickerSoon'));

/* ---------- Search ---------- */
const searchInput = $('#smartSearch'), suggestionBox = $('#searchSuggestions'), clearButton = $('#clearSearch');
const popularTerms = ['Barber shops', 'Restaurants', 'Haircut and beard trim', 'Pharmacies'];
const recentKey = 'kohomada-recent-searches';
const row = (term, iconName, note = '') => `<button class="suggestion-row" data-term="${esc(term)}">${icon(iconName)}<b>${esc(term)}</b><small>${esc(note)}</small></button>`;

function clearSearch() {
  activeQuery = '';
  searchInput.value = '';
  clearButton.hidden = true;
  suggestionBox.hidden = true;
  renderBusinesses();
}
function showSuggestions() {
  const q = searchInput.value.trim().toLowerCase(), recent = readStore(recentKey);
  let html;
  if (!q) {
    const title = townSelect.value ? t('popularNear').replace('{town}', townSelect.value) : t('popularSearches');
    html = `<h3>${esc(title)}</h3>${popularTerms.map(term => row(term, 'trend')).join('')}`;
    if (recent.length) html += `<h3>Recent searches <button id="clearRecent">Clear</button></h3>${recent.slice(0, 3).map(term => row(term, 'clock')).join('')}`;
  } else {
    const words = queryWords(q);
    const matches = businesses.filter(b => words.every(word => searchText(b).includes(word))).slice(0, 4);
    const kinds = [...new Set(businesses.map(b => b.category))].filter(category => category.toLowerCase().includes(q));
    html = kinds.map(category => row(category, 'list', 'Category')).join('') + matches.map(b => row(b.name, 'store', `${b.sample ? `${t('sample')} · ` : ''}${b.category}, ${townOf(b)}`)).join('')
      || '<p>No exact match yet. Try a category or service.</p>';
  }
  suggestionBox.innerHTML = html;
  suggestionBox.hidden = false;
  $$('[data-term]', suggestionBox).forEach(button => button.onclick = () => submitSearch(button.dataset.term));
  $('#clearRecent')?.addEventListener('click', event => { event.stopPropagation(); localStorage.removeItem(recentKey); showSuggestions(); });
}
function submitSearch(value = searchInput.value) {
  activeQuery = value.trim();
  searchInput.value = activeQuery;
  clearButton.hidden = !activeQuery;
  suggestionBox.hidden = true;
  if (activeQuery) writeStore(recentKey, [activeQuery, ...readStore(recentKey).filter(term => term.toLowerCase() !== activeQuery.toLowerCase())].slice(0, 5));
  const town = searchedTown(activeQuery);
  if (districtOf[town]) setTown(town, false); else { showAll = false; renderBusinesses(); }
  scrollTo('#businesses');
}
searchInput.addEventListener('focus', showSuggestions);
searchInput.addEventListener('input', () => { clearButton.hidden = !searchInput.value; showSuggestions(); });
searchInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') { event.preventDefault(); submitSearch(); }
  if (event.key === 'Escape') suggestionBox.hidden = true;
});
$('.smart-search-wrap').addEventListener('focusout', event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) suggestionBox.hidden = true; });
$('#searchSubmit').onclick = () => submitSearch();
clearButton.onclick = () => { clearSearch(); searchInput.focus(); };
document.addEventListener('click', event => { if (!event.target.closest('.smart-search') && !event.target.closest('.search-suggestions')) suggestionBox.hidden = true; });

/* ---------- Map events ---------- */
window.addEventListener('map-profile', event => openProfile(event.detail));
window.addEventListener('map-select', event => {
  selectedBusiness = event.detail;
  $$('[data-business]').forEach(card => card.classList.toggle('card-selected', card.dataset.business === selectedBusiness));
  if (directoryView === 'split') $(`[data-business="${CSS.escape(selectedBusiness)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
window.addEventListener('leaflet-ready', renderBusinesses);
window.addEventListener('leaflet-failed', () => $('#mapShell').classList.add('map-unavailable'));

/* ---------- Call & Quick Quote (Get Best Deal) ---------- */
function showPhoneModal(id) {
  const b = findBusiness(id);
  if (!b || b.sample) return;
  openModal(`Call ${b.name}`, fullAddress(b));
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<div class="profile-facts" style="grid-template-columns:1fr"><div><dt>Phone number</dt><dd>${esc(b.phone)}</dd></div></div>
    <div style="display:grid;gap:8px;margin-top:12px">
      <a class="btn btn-purple" href="tel:${esc(b.phone.replace(/\s+/g, ''))}">${icon('phone')} Call ${esc(b.phone)}</a>
      ${b.whatsapp ? `<a class="btn btn-whatsapp" target="_blank" rel="noopener" href="${whatsappUrl(b)}">${icon('whatsapp')} Chat on WhatsApp</a>` : ''}
    </div>`;
}

/** Enquiries and bookings are messages the visitor sends from their own WhatsApp; the site stores nothing. */
function openEnquiry(id) {
  const b = findBusiness(id);
  if (!b || b.sample) return;
  if (!b.whatsapp) { showPhoneModal(id); return; }
  openModal(`${t('getBestDeal')} · ${b.name}`, t('waFormSub'));
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<form id="enquiryForm" class="registration-form">
    <label>${esc(t('formYourName'))}<input name="customer" required maxlength="60" placeholder="e.g. Nimal Silva"></label>
    <label>${esc(t('formLookingFor'))}<input name="note" required maxlength="140"></label>
    <button class="btn btn-purple" type="submit">${icon('whatsapp')} ${esc(t('waContinue'))}</button></form>`;
  $('#enquiryForm').onsubmit = event => {
    event.preventDefault();
    const data = new FormData(event.target);
    continueOnWhatsApp(b, [
      t('waGreeting').replace('{name}', () => b.name),
      `${t('formLookingFor')} ${String(data.get('note')).trim()}`,
      `${t('formYourName')}: ${String(data.get('customer')).trim()}`
    ].join('\n'));
  };
}

/** A date as YYYY-MM-DD in the visitor's own time zone. */
function todayIso(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function openBookingModal(id) {
  const b = findBusiness(id);
  if (!b || b.sample) return;
  if (!b.whatsapp) { showPhoneModal(id); return; }
  const cfg = getBookingConfig(b.category);
  if (!cfg) { openEnquiry(id); return; }
  const dateField = (name, label, offset) => `<label>${esc(label)}<input type="date" name="${name}" required min="${todayIso(offset)}" value="${todayIso(offset)}"></label>`;
  openModal(`${cfg.cta} · ${b.name}`, t('waFormSub'));
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<form id="bookingForm" class="registration-form">
    <label>${esc(t('formBookingFor'))}<input name="detail" required maxlength="100"></label>
    ${cfg.slots ? dateField('date', t('formDate'), 0) : `<div class="booking-row-2">${dateField('date', t('formCheckIn'), 0)}${dateField('checkout', t('formCheckOut'), 1)}</div>`}
    ${cfg.slots ? `<div>
      <small style="display:block;margin-bottom:6px;font-weight:600;color:var(--ink)">${esc(t('formTime'))}</small>
      <div class="slot-picker" role="group" aria-label="${esc(t('formTime'))}">
        ${cfg.slots.map((slot, i) => `<button type="button" class="${i === 0 ? 'active' : ''}" data-slot="${esc(slot)}">${esc(slot)}</button>`).join('')}
      </div>
    </div>` : ''}
    <label>${esc(t('formYourName'))}<input name="customer" required maxlength="60" placeholder="e.g. Nimal Silva"></label>
    <button class="btn btn-purple" type="submit">${icon('whatsapp')} ${esc(t('waContinue'))}</button>
  </form>`;

  const form = $('#bookingForm');
  let selectedSlot = cfg.slots?.[0];
  $$('[data-slot]', form).forEach(btn => btn.onclick = () => {
    selectedSlot = btn.dataset.slot;
    $$('[data-slot]', form).forEach(el => el.classList.toggle('active', el.dataset.slot === selectedSlot));
  });
  // Check-out must be after check-in.
  if (form.elements.checkout) form.elements.date.onchange = () => {
    const next = new Date(`${form.elements.date.value}T12:00:00`);
    if (Number.isNaN(next.getTime())) return;
    next.setDate(next.getDate() + 1);
    form.elements.checkout.min = next.toISOString().slice(0, 10);
    if (form.elements.checkout.value < form.elements.checkout.min) form.elements.checkout.value = form.elements.checkout.min;
  };
  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    continueOnWhatsApp(b, [
      t('waGreeting').replace('{name}', () => b.name),
      `${t('formBookingFor')} ${String(data.get('detail')).trim()}`,
      data.get('checkout')
        ? `${t('formCheckIn')}: ${data.get('date')}\n${t('formCheckOut')}: ${data.get('checkout')}`
        : `${t('formDate')}: ${data.get('date')}, ${selectedSlot}`,
      `${t('formYourName')}: ${String(data.get('customer')).trim()}`
    ].join('\n'));
  };
}

const bookingsStoreKey = 'kohomada-bookings';
const readBookings = () => readStore(bookingsStoreKey);
function syncBookingsBadge() {
  const badge = $('#bookingsCount');
  if (!badge) return;
  const count = readBookings().length;
  badge.textContent = String(count);
  badge.hidden = count === 0;
}
syncBookingsBadge();

$('#bookingsBtn')?.addEventListener('click', () => {
  const list = readBookings();
  if (!list.length) {
    openModal(t('bookingsTitle'), t('bookingsText'));
    return;
  }
  const html = `<div class="bookings-modal-list">${list.map(item => `
    <article class="booking-saved-card">
      <div class="booking-saved-top">
        <strong>${esc(item.doctorName)}</strong>
        <span class="channel-ref-pill">${esc(item.ref)} · Token #${esc(item.token)}</span>
      </div>
      <p>${esc(item.specialty)} · ${esc(item.clinic)}, ${esc(item.town)}</p>
      <p><b>${esc(item.date)}</b> at <b>${esc(item.slot)}</b> · Patient: ${esc(item.patientName)} (${esc(item.patientAge)} yrs)</p>
      <p class="booking-saved-fee">Channeling fee: LKR ${Number(item.fee).toLocaleString()}</p>
    </article>`).join('')}</div>`;
  openModal(`${t('bookingsTitle')} (${list.length})`, 'Your confirmed doctor channeling appointments saved on this device.', html, '', 'Close');
});

/* ---------- Business Profile Sub-Page ---------- */
const profileView = $('#profileView'), profileContainer = $('#profileContainer');
let activeProfileId = '', activeProfileTab = 'overview', reviewStarFilter = 'all';

/** Only samples have reviews, and those are fictional. Collecting real ones is not built yet. */
const getReviewsFor = b => (b.sampleReviews || []).map((r, i) => ({
  id: `${b.id}-review-${i}`,
  tags: i === 0 ? ['Friendly staff', 'Great quality'] : ['Fair pricing', 'Fast service'],
  helpful: i === 0 ? 4 : 2,
  ...r
}));

function openProfile(id, tab = 'overview') {
  const b = findBusiness(id);
  if (!b) { toast(t('listingGone')); return; }
  closeModal();
  activeProfileId = b.id;
  activeProfileTab = tab;
  renderProfilePage(b);
  showView('profile');
}

function renderProfilePage(b) {
  const isSaved = saved.has(b.id);
  const allReviews = getReviewsFor(b);
  const totalReviews = Number(b.reviews) || 0;
  const bookCfg = getBookingConfig(b.category);
  const tabHtml = renderProfileTabContent(b, allReviews);

  profileContainer.innerHTML = `
    <div class="profile-crumb">
      <div class="crumb-trail">
        <button type="button" id="crumbHome">${esc(t('home'))}</button><span>/</span>
        <button type="button" id="crumbCat">${esc(catLabel(b.category))}</button><span>/</span>
        <b>${esc(b.name)}</b>
      </div>
      <button class="btn btn-white" id="profileBack">${icon('back')} ${esc(t('backToDir'))}</button>
    </div>

    <section class="profile-hero-card">
      <div class="profile-hero-copy">
        <div class="profile-badges">
          ${b.sample ? `<span class="profile-tag sample-badge">${esc(t('sampleListing'))}</span>` : `<span class="profile-tag tag-verified">${esc(t('newListing'))}</span>`}
          <span class="profile-tag tag-rank">${b.sample ? `#${Number(b.rank)} · ` : ''}${esc(catLabel(b.category))}</span>
          ${b.years ? `<span class="profile-tag">${Number(b.years)} yrs</span>` : ''}
        </div>
        <h1>${esc(b.name)}</h1>
        ${b.sample ? `<div class="profile-submeta">
          <span class="profile-rating-pill">${icon('star')} ${esc(b.rating)}</span>
          <span>${totalReviews} ${esc(t('tabReviews'))}</span>
          <span>·</span>
          <span class="biz-open">${esc(b.open)}</span>
          <span>·</span>
          <span><b>${Number(b.score)}</b> ${esc(t('kohomadaScore'))}</span>
        </div>` : b.hours ? `<div class="profile-submeta">${openLabel(b)}<span>·</span><span>${esc(formatHours(b.hours, hoursText()))}</span></div>` : ''}
        <p class="profile-address">${icon('pin')} ${esc(fullAddress(b))}</p>
        <div class="profile-action-bar">
          ${bookCfg && (b.sample || b.whatsapp) ? `<button class="btn btn-purple" id="profBook"${sampleLock(b)}>${icon('calendar')} ${esc(bookCfg.cta)}</button>` : ''}
          <button class="btn ${bookCfg && (b.sample || b.whatsapp) ? 'btn-white' : 'btn-purple'}" id="profCall"${sampleLock(b)}>${icon('phone')} ${esc(b.phone || t('call'))}</button>
          ${b.whatsapp
            ? `<a class="btn btn-whatsapp" target="_blank" rel="noopener" href="${whatsappUrl(b)}">${icon('whatsapp')} ${esc(t('whatsapp'))}</a>`
            : b.sample ? `<button class="btn btn-whatsapp"${sampleLock(b)}>${icon('whatsapp')} ${esc(t('whatsapp'))}</button>` : ''}
          ${b.sample || b.whatsapp ? `<button class="btn btn-white" id="profEnquire"${sampleLock(b)}>${icon('quote')} ${esc(t('getBestDeal'))}</button>` : ''}
          <a class="btn btn-white" target="_blank" rel="noopener" href="${directionsUrl(b)}">${icon('route')} ${esc(t('directions'))}</a>
          <button class="btn btn-white" id="profSave" aria-pressed="${isSaved}">${icon('heart')} ${isSaved ? esc(t('saved')) : esc(t('save'))}</button>
          <button class="btn btn-white" id="profShare">${icon('share')} ${esc(t('share'))}</button>
        </div>
      </div>
      <div class="profile-hero-media">${photo(b, 960)}</div>
    </section>

    <nav class="profile-tabs" role="tablist" aria-label="Business sections">
      ${(b.sample ? [
        ['overview', t('tabOverview')],
        ['catalogue', `${t('tabServices')} (${(b.catalogue || []).length})`],
        ['photos', `${t('tabPhotos')} (${(b.gallery || [b.img]).length})`],
        ['reviews', `${t('tabReviews')} (${totalReviews})`],
        ['offers', b.offer ? `${t('tabOffers')} (1)` : t('tabOffers')]
      ] : [
        ['overview', t('tabOverview')],
        ...(b.photos?.length ? [['photos', `${t('tabPhotos')} (${b.photos.length})`]] : []),
        ['offers', b.promotions?.length ? `${t('dashPromos')} (${b.promotions.length})` : t('dashPromos')],
      ]).map(([id, label]) => `<button role="tab" aria-selected="${activeProfileTab === id}" class="${activeProfileTab === id ? 'tab-active' : ''}" data-ptab="${id}">${label}</button>`).join('')}
    </nav>

    <div class="profile-body">
      <div class="profile-main">${tabHtml}</div>
      <aside class="profile-side">
        <div class="quick-quote-box">
          <h3>${esc(b.sample ? t('sampleListing') : bookCfg ? bookCfg.cta : t('getBestDeal'))}</h3>
          <p>${esc(b.sample ? t('sampleNoContact') : b.whatsapp ? t('waFormSub') : t('noWhatsapp'))}</p>
          ${b.sample || b.whatsapp
            ? `<button class="btn btn-purple" id="sideContact"${sampleLock(b)}>${icon(bookCfg ? 'calendar' : 'quote')} ${esc(bookCfg ? bookCfg.cta : t('getBestDeal'))}</button>`
            : `<button class="btn btn-purple" id="sideCall">${icon('phone')} ${esc(t('callToAsk'))}</button>`}
        </div>
        <div class="profile-panel">
          <h2>Location &amp; map</h2>
          <p>${esc(fullAddress(b))}</p>
          ${b.coords ? '<div id="profileMap" class="mini-map"></div>' : ''}
          <a class="btn btn-soft" style="width:100%" target="_blank" rel="noopener" href="${directionsUrl(b)}">${icon('route')} Open in Google Maps</a>
        </div>
      </aside>
    </div>`;

  $('#profileBack').onclick = showCustomer;
  $('#crumbHome').onclick = showCustomer;
  $('#crumbCat').onclick = () => { showCustomer(); setCategory(browseCategory(b.category)); scrollTo('#businesses'); };
  $('#profCall').onclick = () => showPhoneModal(b.id);
  $('#sideCall')?.addEventListener('click', () => showPhoneModal(b.id));
  $('#profEnquire')?.addEventListener('click', () => openEnquiry(b.id));
  $('#profBook')?.addEventListener('click', () => openBookingModal(b.id));
  $('#sideContact')?.addEventListener('click', () => bookCfg ? openBookingModal(b.id) : openEnquiry(b.id));
  $('#profSave').onclick = () => {
    if (!saved.delete(b.id)) saved.add(b.id);
    writeStore('kohomada-saved', [...saved]);
    syncSavedBadge();
    renderBusinesses();
    renderProfilePage(b);
    toast(saved.has(b.id) ? 'Saved to your local favourites' : 'Removed from your favourites');
  };
  $('#profShare').onclick = () => {
    const details = [`${b.name} (${b.category})`, fullAddress(b), b.phone].filter(Boolean).join(' · ');
    navigator.clipboard?.writeText(details)
      .then(() => toast('Business details copied to share'))
      .catch(() => toast('Could not copy the details'));
  };
  $$('[data-ptab]', profileContainer).forEach(btn => btn.onclick = () => {
    activeProfileTab = btn.dataset.ptab;
    renderProfilePage(b);
  });
  // Review filter pills & helpful voting
  $$('[data-rev-filter]', profileContainer).forEach(btn => btn.onclick = () => {
    reviewStarFilter = btn.dataset.revFilter;
    renderProfilePage(b);
  });
  $$('[data-helpful]', profileContainer).forEach(btn => btn.onclick = () => {
    const id = btn.dataset.helpful;
    const voted = new Set(readStore(helpfulStoreKey));
    if (!voted.delete(id)) voted.add(id);
    writeStore(helpfulStoreKey, [...voted]);
    renderProfilePage(b);
  });

  if (b.coords) import('./map.js').then(module => module.renderProfileMap(b)).catch(() => $('#profileMap')?.remove());
}

function renderProfileTabContent(b, allReviews) {
  if (activeProfileTab === 'catalogue') {
    const items = b.catalogue || [];
    const bookable = Boolean(getBookingConfig(b.category));
    return `<section class="profile-panel">
      <h2>Services &amp; price guide</h2>
      <p>${esc(t('sampleNoContact'))}</p>
      <div class="catalogue-list">${items.map(item => `<div class="catalogue-row">
        <div><b>${esc(item.name)}</b><small>${esc(item.note)}</small></div>
        <div class="catalogue-price"><strong>${esc(item.price)}</strong><button class="btn btn-soft" disabled>${bookable ? 'Book' : 'Enquire'}</button></div>
      </div>`).join('')}</div>
    </section>`;
  }
  if (activeProfileTab === 'photos') {
    if (!b.sample && b.photos?.length) {
      return `<section class="profile-panel">
        <h2>Photos</h2>
        <p>Photos shared by ${esc(b.name)}.</p>
        <div class="photo-gallery">${b.photos.map((src, i) => `<img loading="lazy" src="${esc(src)}" alt="${esc(b.name)} photo ${i + 1}">`).join('')}</div>
      </section>`;
    }
    const imgs = b.gallery || [b.img];
    return `<section class="profile-panel">
      <h2>Photos</h2>
      <p>Sample interior and service imagery for ${esc(b.name)}.</p>
      <div class="photo-gallery">${imgs.map(id => `<img loading="lazy" src="https://images.unsplash.com/${esc(id)}?auto=format&fit=crop&w=640&q=78" alt="${esc(b.name)} photo">`).join('')}</div>
    </section>`;
  }
  if (activeProfileTab === 'reviews') {
    const voted = new Set(readStore(helpfulStoreKey));
    const counts = [5, 4, 3, 2, 1].map(star => allReviews.filter(r => Number(r.rating) === star).length);
    const maxTotal = Math.max(allReviews.length, 1);
    const filtered = allReviews.filter(r => {
      if (reviewStarFilter === '5') return Number(r.rating) === 5;
      if (reviewStarFilter === '4') return Number(r.rating) === 4;
      if (reviewStarFilter === 'low') return Number(r.rating) <= 3;
      return true;
    });
    const avgNum = parseFloat(b.rating) || 0;
    const filledStars = Math.round(avgNum);

    return `<section class="profile-panel">
      <h2>Customer reviews &amp; feedback</h2>
      <div class="review-summary-grid">
        <div class="review-summary-score">
          <strong>${esc(b.rating)}</strong>
          <div class="review-stars">${'★'.repeat(filledStars)}${'☆'.repeat(5 - filledStars)}</div>
          <small>${esc(t('sample'))}</small>
        </div>
        <div class="review-breakdown">
          ${[5, 4, 3, 2, 1].map((star, idx) => {
            const pct = Math.round((counts[idx] / maxTotal) * 100);
            return `<div><span>${star} star</span><div class="bar"><i style="width:${pct}%"></i></div><span>${pct}%</span></div>`;
          }).join('')}
        </div>
      </div>

      <div class="review-filters">
        <div class="review-filter-pills" role="group" aria-label="Filter reviews by rating">
          ${[['all', `All (${allReviews.length})`], ['5', '5 ★'], ['4', '4 ★'], ['low', '3 ★ & below']].map(([k, label]) =>
            `<button type="button" class="${reviewStarFilter === k ? 'active' : ''}" data-rev-filter="${k}">${label}</button>`
          ).join('')}
        </div>
      </div>

      <div class="review-list">${filtered.length ? filtered.map(r => {
        const isVoted = voted.has(r.id);
        const helpfulCount = Number(r.helpful || 0) + (isVoted ? 1 : 0);
        return `<article class="review-item">
          <div class="review-item-head"><b>${esc(r.author)}</b><small>${esc(r.date)}</small></div>
          <div class="review-stars" aria-label="${r.rating} out of 5 stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
          <p style="margin-top:6px">${esc(r.text)}</p>
          ${r.tags?.length ? `<div class="review-tags">${r.tags.map(t => `<span class="review-tag">${esc(t)}</span>`).join('')}</div>` : ''}
          <div class="review-foot">
            <button type="button" class="helpful-btn ${isVoted ? 'voted' : ''}" data-helpful="${esc(r.id)}">👍 Helpful (${helpfulCount})</button>
          </div>
        </article>`;
      }).join('') : `<p style="padding:12px 0">No reviews match this filter yet.</p>`}</div>

      <p class="review-form">${esc(t('reviewsClosed'))}</p>
    </section>`;
  }
  if (activeProfileTab === 'offers') {
    if (!b.sample) {
      const promos = b.promotions || [];
      return `<section class="profile-panel">
        <h2>${esc(t('dashPromos'))}</h2>
        ${promos.length
          ? `<div class="public-promo-grid">${promos.map(p => `<article class="public-promo-card">
              ${p.bannerUrl ? `<img class="public-promo-banner" loading="lazy" src="${esc(p.bannerUrl)}" alt="${esc(p.title)}">` : ''}
              <div class="public-promo-copy">
                ${p.badge ? `<span class="dash-promo-badge">${esc(p.badge)}</span>` : ''}
                <h3>${esc(p.title)}</h3>
                ${p.note ? `<p>${esc(p.note)}</p>` : ''}
                ${b.whatsapp ? `<a class="btn btn-whatsapp" target="_blank" rel="noopener" href="${whatsappUrl(b, `Hi ${b.name}, I saw your promotion "${p.title}" on Kohomada.lk.`)}">${icon('whatsapp')} Claim via WhatsApp</a>` : ''}
              </div>
            </article>`).join('')}</div>`
          : `<p>No active promotions listed right now.</p>`}
      </section>`;
    }
    return `<section class="profile-panel">
      <h2>Offers &amp; local deals</h2>
      ${b.offer
        ? `<div class="offer-card"><div><b>${esc(b.offer)}</b><small>${esc(t('sampleNoContact'))}</small></div><button class="btn btn-purple" disabled>Claim offer</button></div>`
        : `<p>No active promotional deals listed right now.</p>`}
    </section>`;
  }
  if (!b.sample) {
    const facts = [
      ['rfCategory', esc(catLabel(b.category))], ['townLabel', esc(townOf(b))], ['rfPhone', esc(b.phone)],
      ['rfHours', b.hours && esc(formatHours(b.hours, hoursText()))], ['rfYear', b.established && Number(b.established)],
      ['rfWebsite', b.website && `<a href="${esc(b.website)}" target="_blank" rel="noopener nofollow ugc">${esc(b.website.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''))}</a>`],
    ].filter(([, value]) => value);
    const socialEntries = b.socialLinks ? [
      ['Facebook', b.socialLinks.facebook],
      ['Instagram', b.socialLinks.instagram],
      ['TikTok', b.socialLinks.tiktok],
      ['YouTube', b.socialLinks.youtube],
      ['Book Online', b.socialLinks.bookingUrl],
    ].filter(([, url]) => url && /^https?:/i.test(url)) : [];
    return `<section class="profile-panel">
    <h2>${esc(b.name)}</h2>
    ${b.description ? `<p class="profile-description">${esc(b.description)}</p>` : ''}
    <dl class="profile-facts">${facts.map(([key, value]) => `<div><dt>${esc(t(key))}</dt><dd style="font-size:15px">${value}</dd></div>`).join('')}</dl>
    ${socialEntries.length ? `<h3 style="font-size:15px;margin-top:18px">Social Media &amp; Links</h3>
    <div class="social-link-pills">${socialEntries.map(([label, url]) => `<a class="btn btn-soft" href="${esc(url)}" target="_blank" rel="noopener nofollow ugc">${esc(label)}</a>`).join('')}</div>` : ''}
    ${b.payments?.length ? `<h3 style="font-size:15px;margin-top:18px">${esc(t('rfPayments'))}</h3>
    <div class="payment-pills">${b.payments.map(name => `<span>${esc(t(`pay:${name}`))}</span>`).join('')}</div>` : ''}
    <p style="margin-top:16px">${esc(t('ownerSubmitted'))}</p>
  </section>`;
  }
  return `<section class="profile-panel">
    <h2>About ${esc(b.name)}</h2>
    <p>${esc(b.about || `${b.category} serving ${b.place.split(' · ')[0]}.`)}</p>
    <dl class="profile-facts">
      <div><dt>Hours</dt><dd style="font-size:15px">${esc(b.open)}</dd></div>
      <div><dt>Experience</dt><dd>${Number(b.years || 3)} <small>years</small></dd></div>
      <div><dt>Kohomada score</dt><dd>${Number(b.score)} <small>/ 100</small></dd></div>
    </dl>
    <h3 style="font-size:15px;margin-top:18px">Modes of payment</h3>
    <div class="payment-pills">${(b.payments || ['Cash', 'Card', 'LankaQR']).map(p => `<span>${esc(p)}</span>`).join('')}</div>
    ${b.offer ? `<div class="offer-card" style="margin-top:20px"><div><b>${esc(b.offer)}</b><small>${esc(t('sample'))}</small></div><button class="btn btn-purple" disabled>Claim offer</button></div>` : ''}
  </section>`;
}

/* ---------- Pages and navigation ---------- */
const customerHome = $('#home'), menuBtn = $('#menuBtn'), mainNav = $('#mainNav');
const views = { home: customerHome, profile: profileView, register: $('#registerView'), login: $('#loginView'), dashboard: $('#dashboardView') };

/* ---------- Health Sector · Doctor Channeling ---------- */
let activeSpecialty = '', healthQuery = '';
const healthPillsEl = $('#healthSpecialtyPills'), doctorsGridEl = $('#doctorsGrid'), healthSearchInput = $('#healthSearchInput'), healthCountEl = $('#healthResultCount');

function doctorMatchesSearch(doc, q) {
  if (!q) return true;
  const haystack = `${doc.name} ${doc.qualifications} ${doc.specialty} ${doc.treats} ${doc.clinic} ${doc.town} ${doc.sessions}`.toLowerCase();
  return q.split(/\s+/).filter(Boolean).every(word => haystack.includes(word));
}

function openChannelDoctorModal(doc) {
  openModal(`Channel ${doc.name}`, `${doc.specialty} · ${doc.clinic}, ${doc.town} · LKR ${doc.fee.toLocaleString()}`);
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<form id="channelDoctorForm" class="registration-form" novalidate>
    <div class="booking-row-2">
      <label>Appointment Date *<input type="date" name="date" required min="${todayIso(0)}" value="${todayIso(0)}"></label>
      <label>Patient Age *<input type="number" name="age" required min="0" max="120" placeholder="e.g. 32"></label>
    </div>
    <div>
      <small style="display:block;margin-bottom:6px;font-weight:600;color:var(--ink)">Preferred Session Time Slot *</small>
      <div class="slot-picker" role="group" aria-label="Preferred Session Time Slot">
        ${doc.slots.map((slot, i) => `<button type="button" class="${i === 0 ? 'active' : ''}" data-doc-slot="${esc(slot)}">${esc(slot)}</button>`).join('')}
      </div>
    </div>
    <label>Patient Full Name *<input type="text" name="patientName" required maxlength="80" placeholder="e.g. Nimal Perera"></label>
    <label>Phone / WhatsApp *<input type="tel" name="phone" required maxlength="20" placeholder="e.g. 077 456 7890"></label>
    <label>Symptoms / Notes (Optional)<textarea name="symptoms" rows="2" maxlength="240" placeholder="e.g. Mild fever for 2 days, headache"></textarea></label>
    <p class="form-inline-error" id="channelFormError" hidden></p>
    <button class="btn btn-purple" type="submit">${icon('calendar')} Confirm Channeling (LKR ${doc.fee.toLocaleString()})</button>
  </form>`;

  const form = $('#channelDoctorForm');
  const errEl = $('#channelFormError');
  let selectedSlot = doc.slots[0];
  $$('[data-doc-slot]', form).forEach(btn => btn.onclick = () => {
    selectedSlot = btn.dataset.docSlot;
    $$('[data-doc-slot]', form).forEach(el => el.classList.toggle('active', el.dataset.docSlot === selectedSlot));
  });

  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    const date = String(data.get('date') || '').trim();
    const patientName = String(data.get('patientName') || '').trim();
    const age = String(data.get('age') || '').trim();
    const phone = String(data.get('phone') || '').trim();
    const symptoms = String(data.get('symptoms') || '').trim();
    const digits = phone.replace(/\D/g, '');
    if (!date || !selectedSlot || patientName.length < 2 || !age || Number(age) < 0 || Number(age) > 120 || digits.length < 9) {
      errEl.textContent = 'Please fill in all required fields with a valid phone number and age.';
      errEl.hidden = false;
      return;
    }
    const ref = `CH-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.floor(10 + Math.random() * 89)}`;
    const token = String(Math.floor(4 + Math.random() * 21)).padStart(2, '0');
    const booking = {
      ref,
      token,
      doctorId: doc.id,
      doctorName: doc.name,
      specialty: doc.specialty,
      clinic: doc.clinic,
      town: doc.town,
      date,
      slot: selectedSlot,
      patientName,
      patientAge: age,
      phone,
      symptoms,
      fee: doc.fee,
      createdAt: new Date().toISOString(),
    };
    writeStore(bookingsStoreKey, [booking, ...readBookings()]);
    syncBookingsBadge();

    openModal(
      'Channeling Confirmed',
      `Your appointment with ${doc.name} has been reserved and saved to your Bookings.`,
      `<div class="channel-confirm-card">
        <div class="channel-confirm-badges">
          <span class="channel-ref-pill">Ref: ${esc(ref)}</span>
          <span class="channel-token-pill">Token #${esc(token)}</span>
        </div>
        <dl class="detail-list">
          <div><dt>Doctor</dt><dd>${esc(doc.name)} (${esc(doc.specialty)})</dd></div>
          <div><dt>Clinic</dt><dd>${esc(doc.clinic)}, ${esc(doc.town)}</dd></div>
          <div><dt>Date &amp; Time</dt><dd>${esc(date)} · ${esc(selectedSlot)}</dd></div>
          <div><dt>Patient</dt><dd>${esc(patientName)} (${esc(age)} yrs)</dd></div>
          <div><dt>Phone / WhatsApp</dt><dd>${esc(phone)}</dd></div>
          ${symptoms ? `<div><dt>Symptoms</dt><dd>${esc(symptoms)}</dd></div>` : ''}
          <div><dt>Channeling Fee</dt><dd><strong>LKR ${doc.fee.toLocaleString()}</strong></dd></div>
        </dl>
      </div>`,
      '',
      'Done'
    );
    toast(`Channeling confirmed · ${ref} (Token #${token})`);
  };
}

function renderHealthSection() {
  if (!healthPillsEl || !doctorsGridEl) return;
  const q = healthQuery.trim().toLowerCase();
  const searchedDocs = sampleDoctors.filter(doc => doctorMatchesSearch(doc, q));
  const counts = Object.fromEntries(DOCTOR_SPECIALTIES.map(spec => [spec, searchedDocs.filter(doc => doc.specialty === spec).length]));

  healthPillsEl.innerHTML = [
    ['', 'All Specialties', searchedDocs.length],
    ...DOCTOR_SPECIALTIES.map(spec => [spec, spec, counts[spec] || 0]),
  ].map(([value, label, count]) => `
    <button type="button" class="filter-pill-btn${activeSpecialty === value ? ' active' : ''}" aria-pressed="${activeSpecialty === value}" data-specialty="${esc(value)}">
      <span>${esc(label)}</span><b>${count}</b>
    </button>`).join('');

  $$('[data-specialty]', healthPillsEl).forEach(btn => btn.onclick = () => {
    activeSpecialty = btn.dataset.specialty;
    renderHealthSection();
  });

  const visible = activeSpecialty ? searchedDocs.filter(doc => doc.specialty === activeSpecialty) : searchedDocs;
  if (healthCountEl) healthCountEl.textContent = `${visible.length} ${visible.length === 1 ? 'doctor' : 'doctors'} available`;

  if (!visible.length) {
    doctorsGridEl.innerHTML = `<div class="no-results module-empty">${art('doctor')}<h3>No doctors match your search</h3><p>Try searching a common symptom like fever, skin, heart, or tooth, or switch back to all specialties.</p><button type="button" class="btn btn-purple" id="resetHealthFilters">Show all doctors</button></div>`;
    $('#resetHealthFilters')?.addEventListener('click', () => {
      activeSpecialty = '';
      healthQuery = '';
      if (healthSearchInput) healthSearchInput.value = '';
      renderHealthSection();
    });
    return;
  }

  doctorsGridEl.innerHTML = visible.map(doc => `
    <article class="doctor-card">
      <div class="doctor-card-top">
        <span class="specialty-pill">${esc(doc.specialty)}</span>
        <span class="doctor-rating">${icon('star')}<b>${esc(doc.rating)}</b> <small>(${Number(doc.reviews)})</small></span>
      </div>
      <h3>${esc(doc.name)}</h3>
      <p class="doctor-qual">${esc(doc.qualifications)}</p>
      <div class="doctor-treats">
        <small>Treats</small>
        <p>${esc(doc.treats)}</p>
      </div>
      <div class="doctor-meta-list">
        <p>${icon('pin')} <span><b>${esc(doc.clinic)}</b> · ${esc(doc.town)}</span></p>
        <p>${icon('clock')} <span>${esc(doc.sessions)}</span></p>
      </div>
      <div class="doctor-card-foot">
        <div class="doctor-fee"><small>Channeling fee</small><strong>LKR ${doc.fee.toLocaleString()}</strong></div>
        <button type="button" class="btn btn-purple" data-channel-doc="${esc(doc.id)}">${icon('calendar')} Channel Doctor</button>
      </div>
    </article>`).join('');

  $$('[data-channel-doc]', doctorsGridEl).forEach(btn => btn.onclick = () => {
    const doc = sampleDoctors.find(item => item.id === btn.dataset.channelDoc);
    if (doc) openChannelDoctorModal(doc);
  });
}

healthSearchInput?.addEventListener('input', event => {
  healthQuery = event.target.value;
  renderHealthSection();
});
renderHealthSection();

/* ---------- We're Hiring · Local Job Vacancies ---------- */
const postedJobsKey = 'kohomada-posted-jobs';
const appliedJobsKey = 'kohomada-job-applications';
let activeJobCategory = '', hiringQuery = '';
const hiringPillsEl = $('#hiringCategoryPills'), jobsGridEl = $('#jobsGrid'), hiringSearchInput = $('#hiringSearchInput'), hiringCountEl = $('#hiringResultCount');

const getAllJobs = () => [...readStore(postedJobsKey), ...sampleJobs];
const getAppliedIds = () => new Set(readStore(appliedJobsKey).map(item => item.jobId));

function jobMatchesSearch(job, q) {
  if (!q) return true;
  const haystack = `${job.title} ${job.company} ${job.town} ${job.category} ${job.type} ${job.description}`.toLowerCase();
  return q.split(/\s+/).filter(Boolean).every(word => haystack.includes(word));
}

function openApplyJobModal(job) {
  openModal(`Apply · ${job.title}`, `${job.company} · ${job.town} · ${job.salary}`);
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<form id="jobApplyForm" class="registration-form" novalidate>
    <label>Full Name *<input type="text" name="fullName" required maxlength="80" placeholder="e.g. Kasun Perera"></label>
    <div class="booking-row-2">
      <label>Phone / WhatsApp *<input type="tel" name="phone" required maxlength="20" placeholder="e.g. 077 123 4567"></label>
      <label>Email (Optional)<input type="email" name="email" maxlength="120" placeholder="you@email.com"></label>
    </div>
    <label>Experience / Cover Note *<textarea name="note" rows="3" required maxlength="400" placeholder="Briefly describe your relevant experience and availability..."></textarea></label>
    <label>Upload CV (Optional · PDF / DOC)<input type="file" name="cv" accept=".pdf,.doc,.docx"></label>
    <p class="form-inline-error" id="applyFormError" hidden></p>
    <button class="btn btn-purple" type="submit">${icon('check')} Submit Application</button>
  </form>`;

  const form = $('#jobApplyForm');
  const errEl = $('#applyFormError');
  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    const fullName = String(data.get('fullName') || '').trim();
    const phone = String(data.get('phone') || '').trim();
    const email = String(data.get('email') || '').trim();
    const note = String(data.get('note') || '').trim();
    const cvFile = form.elements.cv?.files?.[0];
    const digits = phone.replace(/\D/g, '');
    if (fullName.length < 2 || digits.length < 9 || note.length < 5) {
      errEl.textContent = 'Please enter your full name, a valid phone/WhatsApp number, and a short experience note.';
      errEl.hidden = false;
      return;
    }
    const application = {
      jobId: job.id,
      jobTitle: job.title,
      company: job.company,
      fullName,
      phone,
      email,
      note,
      cvName: cvFile ? cvFile.name : '',
      appliedAt: new Date().toISOString(),
    };
    const existing = readStore(appliedJobsKey).filter(item => item.jobId !== job.id);
    writeStore(appliedJobsKey, [application, ...existing]);
    closeModal();
    renderHiringSection();
    toast(`Application submitted for ${job.title}`);
  };
}

function openPostJobModal() {
  openModal('Post a Job · Free Listing', 'Publish a local job vacancy for free on Kohomada.lk. Your listing appears immediately.');
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<form id="postJobForm" class="registration-form" novalidate>
    <label>Job Title *<input type="text" name="title" required maxlength="80" placeholder="e.g. Junior Hair Stylist"></label>
    <label>Business Name *<input type="text" name="company" required maxlength="80" placeholder="e.g. Salon Zage"></label>
    <div class="booking-row-2">
      <label>Category *<select name="category" required>
        ${JOB_CATEGORIES.map(cat => `<option value="${esc(cat)}">${esc(cat)}</option>`).join('')}
      </select></label>
      <label>Job Type *<select name="type" required>
        <option value="Full-Time">Full-Time</option>
        <option value="Part-Time">Part-Time</option>
        <option value="Internship">Internship</option>
      </select></label>
    </div>
    <div class="booking-row-2">
      <label>Town / District *<input type="text" name="town" required maxlength="60" placeholder="e.g. Weliweriya, Gampaha"></label>
      <label>Salary Range (LKR) *<input type="text" name="salary" required maxlength="60" placeholder="e.g. LKR 55,000 – 75,000 / mo"></label>
    </div>
    <label>Contact Phone / WhatsApp *<input type="tel" name="phone" required maxlength="20" placeholder="e.g. 074 357 3333"></label>
    <label>Short Description *<textarea name="description" rows="3" required maxlength="260" placeholder="Describe the role, shift hours, and key skills needed..."></textarea></label>
    <p class="form-inline-error" id="postJobError" hidden></p>
    <button class="btn btn-purple" type="submit">${icon('briefcase')} Publish Free Job Listing</button>
  </form>`;

  const form = $('#postJobForm');
  const errEl = $('#postJobError');
  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    const company = String(data.get('company') || '').trim();
    const category = String(data.get('category') || '').trim();
    const type = String(data.get('type') || '').trim();
    const town = String(data.get('town') || '').trim();
    const salary = String(data.get('salary') || '').trim();
    const phone = String(data.get('phone') || '').trim();
    const description = String(data.get('description') || '').trim();
    const digits = phone.replace(/\D/g, '');
    if (title.length < 3 || company.length < 2 || !JOB_CATEGORIES.includes(category) || town.length < 2 || salary.length < 3 || digits.length < 9 || description.length < 10) {
      errEl.textContent = 'Please complete all required fields with a valid phone number and description.';
      errEl.hidden = false;
      return;
    }
    const newJob = {
      id: `job-local-${Date.now().toString(36)}`,
      title,
      company,
      category,
      type,
      town,
      salary: /lkr|rs/i.test(salary) ? salary : `LKR ${salary}`,
      phone,
      description,
      posted: 'Just now',
    };
    writeStore(postedJobsKey, [newJob, ...readStore(postedJobsKey)]);
    activeJobCategory = '';
    hiringQuery = '';
    if (hiringSearchInput) hiringSearchInput.value = '';
    closeModal();
    renderHiringSection();
    toast(`Job published: ${title}`);
  };
}

function renderHiringSection() {
  if (!hiringPillsEl || !jobsGridEl) return;
  const allJobs = getAllJobs();
  const applied = getAppliedIds();
  const q = hiringQuery.trim().toLowerCase();
  const searchedJobs = allJobs.filter(job => jobMatchesSearch(job, q));
  const counts = Object.fromEntries(JOB_CATEGORIES.map(cat => [cat, searchedJobs.filter(job => job.category === cat).length]));

  hiringPillsEl.innerHTML = [
    ['', 'All Categories', searchedJobs.length],
    ...JOB_CATEGORIES.map(cat => [cat, cat, counts[cat] || 0]),
  ].map(([value, label, count]) => `
    <button type="button" class="filter-pill-btn${activeJobCategory === value ? ' active' : ''}" aria-pressed="${activeJobCategory === value}" data-job-cat="${esc(value)}">
      <span>${esc(label)}</span><b>${count}</b>
    </button>`).join('');

  $$('[data-job-cat]', hiringPillsEl).forEach(btn => btn.onclick = () => {
    activeJobCategory = btn.dataset.jobCat;
    renderHiringSection();
  });

  const visible = activeJobCategory ? searchedJobs.filter(job => job.category === activeJobCategory) : searchedJobs;
  if (hiringCountEl) hiringCountEl.textContent = `${visible.length} ${visible.length === 1 ? 'vacancy' : 'vacancies'} available`;

  if (!visible.length) {
    jobsGridEl.innerHTML = `<div class="no-results module-empty">${art('more')}<h3>No job vacancies match your filter</h3><p>Try another category or clear your search to see open local positions.</p><button type="button" class="btn btn-purple" id="resetJobFilters">Show all vacancies</button></div>`;
    $('#resetJobFilters')?.addEventListener('click', () => {
      activeJobCategory = '';
      hiringQuery = '';
      if (hiringSearchInput) hiringSearchInput.value = '';
      renderHiringSection();
    });
    return;
  }

  jobsGridEl.innerHTML = visible.map(job => {
    const isApplied = applied.has(job.id);
    return `<article class="job-card">
      <div class="job-card-head">
        <span class="job-cat-badge">${esc(job.category)}</span>
        <span class="job-type-badge job-type-${esc(job.type.toLowerCase().replace(/[^a-z]/g, ''))}">${esc(job.type)}</span>
      </div>
      <h3>${esc(job.title)}</h3>
      <p class="job-company">${icon('store')} ${esc(job.company)}</p>
      <p class="job-summary">${esc(job.description)}</p>
      <div class="job-meta-row">
        <span>${icon('pin')} ${esc(job.town)}</span>
        <span>${icon('clock')} ${esc(job.posted)}</span>
      </div>
      <div class="job-foot">
        <strong class="job-salary">${esc(job.salary)}</strong>
        ${isApplied
          ? `<span class="applied-badge">Applied &#10003;</span>`
          : `<button type="button" class="btn btn-purple" data-apply-job="${esc(job.id)}">Apply Now</button>`}
      </div>
    </article>`;
  }).join('');

  $$('[data-apply-job]', jobsGridEl).forEach(btn => btn.onclick = () => {
    const job = getAllJobs().find(item => item.id === btn.dataset.applyJob);
    if (job) openApplyJobModal(job);
  });
}

hiringSearchInput?.addEventListener('input', event => {
  hiringQuery = event.target.value;
  renderHiringSection();
});
$('#postJobBtn')?.addEventListener('click', openPostJobModal);
renderHiringSection();
let savedScroll = 0;
const siteHeader = $('.site-header');
function syncHeaderBackdrop() {
  const showBackdrop = window.scrollY > 8 || customerHome.hidden;
  siteHeader.classList.toggle('has-backdrop', showBackdrop);
}
window.addEventListener('scroll', syncHeaderBackdrop, { passive: true });
window.addEventListener('resize', syncHeaderBackdrop);
syncHeaderBackdrop();
function closeMenu() { mainNav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
/** Shows one page and hides the others. Going home returns to where the visitor was. */
function showView(name) {
  closeMenu();
  if (!customerHome.hidden) savedScroll = window.scrollY;
  Object.entries(views).forEach(([key, view]) => { view.hidden = key !== name; });
  document.body.classList.toggle('in-dashboard', name === 'dashboard');
  document.body.classList.toggle('in-form', name === 'register' || name === 'login');
  window.scrollTo({ top: name === 'home' ? savedScroll : 0, behavior: 'instant' });
  syncHeaderBackdrop();
}
function showCustomer() {
  if (customerHome.hidden) showView('home'); else closeMenu();
}
function syncListing(record) {
  const listing = toListing(record);
  const idx = businesses.findIndex(b => b.id === record.id);
  if (idx >= 0) businesses[idx] = listing; else businesses.unshift(listing);
  renderBusinesses();
  renderOffers();
}
const owner = initOwner({
  $, $$, esc, t, catLabel, hoursText, toast, openModal, showView,
  showHome: showCustomer,
  chosenTown: () => townSelect.value,
  syncListing,
  /** Syncs the owner's latest saved listing (including photos, social links & promotions) before opening it. */
  openListing(record) {
    syncListing(record);
    openProfile(record.id);
  },
});
$('#registerBtn').onclick = owner.openRegister;
$('#headerFreeList')?.addEventListener('click', owner.openRegister);
$('#customerViewBtn').onclick = showCustomer;
menuBtn.onclick = () => menuBtn.setAttribute('aria-expanded', String(mainNav.classList.toggle('open')));
$$('.main-nav a, .brand').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  closeMenu();
  showCustomer();
  const target = link.getAttribute('href');
  if (link.matches('.main-nav a')) {
    $$('.main-nav a').forEach(item => {
      const active = item === link;
      item.classList.toggle('active', active);
      if (active) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
  }
  if (target === '#home') window.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); else scrollTo(target);
}));

const now = new Date(), hour = now.getHours();
$('#dashGreeting').textContent = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
$('#dashDate').textContent = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
$('#year').textContent = now.getFullYear();

/* ---------- Homepage Community Reviews & Platform Feedback ---------- */
function renderCommunityReviews() {
  const grid = $('#communityGrid');
  if (!grid) return;
  const recent = samples.slice(0, 3).map(b => ({ ...getReviewsFor(b)[0], bizId: b.id, bizName: b.name }));
  grid.innerHTML = recent.map(r => `<article class="community-card">
    <div class="review-item-head"><b>${esc(r.author)}</b><small>${esc(t('sample'))}</small></div>
    <div class="review-stars" aria-label="${r.rating} out of 5 stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
    <p>“${esc(r.text)}”</p>
    ${r.tags?.length ? `<div class="review-tags" style="margin:0 0 12px">${r.tags.slice(0, 2).map(t => `<span class="review-tag">${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="community-biz"><button type="button" data-comm-open="${esc(r.bizId)}">${esc(r.bizName)}</button><small>View reviews →</small></div>
  </article>`).join('');
  $$('[data-comm-open]', grid).forEach(btn => btn.onclick = () => openProfile(btn.dataset.commOpen, 'reviews'));
  motionApi?.bindSpotlightCards?.($$('.community-card', grid));
}

$('#quickRateBiz')?.addEventListener('click', () => openModal(t('rateBizBtn'), t('reviewsClosed')));
['#openSiteFeedback', '#floatSupport'].forEach(selector => $(selector)?.addEventListener('click', () => openModal(t('siteFeedbackBtn'), t('feedbackClosed'))));
$('#floatWhatsapp')?.addEventListener('click', () => toast(t('supportClosed')));
/* ---------- Top Kohomada Score showcase slider ---------- */
let showcaseSlideIndex = 0;
function getTopScoreBusinesses() {
  const town = townSelect?.value || '';
  const sorted = [...samples].sort((a, b) => (b.score - a.score) || (Number(b.rating) - Number(a.rating)));
  if (town) {
    const inTown = sorted.filter(b => b.place.toLowerCase().startsWith(town.toLowerCase()));
    if (inTown.length >= 2) return inTown.slice(0, 6);
  }
  return sorted.slice(0, 6);
}
function syncShowcaseControls() {
  const track = $('#showcaseTrack');
  const prev = $('#showcasePrev');
  const next = $('#showcaseNext');
  if (!track || !track.children.length) return;
  const slideWidth = track.children[0].offsetWidth + 14;
  const idx = Math.max(0, Math.min(track.children.length - 1, Math.round(track.scrollLeft / Math.max(1, slideWidth))));
  showcaseSlideIndex = idx;
  if (prev) prev.disabled = idx <= 0;
  if (next) next.disabled = idx >= track.children.length - 1;
  $$('.showcase-dot', $('#showcaseDots')).forEach((dot, i) => {
    dot.classList.toggle('active', i === idx);
    dot.setAttribute('aria-current', i === idx ? 'true' : 'false');
  });
}
function goShowcaseSlide(index) {
  const track = $('#showcaseTrack');
  if (!track || !track.children.length) return;
  const clamped = Math.max(0, Math.min(track.children.length - 1, index));
  const target = track.children[clamped];
  track.scrollTo({ left: target.offsetLeft - track.offsetLeft, behavior: calm.matches ? 'instant' : 'smooth' });
  showcaseSlideIndex = clamped;
  syncShowcaseControls();
}
function renderShowcaseTopScores() {
  const track = $('#showcaseTrack');
  const dots = $('#showcaseDots');
  if (!track || !dots) return;
  const items = getTopScoreBusinesses();
  track.innerHTML = items.map(b => {
    const shortOffer = b.offer ? (b.offer.length > 34 ? `${b.offer.slice(0, 32)}…` : b.offer) : '';
    return `<article class="showcase-card showcase-card-main showcase-slide" data-showcase-open="${esc(b.id)}">
      <div class="showcase-card-top">
        <div class="showcase-score-wrap">
          <span class="showcase-pill-green sample-badge">${esc(t('sample'))}</span>
          <span class="showcase-score-pill">Kohomada Score <b>${esc(b.score)}</b></span>
        </div>
        <span class="showcase-rating"><b>${esc(b.rating)}</b> ★</span>
      </div>
      <h3>${esc(b.name)}</h3>
      <p>${esc(b.address || b.place)} · ${esc(b.open)}</p>
      <div class="showcase-tags">
        <span>${esc(b.category)}</span>
        <span>${esc(b.place.split(' · ')[0])}</span>
        ${shortOffer ? `<span class="showcase-tag-amber">${esc(shortOffer)}</span>` : ''}
      </div>
    </article>`;
  }).join('');
  dots.innerHTML = items.map((b, i) =>
    `<button type="button" class="showcase-dot ${i === 0 ? 'active' : ''}" data-showcase-dot="${i}" aria-label="Show ${esc(b.name)}"></button>`
  ).join('');
  $$('[data-showcase-open]', track).forEach(card => card.onclick = () => openProfile(card.dataset.showcaseOpen));
  $$('[data-showcase-dot]', dots).forEach(dot => dot.onclick = () => goShowcaseSlide(Number(dot.dataset.showcaseDot)));
  track.scrollLeft = 0;
  showcaseSlideIndex = 0;
  syncShowcaseControls();
}
$('#showcasePrev')?.addEventListener('click', () => goShowcaseSlide(showcaseSlideIndex - 1));
$('#showcaseNext')?.addEventListener('click', () => goShowcaseSlide(showcaseSlideIndex + 1));
$('#showcaseTrack')?.addEventListener('scroll', () => requestAnimationFrame(syncShowcaseControls), { passive: true });
renderShowcaseTopScores();

/* ---------- Top discounts ---------- */
// Only the samples have offers so far.
function readDiscount(offer = '') {
  const match = offer.match(/(\d+)\s*%|Rs\.?\s*([\d,]+)(?=\s*off)/i);
  if (!match || !/\b(off|discount)\b/i.test(offer)) return null;
  const amount = match[1] ? `${match[1]}%` : `Rs. ${match[2]}`;
  const rest = match.index === 0 ? offer.slice(match[0].length).replace(/^\s*off\b/i, '').trim() : offer;
  return { amount, size: match[1] ? Number(match[1]) : Number(match[2].replace(/,/g, '')) / 100, detail: rest.charAt(0).toUpperCase() + rest.slice(1) };
}
function renderOffers() {
  const rail = $('#offersRail'), photos = new Set();
  const realPromos = businesses.filter(b => !b.sample && b.promotions?.length).flatMap(b =>
    b.promotions.map(p => ({
      b,
      real: true,
      heading: p.badge || p.title,
      detail: p.badge ? [p.title, p.note].filter(Boolean).join(' · ') : (p.note || b.name),
      mediaHtml: p.bannerUrl
        ? `<div class="photo"><img loading="lazy" src="${esc(p.bannerUrl)}" alt="${esc(p.title)}"></div>`
        : photo(b, 640),
    }))
  );
  const sampleOffers = samples.map(b => ({ b, discount: readDiscount(b.offer) })).filter(item => item.discount)
    .sort((x, y) => y.discount.size - x.discount.size)
    .filter(({ b }) => !photos.has(b.img) && photos.add(b.img))
    .slice(0, Math.max(0, 6 - realPromos.length))
    .map(({ b, discount }) => ({
      b,
      real: false,
      heading: t('offerAmount').replace('{amount}', discount.amount),
      detail: discount.detail,
      mediaHtml: photo(b, 640),
    }));
  const cards = [...realPromos, ...sampleOffers];
  $('#offers').hidden = !cards.length;
  rail.innerHTML = cards.map((item, i) => `<li class="offer-banner" style="--offer-i:${i}">
    <div class="offer-banner-copy"><h3>${esc(item.heading)}</h3><p>${esc(item.detail)}</p>
      <small>${item.real ? '' : `${esc(t('sample'))} · `}${esc(item.b.name)}, ${esc(townOf(item.b))}</small>
      <button class="btn" data-offer="${esc(item.b.id)}" aria-label="${esc(t('offerView'))}: ${esc(item.b.name)}">${esc(t('offerView'))}</button></div>
    ${item.mediaHtml}</li>`).join('');
  $$('[data-offer]', rail).forEach(button => button.onclick = () => openProfile(button.dataset.offer, 'offers'));
  syncOfferArrows();
}
function setOffersExpanded(open) {
  const wrap = $('#offersRailWrap');
  const btn = $('#exploreDealsBtn');
  const arrows = $('#offersArrows');
  if (!wrap || !btn) return;
  wrap.classList.toggle('is-open', open);
  wrap.setAttribute('aria-hidden', String(!open));
  btn.setAttribute('aria-expanded', String(open));
  btn.textContent = open
    ? (currentLang === 'si' ? 'වට්ටම් සඟවන්න' : 'Hide local deals')
    : (currentLang === 'si' ? 'වට්ටම් බලන්න' : 'Explore local deals');
  if (arrows) arrows.hidden = !open;
  if (open) requestAnimationFrame(() => syncOfferArrows());
}
$('#exploreDealsBtn')?.addEventListener('click', () => {
  const wrap = $('#offersRailWrap');
  const willOpen = !wrap?.classList.contains('is-open');
  setOffersExpanded(willOpen);
});
function syncOfferArrows() {
  const rail = $('#offersRail'), end = rail.scrollWidth - rail.clientWidth;
  $('#offersPrev').disabled = rail.scrollLeft < 4;
  $('#offersNext').disabled = rail.scrollLeft > end - 4;
}
let offerFrame = 0;
let offerIndex = null; // where the arrows last sent the rail; forgotten once the visitor scrolls it by hand
function slideOffers(direction) {
  const rail = $('#offersRail'), starts = [...rail.children].map(item => item.offsetLeft - rail.children[0].offsetLeft);
  const end = rail.scrollWidth - rail.clientWidth, last = starts.findIndex(left => left >= end - 4);
  const nearest = starts.reduce((best, left, i) => Math.abs(left - rail.scrollLeft) < Math.abs(starts[best] - rail.scrollLeft) ? i : best, 0);
  offerIndex = Math.max(0, Math.min(last < 0 ? starts.length - 1 : last, (offerIndex ?? nearest) + direction));
  glideRail(rail, Math.min(starts[offerIndex], end));
}
function glideRail(rail, to) {
  cancelAnimationFrame(offerFrame);
  const from = rail.scrollLeft, start = performance.now(), length = calm.matches ? 1 : 420;
  rail.style.scrollSnapType = 'none'; // snapping would fight the animation
  const step = now => {
    const progress = Math.min(Math.max(now - start, 0) / length, 1);
    rail.scrollLeft = from + (to - from) * (1 - (1 - progress) ** 3);
    if (progress < 1) offerFrame = requestAnimationFrame(step); else rail.style.scrollSnapType = '';
  };
  offerFrame = requestAnimationFrame(step);
}
['wheel', 'touchstart', 'focusin'].forEach(type => $('#offersRail').addEventListener(type, () => {
  cancelAnimationFrame(offerFrame);
  $('#offersRail').style.scrollSnapType = '';
  offerIndex = null;
}, { passive: true }));
$('#offersPrev').onclick = () => slideOffers(-1);
$('#offersNext').onclick = () => slideOffers(1);
$('#offersRail').addEventListener('scroll', syncOfferArrows, { passive: true });
new ResizeObserver(syncOfferArrows).observe($('#offersRail'));

/* ---------- Bilingual (EN / SI) Language Switcher ---------- */
function applyLanguage(lang, announce = false) {
  currentLang = lang === 'si' ? 'si' : 'en';
  try { localStorage.setItem(langKey, currentLang); } catch { /* ignore */ }
  document.documentElement.lang = currentLang;
  $$('[data-lang]').forEach(btn => {
    const active = btn.dataset.lang === currentLang;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  $$('[data-i18n]').forEach(el => {
    const val = t(el.dataset.i18n);
    if (val) el.textContent = val;
  });
  $$('[data-i18n-html]').forEach(el => {
    const val = t(el.dataset.i18nHtml);
    if (val) el.innerHTML = val;
  });
  syncNavbarLocation();
  syncSearchLocationOptions();
  const heroH1 = $('#heroHeadline');
  $$('[data-category-name]').forEach(el => { el.textContent = catLabel(el.dataset.categoryName); });
  $$('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  $$('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderOffers();
  renderCategories();
  renderBusinesses();
  renderShowcaseTopScores();
  renderCommunityReviews();
  owner.onLanguage();
  if (!profileView.hidden && activeProfileId) {
    const currentBiz = findBusiness(activeProfileId);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  renderHealthSection();
  renderHiringSection();
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}

let langSwitchTimer = null;
function switchLanguage(lang) {
  const next = lang === 'si' ? 'si' : 'en';
  if (next === currentLang) return;
  if (calm.matches) { applyLanguage(next, true); return; }
  clearTimeout(langSwitchTimer);
  $$('[data-lang]').forEach(btn => {
    const active = btn.dataset.lang === next;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  document.documentElement.classList.add('lang-switching');
  langSwitchTimer = setTimeout(() => {
    applyLanguage(next, true);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.documentElement.classList.remove('lang-switching');
    }));
  }, 180);
}
$$('[data-lang]').forEach(btn => btn.onclick = () => switchLanguage(btn.dataset.lang));

restoreLocation();
applyLanguage(currentLang, false);

/* ---------- Towns set up in the admin panel ---------- */
fetch('/api/locations', { cache: 'no-store' })
  .then(response => response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`)))
  .then(({ locations }) => {
    locations.forEach(({ town, district, slug }) => {
      districtOf[town] ??= district;
      heroSlugs.set(town, slug);
    });
    syncSearchLocationOptions();
    const [, saved = ''] = readStore(locationKey);
    if (saved !== townSelect.value && districtOf[saved]) setTown(saved, false); else showTownHero(heroSlugs.get(townSelect.value));
  })
  .catch(error => console.warn('Locations could not load', error));

/* ---------- Approved businesses from the database ---------- */
fetch('/api/businesses', { cache: 'no-store' })
  .then(response => response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`)))
  .then(({ businesses: approved }) => {
    businesses.unshift(...approved.map(toListing));
    renderBusinesses();
    renderOffers();
  })
  .catch(error => { console.warn('Approved businesses could not load', error); toast(t('loadFailed')); });
