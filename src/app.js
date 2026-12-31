import { businesses } from './data.js';
import { translations, categoryLabelsSi, bookingCtaSi } from './i18n.js';
import { REGISTRATION_CATEGORIES } from '../config/categories';
import { DEFAULT_TOWN, TOWNS } from '../config/locations';
import { formatPhone, isMobile, normalizePhone } from '../lib/phone';

const langKey = 'kohomada-lang';
let currentLang = localStorage.getItem(langKey) === 'si' ? 'si' : 'en';
const t = key => (translations[currentLang] && translations[currentLang][key]) || translations.en[key] || key;
const catLabel = name => (currentLang === 'si' && categoryLabelsSi[name]) ? categoryLabelsSi[name] : name;
const statusLabel = status => status === 'Confirmed' ? t('statusConfirmed') : status === 'Declined' ? t('statusDeclined') : status === 'Completed' ? (currentLang === 'si' ? 'සම්පූර්ණයි' : 'Completed') : t('statusPending');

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
  ['grocery', 'Grocery stores'], ['tuk', 'Vehicle services'], ['pharmacy', 'Pharmacies'], ['fitness', 'Fitness'],
  ['hotel', 'Hotels'], ['hardware', 'Hardware'], ['phone', 'Electronics'], ['more', 'More services'],
];
const artFor = category => (categories.find(([, name]) => name === category) || ['more'])[0];
const townCenters = Object.fromEntries(TOWNS.map(town => [town.name, town.center]));
const districtOf = Object.fromEntries(TOWNS.map(town => [town.name, town.district]));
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
});
const PAGE = 8;
const bizOverridesKey = 'kohomada-biz-overrides';
const contactedLeadsKey = 'kohomada-contacted-leads';
(function applySavedBizOverrides() {
  try {
    const overrides = JSON.parse(localStorage.getItem(bizOverridesKey) || '{}');
    samples.forEach(b => { if (overrides[b.id]) Object.assign(b, overrides[b.id]); });
  } catch { /* ignore */ }
})();

const categoryGrid = $('#categoryGrid'), businessGrid = $('#businessGrid'), townSelect = $('#townSelect'), districtSelect = $('#districtSelect');
// Favourites used to be stored by name; samples saved that way are matched to their id.
const saved = new Set(readStore('kohomada-saved').map(value => samples.find(b => b.name === value)?.id ?? value));
let activeCategory = '', sortMode = 'top', activeQuery = '', directoryView = 'list', selectedBusiness = '', showAll = false;
const quickFilters = { real: false, topRated: false, offers: false };
const helpfulStoreKey = 'kohomada-review-helpful';
const repliesStoreKey = 'kohomada-review-replies';

/** Categories that take bookings, with the time slots a customer can ask for. */
const bookingConfigs = {
  'Barber shops': { cta: 'Book appointment', slots: ['9:30 am', '11:00 am', '1:30 pm', '3:00 pm', '5:00 pm', '6:30 pm'] },
  'Restaurants': { cta: 'Reserve a table', slots: ['12:30 pm', '1:30 pm', '6:30 pm', '7:30 pm', '8:30 pm'] },
  'Beauty salons': { cta: 'Book session', slots: ['10:00 am', '11:30 am', '2:00 pm', '3:30 pm', '5:00 pm'] },
  'Vehicle services': { cta: 'Book service slot', slots: ['8:30 am', '10:00 am', '11:30 am', '2:00 pm', '3:30 pm'] },
  'Hotels': { cta: 'Book a room', slots: null },
  'Fitness': { cta: 'Book trial / session', slots: ['6:30 am', '8:00 am', '4:30 pm', '6:00 pm', '7:30 pm'] }
};
function getBookingConfig(category) {
  const cfg = bookingConfigs[category];
  if (!cfg) return null;
  return currentLang === 'si' && bookingCtaSi[category] ? { ...cfg, cta: bookingCtaSi[category] } : cfg;
}
const readObjStore = key => { try { const v = JSON.parse(localStorage.getItem(key) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const writeObjStore = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } };
const whatsappUrl = (b, text = '') => `https://wa.me/${esc(b.whatsapp)}?text=${encodeURIComponent(text || t('waGreeting').replace('{name}', b.name))}`;
/** Opens WhatsApp with the message filled in. Nothing is sent until the visitor presses send there. */
function continueOnWhatsApp(b, message) {
  window.open(whatsappUrl(b, message), '_blank', 'noopener');
  closeModal();
  toast(t('waOpened').replace('{name}', b.name));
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
    setCategory(activeCategory === button.dataset.category ? '' : button.dataset.category);
    scrollTo('#businesses');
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
/** Samples carry a made-up distance; real listings are measured from the centre of their town. */
const listedKm = b => b.sample ? parseFloat(b.place.split('· ')[1]) : b.coords && townCenters[b.place] ? distanceKm(townCenters[b.place], b.coords) : 9999;
const directionsUrl = b => `https://www.google.com/maps/dir/?api=1&destination=${b.coords ? `${Number(b.coords[0])},${Number(b.coords[1])}` : encodeURIComponent(`${fullAddress(b)}, Sri Lanka`)}`;
const photo = (business, width) => `<div class="photo ${business.img ? '' : 'photo-art'}">${art(artFor(business.category))}${business.img ? `<img loading="lazy" src="https://images.unsplash.com/${esc(business.img)}?auto=format&fit=crop&w=${width}&q=78" alt="" onerror="this.remove()">` : ''}</div>`;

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
    <p class="biz-meta">${esc(where)}${b.open ? ` <span class="biz-open">${esc(b.open)}</span>` : ''}</p>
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

function renderBusinesses() {
  const words = queryWords(activeQuery), town = townSelect.value;
  const searchTown = Object.keys(townCenters).find(name => words.includes(name.toLowerCase()));
  const chosenTown = searchTown || town;
  const chosenDistrict = !chosenTown ? districtSelect.value : '';
  const stem = activeCategory.toLowerCase().replace(/s$/, '');
  const rows = businesses.filter(b => {
    const haystack = `${b.name} ${b.category} ${b.place} ${b.services}`.toLowerCase();
    return (!activeCategory || activeCategory === 'More services' || b.category.toLowerCase().includes(stem))
      && (!chosenTown || b.place.toLowerCase().startsWith(chosenTown.toLowerCase()))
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
  $('#emptyRegister')?.addEventListener('click', openRegistration);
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
        ${towns.map(name => `<button type="button" class="loc-town-chip ${currentTown === name ? 'active' : ''}" data-pick-town="${esc(name)}">${icon('pin')}<span>${esc(name)}</span></button>`).join('')}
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
    const matches = businesses.filter(b => words.every(word => `${b.name} ${b.category} ${b.services} ${b.place}`.toLowerCase().includes(word))).slice(0, 4);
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
  const words = queryWords(activeQuery);
  // A town in the search, or the home town of a business picked by name, moves the page to that town.
  const named = businesses.find(b => b.name.toLowerCase() === activeQuery.toLowerCase());
  const town = Object.keys(townCenters).find(name => words.includes(name.toLowerCase())) || named?.place.split(' · ')[0];
  if (town && townCenters[town]) setTown(town, false); else { showAll = false; renderBusinesses(); }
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
      t('waGreeting').replace('{name}', b.name),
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
      t('waGreeting').replace('{name}', b.name),
      `${t('formBookingFor')} ${String(data.get('detail')).trim()}`,
      data.get('checkout')
        ? `${t('formCheckIn')}: ${data.get('date')}\n${t('formCheckOut')}: ${data.get('checkout')}`
        : `${t('formDate')}: ${data.get('date')}, ${selectedSlot}`,
      `${t('formYourName')}: ${String(data.get('customer')).trim()}`
    ].join('\n'));
  };
}

function statusClass(status) {
  if (status === 'Confirmed' || status === 'Completed') return '';
  if (status === 'Declined') return 'status-declined';
  return 'status-pending';
}

$('#bookingsBtn')?.addEventListener('click', () => openModal(t('bookingsTitle'), t('bookingsText')));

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
  closeMenu();
  if (!customerHome.hidden) savedScroll = window.scrollY;
  activeProfileId = b.id;
  activeProfileTab = tab;
  customerHome.hidden = true;
  dashboardView.hidden = true;
  profileView.hidden = false;
  document.body.classList.remove('in-dashboard');
  renderProfilePage(b);
  window.scrollTo({ top: 0, behavior: 'instant' });
  syncHeaderBackdrop();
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
        </div>` : ''}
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
      ] : [['overview', t('tabOverview')]]).map(([id, label]) => `<button role="tab" aria-selected="${activeProfileTab === id}" class="${activeProfileTab === id ? 'tab-active' : ''}" data-ptab="${id}">${label}</button>`).join('')}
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
  $('#crumbCat').onclick = () => { showCustomer(); setCategory(b.category); scrollTo('#businesses'); };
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
    const imgs = b.gallery || [b.img];
    return `<section class="profile-panel">
      <h2>Photos</h2>
      <p>Sample interior and service imagery for ${esc(b.name)}.</p>
      <div class="photo-gallery">${imgs.map(id => `<img loading="lazy" src="https://images.unsplash.com/${esc(id)}?auto=format&fit=crop&w=640&q=78" alt="${esc(b.name)} photo">`).join('')}</div>
    </section>`;
  }
  if (activeProfileTab === 'reviews') {
    const voted = new Set(readStore(helpfulStoreKey));
    const replies = readObjStore(repliesStoreKey);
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
        const ownerReply = replies[r.id];
        return `<article class="review-item">
          <div class="review-item-head"><b>${esc(r.author)}</b><small>${esc(r.date)}</small></div>
          <div class="review-stars" aria-label="${r.rating} out of 5 stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
          <p style="margin-top:6px">${esc(r.text)}</p>
          ${r.tags?.length ? `<div class="review-tags">${r.tags.map(t => `<span class="review-tag">${esc(t)}</span>`).join('')}</div>` : ''}
          ${ownerReply ? `<div class="owner-reply"><b>Response from ${esc(b.name)}</b><p>${esc(ownerReply)}</p></div>` : ''}
          <div class="review-foot">
            <button type="button" class="helpful-btn ${isVoted ? 'voted' : ''}" data-helpful="${esc(r.id)}">👍 Helpful (${helpfulCount})</button>
          </div>
        </article>`;
      }).join('') : `<p style="padding:12px 0">No reviews match this filter yet.</p>`}</div>

      <p class="review-form">${esc(t('reviewsClosed'))}</p>
    </section>`;
  }
  if (activeProfileTab === 'offers') {
    return `<section class="profile-panel">
      <h2>Offers &amp; local deals</h2>
      ${b.offer
        ? `<div class="offer-card"><div><b>${esc(b.offer)}</b><small>${esc(t('sampleNoContact'))}</small></div><button class="btn btn-purple" disabled>Claim offer</button></div>`
        : `<p>No active promotional deals listed right now.</p>`}
    </section>`;
  }
  if (!b.sample) {
    const facts = [[t('regCategory'), catLabel(b.category)], [t('townLabel'), townOf(b)], [t('regPhone'), b.phone]];
    return `<section class="profile-panel">
    <h2>${esc(b.name)}</h2>
    <p>${esc(t('ownerSubmitted'))}</p>
    <dl class="profile-facts">${facts.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd style="font-size:15px">${esc(value)}</dd></div>`).join('')}</dl>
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

/* ---------- Free Listing / Registration ---------- */
const REGISTRATION_ERRORS = { name: 'regNameError', phone: 'regPhoneError', address: 'regAddressError' };
function openRegistration() {
  // The town already chosen on the site, or the launch town when none is.
  const town = townCenters[townSelect.value] ? townSelect.value : DEFAULT_TOWN;
  let pin = null, submitting = false;
  openModal(t('regTitle'), t('regIntro'));
  $('#modalOk').hidden = true;
  const field = (name, label, max, placeholder, type = 'text') => `<label>${esc(label)}<input name="${name}" type="${type}" required maxlength="${max}" placeholder="${esc(placeholder)}" aria-describedby="reg-${name}-error"><small class="field-error" id="reg-${name}-error" hidden></small></label>`;
  $('#modalExtra').innerHTML = `<form id="registrationForm" class="registration-form" novalidate>
    <div class="registration-town">${icon('pin')}<span><b>${esc(t('regTown').replace('{town}', town).replace('{district}', districtOf[town]))}</b><small>${esc(t('regTownHint'))}</small></span></div>
    ${field('name', t('regName'), 60, 'e.g. Riverside Cafe')}
    <label>${esc(t('regCategory'))}<select name="category">${REGISTRATION_CATEGORIES.map(name => `<option value="${esc(name)}">${esc(catLabel(name))}</option>`).join('')}</select></label>
    ${field('phone', t('regPhone'), 20, 'e.g. 077 456 7890', 'tel')}
    ${field('address', t('regAddress'), 80, `e.g. 24 Main Street, ${town}`)}
    <div class="map-pick-label"><b>${esc(t('regPin'))}</b><small id="selectedCoords">${esc(t('regPinHint'))}</small></div>
    <div id="registrationMap" class="mini-map"></div>
    <p class="registration-note">${esc(t('regPublicNote'))}</p>
    <p class="field-error" id="registrationError" role="alert" hidden></p>
    <button class="btn btn-purple" type="submit">${esc(t('regSubmit'))}</button></form>`;
  const form = $('#registrationForm'), submitButton = $('button[type=submit]', form), formError = $('#registrationError');
  const drawPicker = () => import('./map.js').then(module => module.renderLocationPicker(townCenters[town], coords => {
    pin = coords;
    $('#selectedCoords').textContent = `${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}`;
    drawPicker();
  }, pin)).catch(() => { const box = $('#registrationMap'); if (box) box.textContent = t('regMapError'); });
  drawPicker();

  const showFieldError = (name, message) => {
    const input = form.elements[name], error = $(`#reg-${name}-error`, form);
    error.textContent = message;
    error.hidden = !message;
    input.setAttribute('aria-invalid', String(Boolean(message)));
  };
  const showFormError = message => { formError.textContent = message; formError.hidden = !message; };
  /** Marks the listed fields, moves to the first one and says whether there were any. */
  const showErrors = names => {
    Object.keys(REGISTRATION_ERRORS).forEach(name => showFieldError(name, names.includes(name) ? t(REGISTRATION_ERRORS[name]) : ''));
    const first = Object.keys(REGISTRATION_ERRORS).find(name => names.includes(name));
    if (first) form.elements[first].focus();
    return Boolean(first);
  };
  Object.keys(REGISTRATION_ERRORS).forEach(name => form.elements[name].addEventListener('input', () => showFieldError(name, '')));

  form.onsubmit = async event => {
    event.preventDefault();
    if (submitting) return;
    showFormError('');
    const values = Object.fromEntries(new FormData(form));
    const invalid = [
      values.name.trim().length < 2 && 'name',
      !normalizePhone(values.phone) && 'phone',
      values.address.trim().length < 2 && 'address'
    ].filter(Boolean);
    if (showErrors(invalid)) return;

    submitting = true;
    submitButton.disabled = true;
    submitButton.textContent = t('regSending');
    form.setAttribute('aria-busy', 'true');
    let outcome;
    try {
      const response = await fetch('/api/businesses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, town, location: pin && { lat: pin[0], lng: pin[1] } }),
        signal: AbortSignal.timeout(20000)
      });
      const { error } = await response.json().catch(() => ({}));
      outcome = response.status === 201 ? { done: true } : { code: error?.code, fields: error?.fields || [] };
    } catch {
      outcome = { code: 'network', fields: [] };
    }
    submitting = false;
    const stillOpen = form.isConnected && modal.classList.contains('open');
    if (outcome.done) {
      const text = t('regDoneText').replace('{name}', values.name.trim());
      if (stillOpen) openModal(t('regDoneTitle'), text, '', '', t('ok')); else toast(t('regDoneTitle'));
      return;
    }
    const message = t({ duplicate: 'regDuplicate', invalid: 'regInvalid' }[outcome.code] || 'regFailed');
    if (!stillOpen) { toast(message); return; }
    submitButton.disabled = false;
    submitButton.textContent = t('regSubmit');
    form.removeAttribute('aria-busy');
    showErrors(outcome.fields);
    showFormError(message);
  };
}
$('#registerBtn').onclick = openRegistration;
$('#headerFreeList')?.addEventListener('click', openRegistration);

/* ---------- Navigation and dashboard ---------- */
const customerHome = $('#home'), dashboardView = $('#dashboardView'), menuBtn = $('#menuBtn'), mainNav = $('#mainNav');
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
function showDashboard() {
  closeMenu();
  if (!dashboardView.hidden) return;
  if (!customerHome.hidden) savedScroll = window.scrollY;
  customerHome.hidden = true;
  profileView.hidden = true;
  dashboardView.hidden = false;
  document.body.classList.add('in-dashboard');
  window.scrollTo({ top: 0, behavior: 'instant' });
  syncHeaderBackdrop();
  renderTasks();
  syncDashboard();
  drawRankChart();
}
function showCustomer() {
  if (!customerHome.hidden) return;
  dashboardView.hidden = true;
  profileView.hidden = true;
  customerHome.hidden = false;
  document.body.classList.remove('in-dashboard');
  window.scrollTo({ top: savedScroll, behavior: 'instant' });
  syncHeaderBackdrop();
}
$$('[data-open-dashboard]').forEach(button => button.onclick = showDashboard);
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

const rankHistory = [['Jul', 10], ['Aug', 9], ['Sep', 10], ['Oct', 10], ['Nov', 8], ['Dec', 6]];
function drawRankChart() {
  const box = $('#rankChart'), width = box.clientWidth, height = 230;
  if (!width) return;
  const left = 44, right = 28, top = 16, bottom = 34, worst = 12;
  const step = (width - left - 28 - right) / (rankHistory.length - 1);
  const x = i => left + 28 + i * step;
  const y = rank => top + (rank - 1) * (height - top - bottom) / (worst - 1);
  const points = rankHistory.map(([, rank], i) => `${x(i).toFixed(1)},${y(rank).toFixed(1)}`);
  box.innerHTML = `<svg width="${width}" height="${height}" role="img" aria-label="Local rank by month: ${rankHistory.map(([m, r]) => `${m} number ${r}`).join(', ')}">
    ${[1, 4, 8, 12].map(rank => `<line class="grid" x1="${left}" x2="${width - right}" y1="${y(rank)}" y2="${y(rank)}"/><text x="${left - 12}" y="${y(rank) + 4}" text-anchor="end">#${rank}</text>`).join('')}
    <polyline class="chart-line" points="${points.join(' ')}"/>
    ${rankHistory.map(([month, rank], i) => `<g class="point ${i === rankHistory.length - 1 ? 'last' : ''}"><rect x="${x(i) - step / 2}" y="0" width="${step}" height="${height}" fill="transparent"/><circle cx="${x(i)}" cy="${y(rank)}" r="5"/><text class="value" x="${x(i)}" y="${y(rank) - 14}" text-anchor="middle">#${rank}</text><text x="${x(i)}" y="${height - 8}" text-anchor="middle">${month}</text></g>`).join('')}
  </svg>`;
}
new ResizeObserver(drawRankChart).observe($('#rankChart'));

const defaultTasks = [['Add five recent photos of your shop', 'Profile'], ['Reply to 3 customer reviews', 'Reviews'], ['Share a weekend offer with locals', 'Promotion']];
const taskKey = 'kohomada-demo-tasks';
function renderTasks() {
  $('#taskList').innerHTML = defaultTasks.map(([task, area], i) => `<label class="task-row"><input type="checkbox" data-task="${i}"><span>${task}</span><small>${area}</small></label>`).join('');
  const update = () => {
    const done = readStore(taskKey);
    $$('[data-task]').forEach(input => input.checked = done.includes(Number(input.dataset.task)));
    $('#taskCount').textContent = `${done.length} of ${defaultTasks.length} done`;
    $('#taskProgress').style.width = `${Math.min(done.length / defaultTasks.length, 1) * 100}%`;
  };
  $$('[data-task]').forEach(input => input.onchange = () => {
    const id = Number(input.dataset.task), rest = readStore(taskKey).filter(value => value !== id);
    writeStore(taskKey, input.checked ? [...rest, id] : rest);
    update();
  });
  update();
}
const sampleBookings = [
  { ref: 'KH-2048', business: 'Urban Barber Studio', customer: 'Kavinda Jayawardena', schedule: `${todayIso()} · 5:00 pm`, summary: 'Skin Fade / Taper Cut · Dinesh (Fade specialist)', status: 'Pending confirmation' },
  { ref: 'KH-2051', business: 'Urban Barber Studio', customer: 'Ashen Mendis', schedule: `${todayIso(1)} · 11:00 am`, summary: 'Full Grooming Package · Kasun (Senior)', status: 'Confirmed' }
];
/** The business dashboard is a preview that works on samples in this browser only. */
const demoToast = text => toast(`${t('demoPrefix')} ${text}`);
const sampleStatusKey = 'kohomada-sample-booking-status';
let activeDashBizId = samples[0].id;
function getActiveDashBiz() {
  return samples.find(b => b.id === activeDashBizId) || samples[0];
}
function saveBizOverride(biz, patch) {
  Object.assign(biz, patch);
  const all = readObjStore(bizOverridesKey);
  all[biz.id] = { ...(all[biz.id] || {}), ...patch };
  writeObjStore(bizOverridesKey, all);
  renderOffers();
  renderBusinesses();
  renderCommunityReviews();
  syncDashboard();
}
function populateDashBizSelect() {
  const sel = $('#dashBizSelect');
  if (!sel) return;
  sel.innerHTML = samples.map(b => `<option value="${esc(b.id)}" ${b.id === activeDashBizId ? 'selected' : ''}>${esc(b.name)}</option>`).join('');
  sel.onchange = () => {
    activeDashBizId = sel.value;
    syncDashboard();
    drawRankChart();
    demoToast(`Switched dashboard to ${getActiveDashBiz().name}`);
  };
}
function syncDashboard() {
  populateDashBizSelect();
  const b = getActiveDashBiz();
  if (!b) return;
  const town = b.place.split(' · ')[0];
  const district = districtOf[town] || 'Sri Lanka';
  const allReviews = getReviewsFor(b);
  const replies = readObjStore(repliesStoreKey);
  const unanswered = allReviews.filter(r => !replies[r.id]).length;
  const initials = b.name.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

  $('#dashBizHeading').textContent = b.name;
  $('#dashBizLogo').textContent = initials || 'KB';
  $('#dashBizLoc').textContent = `${town}, ${district}`;
  $('#dashRankVal').textContent = `#${Number(b.rank)}`;
  $('#dashChartRank').textContent = `#${Number(b.rank)}`;
  $('#dashRankSub').innerHTML = `<span class="metric-change">Top local</span> among ${esc(town)} ${esc(b.category.toLowerCase())}`;
  $('#dashScoreVal').textContent = String(Number(b.score));
  $('#dashScoreBar').style.width = `${Math.min(Number(b.score), 100)}%`;

  $('#dashEnqVal').textContent = '186';

  // Live reviews summary
  const avgNum = parseFloat(b.rating) || 0;
  $('#dashRevScore').textContent = String(b.rating);
  $('#dashRevStars').style.setProperty('--fill', `${Math.round((avgNum / 5) * 100)}%`);
  $('#dashRevCount').textContent = `Based on ${b.reviews} sample reviews`;
  $('#dashRevBadge').textContent = String(unanswered);
  const maxR = Math.max(allReviews.length, 1);
  const pct = fn => Math.round((allReviews.filter(fn).length / maxR) * 100);
  $('#dashRevBars').innerHTML = [
    ['5 star', pct(r => Number(r.rating) === 5)],
    ['4 star', pct(r => Number(r.rating) === 4)],
    ['3 star', pct(r => Number(r.rating) === 3)],
    ['1–2 star', pct(r => Number(r.rating) <= 2)]
  ].map(([label, p]) => `<div><span>${label}</span><div class="bar"><i style="width:${p}%"></i></div><span>${p}%</span></div>`).join('');

  // Live profile completeness %
  const checks = [Boolean(b.address), Boolean(b.open), Boolean(b.about), Boolean(b.offer), (b.catalogue || []).length >= 2];
  const compPct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  $('#dashCompTitle').textContent = `Your profile is ${compPct}% complete`;
  $('#dashCompBar').style.width = `${compPct}%`;

  // Live active promotion panel
  $('#dashPromoTitle').textContent = b.offer ? 'Sample promotion' : 'No active promotion yet';
  $('#dashPromoBody').textContent = b.offer || 'Share a simple local offer or weekend discount to attract more nearby customers.';

  renderDashboardBookings();
  renderLeads();
}

function openBusinessEditor() {
  const b = getActiveDashBiz();
  if (!b) return;
  let workingCat = [...(b.catalogue || [])];
  const renderEditor = () => {
    openModal(`Edit business · ${b.name}`, t('demoSavedHere'));
    $('#modalOk').hidden = true;
    $('#modalExtra').innerHTML = `<form id="bizEditForm" class="registration-form">
      <label>Opening hours<input name="open" required maxlength="40" value="${esc(b.open || '')}"></label>
      <label>Street address<input name="address" required maxlength="90" value="${esc(b.address || '')}"></label>
      <label>About your business<input name="about" required maxlength="240" value="${esc(b.about || '')}"></label>
      <div>
        <b style="font-size:13px;display:block;margin-bottom:4px">Services &amp; Prices (${workingCat.length})</b>
        <div class="service-edit-list">${workingCat.map((item, idx) => `<div class="service-edit-row">
          <span><b>${esc(item.name)}</b> · ${esc(item.price)}</span>
          <button type="button" data-del-svc="${idx}">Remove</button>
        </div>`).join('')}</div>
        <div class="service-add-grid">
          <input id="newSvcName" maxlength="50" placeholder="Add service (e.g. Beard Spa)">
          <input id="newSvcPrice" maxlength="24" placeholder="Rs. 1,500">
          <button type="button" class="btn btn-soft" id="addSvcBtn">Add</button>
        </div>
      </div>
      <button class="btn btn-purple" type="submit">Save business changes</button>
    </form>`;
    $$('[data-del-svc]', $('#modalExtra')).forEach(btn => btn.onclick = () => {
      workingCat.splice(Number(btn.dataset.delSvc), 1);
      renderEditor();
    });
    $('#addSvcBtn').onclick = () => {
      const sName = $('#newSvcName').value.trim(), sPrice = $('#newSvcPrice').value.trim() || 'On enquiry';
      if (!sName) return;
      workingCat.push({ name: sName, price: sPrice, note: 'Added by owner' });
      renderEditor();
    };
    $('#bizEditForm').onsubmit = event => {
      event.preventDefault();
      const data = new FormData(event.target);
      saveBizOverride(b, {
        open: String(data.get('open')).trim(),
        address: String(data.get('address')).trim(),
        about: String(data.get('about')).trim(),
        catalogue: workingCat
      });
      closeModal();
      demoToast('sample business updated');
    };
  };
  renderEditor();
}

function openPromotionsManager() {
  const b = getActiveDashBiz();
  if (!b) return;
  openModal(`Promotions · ${b.name}`, t('demoSavedHere'));
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<form id="promoForm" class="registration-form">
    <label>Active offer text<input name="offer" maxlength="100" value="${esc(b.offer || '')}" placeholder="e.g. 20% off weekday mornings before 12 pm"></label>
    <div style="display:flex;gap:8px">
      <button class="btn btn-purple" type="submit" style="flex:1">Publish promotion</button>
      ${b.offer ? `<button class="btn btn-white" type="button" id="clearPromoBtn">Remove</button>` : ''}
    </div>
  </form>`;
  $('#promoForm').onsubmit = event => {
    event.preventDefault();
    const offer = String(new FormData(event.target).get('offer')).trim();
    saveBizOverride(b, { offer });
    closeModal();
    demoToast(offer ? 'sample promotion updated' : 'sample promotion cleared');
  };
  $('#clearPromoBtn')?.addEventListener('click', () => {
    saveBizOverride(b, { offer: '' });
    closeModal();
    demoToast('sample promotion removed');
  });
}

function updateBookingStatus(ref, newStatus) {
  writeObjStore(sampleStatusKey, { ...readObjStore(sampleStatusKey), [ref]: newStatus });
  renderDashboardBookings();
  demoToast(`sample booking ${ref} marked ${newStatus.toLowerCase()}`);
}
function renderDashboardBookings() {
  const box = $('#dashBookingsList'), badge = $('#dashBookingsCount'), navBadge = $('#dashBookNavBadge');
  if (!box) return;
  const sampleOverrides = readObjStore(sampleStatusKey);
  const all = sampleBookings.map(s => ({ ...s, status: sampleOverrides[s.ref] || s.status }));
  const pendingCount = all.filter(b => b.status === 'Pending confirmation').length;
  if (badge) badge.textContent = pendingCount ? `${pendingCount} pending · ${all.length} total` : `${all.length} ${all.length === 1 ? 'booking' : 'bookings'}`;
  if (navBadge) navBadge.textContent = String(pendingCount);
  box.innerHTML = all.map(b => `<div class="lead-row">
    <div>
      <b>${esc(b.customer)} · ${esc(t('sample'))}</b>
      <p>${esc(b.summary)} <small style="color:var(--muted)">(${esc(b.business)})</small></p>
    </div>
    <div style="text-align:right">
      <span class="booking-status ${statusClass(b.status)}">${esc(statusLabel(b.status))} · ${esc(b.ref)}</span>
      <div style="margin-top:4px;font-size:12px;color:var(--purple);font-weight:600">${esc(b.schedule)}</div>
      ${b.status === 'Pending confirmation' ? `<div class="dash-book-actions">
        <button type="button" class="btn btn-purple" data-dash-confirm="${esc(b.ref)}">${esc(t('dashConfirm'))}</button>
        <button type="button" class="btn-decline" data-dash-decline="${esc(b.ref)}">${esc(t('dashDecline'))}</button>
      </div>` : b.status === 'Confirmed' ? `<div class="dash-book-actions">
        <button type="button" class="btn btn-soft" data-dash-complete="${esc(b.ref)}">Mark completed</button>
      </div>` : ''}
    </div>
  </div>`).join('');
  $$('[data-dash-confirm]', box).forEach(btn => btn.onclick = () => updateBookingStatus(btn.dataset.dashConfirm, 'Confirmed'));
  $$('[data-dash-decline]', box).forEach(btn => btn.onclick = () => updateBookingStatus(btn.dataset.dashDecline, 'Declined'));
  $$('[data-dash-complete]', box).forEach(btn => btn.onclick = () => updateBookingStatus(btn.dataset.dashComplete, 'Completed'));
}
const sampleLeads = [
  { id: 'lead-1', business: 'Urban Barber Studio', customer: 'Chamara Wijesinghe', note: 'Looking for a Saturday 10 am skin fade + beard trim slot.', time: '2 hrs ago' },
  { id: 'lead-2', business: 'Urban Barber Studio', customer: 'Sahan Perera', note: 'Enquiring about groom grooming package pricing.', time: 'Yesterday' }
];
function renderLeads() {
  const box = $('#leadsList'), badge = $('#leadsCount');
  if (!box) return;
  const contacted = new Set(readStore(contactedLeadsKey));
  const leads = sampleLeads;
  if (badge) badge.textContent = `${leads.length} ${leads.length === 1 ? 'lead' : 'leads'}`;
  box.innerHTML = leads.map(l => {
    const isDone = contacted.has(l.id);
    return `<div class="lead-row">
      <div><b>${esc(l.customer)} · ${esc(t('sample'))}</b><p>${esc(l.note)} <small style="color:var(--muted)">(${esc(l.business)})</small></p></div>
      <div style="text-align:right">
        <small>${esc(l.time)}</small>
        <div class="lead-actions">
          <button type="button" class="btn btn-whatsapp" disabled>WhatsApp</button>
          <button type="button" class="btn ${isDone ? 'btn-soft' : 'btn-white'}" data-lead-done="${esc(l.id)}">${isDone ? '✓ Contacted' : 'Mark contacted'}</button>
        </div>
      </div>
    </div>`;
  }).join('');
  $$('[data-lead-done]', box).forEach(btn => btn.onclick = () => {
    const id = btn.dataset.leadDone;
    const set = new Set(readStore(contactedLeadsKey));
    if (!set.delete(id)) set.add(id);
    writeStore(contactedLeadsKey, [...set]);
    renderLeads();
  });
}
const reviewsNote = () => openDashboardReviews();
function openDashboardReviews() {
  const b = getActiveDashBiz();
  const all = getReviewsFor(b);
  const replies = readObjStore(repliesStoreKey);
  openModal(`Customer reviews · ${b.name}`, t('demoSavedHere'));
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<div class="dash-review-modal-list">${all.map(r => `
    <article class="review-item">
      <div class="review-item-head"><b>${esc(r.author)}</b><small>${esc(r.date)}</small></div>
      <div class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
      <p style="margin-top:6px">${esc(r.text)}</p>
      ${replies[r.id]
        ? `<div class="owner-reply"><b>Your reply</b><p>${esc(replies[r.id])}</p></div>`
        : `<form class="dash-reply-form" data-reply-id="${esc(r.id)}"><input name="reply" required maxlength="180" placeholder="Write a thank-you or response…"><button class="btn btn-purple" type="submit">Reply</button></form>`}
    </article>`).join('')}</div>`;
  $$('[data-reply-id]', $('#modalExtra')).forEach(form => form.onsubmit = event => {
    event.preventDefault();
    const id = form.dataset.replyId;
    const reply = String(new FormData(form).get('reply')).trim();
    if (!reply) return;
    const store = readObjStore(repliesStoreKey);
    store[id] = reply;
    writeObjStore(repliesStoreKey, store);
    syncDashboard();
    demoToast('reply added to the sample review');
    openDashboardReviews();
  });
}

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
$('#refreshTips').onclick = () => { syncDashboard(); demoToast('dashboard refreshed'); };
$('#tipAction').onclick = openPromotionsManager;
$('#openPublicProfile')?.addEventListener('click', () => openProfile(getActiveDashBiz().id));
$('#reviewsAction').onclick = reviewsNote;
$('#completeProfile').onclick = openBusinessEditor;
$$('.dash-nav a').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  const target = link.getAttribute('href');
  if (target === '#dash-promos') { openPromotionsManager(); return; }
  if (target === '#dash-profile') { openBusinessEditor(); return; }
  $$('.dash-nav a').forEach(item => item.classList.toggle('dash-active', item === link));
  if (target === '#dash-overview') window.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); else scrollTo(target, 'center');
}));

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
// Reads the same offer text that owners edit in the dashboard, so a new promotion shows up here too.
function readDiscount(offer = '') {
  const match = offer.match(/(\d+)\s*%|Rs\.?\s*([\d,]+)(?=\s*off)/i);
  if (!match || !/\b(off|discount)\b/i.test(offer)) return null;
  const amount = match[1] ? `${match[1]}%` : `Rs. ${match[2]}`;
  const rest = match.index === 0 ? offer.slice(match[0].length).replace(/^\s*off\b/i, '').trim() : offer;
  return { amount, size: match[1] ? Number(match[1]) : Number(match[2].replace(/,/g, '')) / 100, detail: rest.charAt(0).toUpperCase() + rest.slice(1) };
}
function renderOffers() {
  const rail = $('#offersRail'), photos = new Set();
  const offers = samples.map(b => ({ b, discount: readDiscount(b.offer) })).filter(item => item.discount)
    .sort((x, y) => y.discount.size - x.discount.size)
    .filter(({ b }) => !photos.has(b.img) && photos.add(b.img)).slice(0, 6);
  $('#offers').hidden = !offers.length;
  rail.innerHTML = offers.map(({ b, discount }, i) => `<li class="offer-banner" style="--offer-i:${i}">
    <div class="offer-banner-copy"><h3>${esc(t('offerAmount').replace('{amount}', discount.amount))}</h3><p>${esc(discount.detail)}</p>
      <small>${esc(t('sample'))} · ${esc(b.name)}, ${esc(townOf(b))}</small>
      <button class="btn" data-offer="${esc(b.id)}" aria-label="${esc(t('offerView'))}: ${esc(b.name)}">${esc(t('offerView'))}</button></div>
    ${photo(b, 640)}</li>`).join('');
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
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderOffers();
  renderCategories();
  renderBusinesses();
  renderShowcaseTopScores();
  renderCommunityReviews();
  renderDashboardBookings();
  renderLeads();
  if (!profileView.hidden && activeProfileId) {
    const currentBiz = findBusiness(activeProfileId);
    if (currentBiz) renderProfilePage(currentBiz);
  }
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

applyLanguage(currentLang, false);

/* ---------- Approved businesses from the database ---------- */
fetch('/api/businesses', { cache: 'no-store' })
  .then(response => response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`)))
  .then(({ businesses: approved }) => {
    businesses.unshift(...approved.map(toListing));
    renderBusinesses();
  })
  .catch(error => { console.warn('Approved businesses could not load', error); toast(t('loadFailed')); });
