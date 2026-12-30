import { businesses } from './data.js';
import { translations, categoryLabelsSi, bookingCtaSi } from './i18n.js';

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
const trustLabelsForLang = () => ({
  spots: t('trustSpots'),
  rating: t('trustRating'),
  towns: t('trustTowns'),
  townsSuffix: currentLang === 'si' ? ' නගර' : ' Towns'
});
const scrollTo = (target, block = 'start') => {
  if (motionApi?.smoothScrollTo && block === 'start') { motionApi.smoothScrollTo(target); return; }
  $(target)?.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block });
};

import('./map.js')
  .then(module => { window.renderLeafletMap = module.renderLeafletMap; window.dispatchEvent(new Event('leaflet-ready')); })
  .catch(error => { console.warn('React Leaflet could not load', error); window.dispatchEvent(new Event('leaflet-failed')); });

import('./motion.js')
  .then(module => { motionApi = module; module.initMotion(trustLabelsForLang()); })
  .catch(error => console.warn('Motion libraries could not load', error));

/* ---------- Data ---------- */
const categories = [
  ['barber', 'Barber shops', '24 places'], ['food', 'Restaurants', '86 places'], ['clothes', 'Clothing', '42 places'],
  ['beauty', 'Beauty salons', '31 places'], ['grocery', 'Grocery stores', '58 places'], ['tuk', 'Vehicle services', '19 places'],
  ['pharmacy', 'Pharmacies', '12 places'], ['fitness', 'Fitness', '9 places'], ['hotel', 'Hotels', '17 places'],
  ['hardware', 'Hardware', '14 places'], ['phone', 'Electronics', '22 places'], ['more', 'More services', 'Explore all'],
];
const artFor = category => (categories.find(([, name]) => name === category) || ['more'])[0];
const townCenters = { Panadura: [6.7132, 79.9044], Kalutara: [6.5854, 79.9607], Moratuwa: [6.7731, 79.8811], Colombo: [6.9271, 79.8612], Galle: [6.0535, 80.221], Kandy: [7.2906, 80.6337] };
const districtOf = { Panadura: 'Kalutara', Kalutara: 'Kalutara', Colombo: 'Colombo', Moratuwa: 'Colombo', Galle: 'Galle', Kandy: 'Kandy' };
const PAGE = 6;
const bizOverridesKey = 'kohomada-biz-overrides';
const contactedLeadsKey = 'kohomada-contacted-leads';
businesses.push(...readStore('kohomada-registered-demo-businesses'));
(function applySavedBizOverrides() {
  try {
    const overrides = JSON.parse(localStorage.getItem(bizOverridesKey) || '{}');
    businesses.forEach(b => { if (overrides[b.name]) Object.assign(b, overrides[b.name]); });
  } catch { /* ignore */ }
})();

const categoryGrid = $('#categoryGrid'), businessGrid = $('#businessGrid'), townSelect = $('#townSelect'), districtSelect = $('#districtSelect');
const saved = new Set(readStore('kohomada-saved'));
let activeCategory = '', sortMode = 'top', activeQuery = '', directoryView = 'list', userCoords = null, selectedBusiness = '', showAll = false;
const quickFilters = { verified: false, topRated: false, offers: false };
const reviewsStoreKey = 'kohomada-user-reviews';
const helpfulStoreKey = 'kohomada-review-helpful';
const repliesStoreKey = 'kohomada-review-replies';
const siteFeedbackKey = 'kohomada-site-feedback';
const leadsStoreKey = 'kohomada-demo-leads';
const bookingsStoreKey = 'kohomada-bookings';
const feedbackTagOptions = ['Friendly staff', 'Fair pricing', 'Clean & hygienic', 'Fast service', 'Great quality', 'Easy parking'];

function getBookingConfig(category) {
  const configs = {
    'Barber shops': {
      cta: 'Book appointment',
      title: 'Book barber appointment',
      subtitle: 'Pick your grooming service, preferred barber, and time slot.',
      slots: ['9:30 am', '11:00 am', '1:30 pm', '3:00 pm', '5:00 pm', '6:30 pm']
    },
    'Restaurants': {
      cta: 'Reserve a table',
      title: 'Reserve a table',
      subtitle: 'Choose your party size, seating preference, and dining time.',
      slots: ['12:30 pm', '1:30 pm', '6:30 pm', '7:30 pm', '8:30 pm']
    },
    'Beauty salons': {
      cta: 'Book session',
      title: 'Book beauty session',
      subtitle: 'Select your treatment, stylist preference, and preferred time.',
      slots: ['10:00 am', '11:30 am', '2:00 pm', '3:30 pm', '5:00 pm']
    },
    'Vehicle services': {
      cta: 'Book service slot',
      title: 'Book vehicle service slot',
      subtitle: 'Schedule your drop-off time and tell us about your vehicle.',
      slots: ['8:30 am', '10:00 am', '11:30 am', '2:00 pm', '3:30 pm']
    },
    'Hotels': {
      cta: 'Book a room',
      title: 'Reserve your stay',
      subtitle: 'Choose your room type, check-in/out dates, and meal plan.',
      slots: null
    },
    'Fitness': {
      cta: 'Book trial / session',
      title: 'Book gym session',
      subtitle: 'Reserve a free trial pass or 1-on-1 personal training slot.',
      slots: ['6:30 am', '8:00 am', '4:30 pm', '6:00 pm', '7:30 pm']
    }
  };
  const cfg = configs[category];
  if (!cfg) return null;
  return currentLang === 'si' && bookingCtaSi[category] ? { ...cfg, cta: bookingCtaSi[category] } : cfg;
}
const readObjStore = key => { try { const v = JSON.parse(localStorage.getItem(key) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const writeObjStore = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } };
const whatsappUrl = (b, text = '') => `https://wa.me/${esc(b.whatsapp || '94770000000')}?text=${encodeURIComponent(text || `Hi ${b.name}, I found you on Kohomada.lk and would like to enquire.`)}`;

function getBusinessStats(b) {
  const custom = readObjStore(reviewsStoreKey)[b.name] || [];
  const baseCount = Number(b.reviews) || 0;
  const baseAvg = parseFloat(b.rating) || 0;
  const count = baseCount + custom.length;
  if (!custom.length) return { rating: b.rating, reviews: count };
  const sum = baseAvg * baseCount + custom.reduce((acc, r) => acc + Number(r.rating || 5), 0);
  return { rating: count ? (sum / count).toFixed(1) : 'New', reviews: count };
}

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
function openModal(title, text) {
  if (!modal.classList.contains('open')) returnFocus = document.activeElement;
  $('#modalTitle').textContent = title;
  $('#modalText').textContent = text;
  $('#modalExtra').innerHTML = '';
  $('#modalMedia').innerHTML = '';
  $('#modalOk').hidden = false;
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
  categoryGrid.innerHTML = categories.map(([key, name, count]) => `<button class="category-card" data-category="${name}" aria-pressed="${activeCategory === name}">${art(key)}<b>${esc(catLabel(name))}</b><small>${esc(count)}</small></button>`).join('');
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
  const heroH1 = $('#heroHeadline');
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderCategories();
  renderBusinesses();
  renderCommunityReviews();
  renderDashboardBookings();
  motionApi?.renderHeroTrustBits?.(trustLabelsForLang());
  if (!profileView.hidden && activeProfileName) {
    const currentBiz = businesses.find(item => item.name === activeProfileName);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}
$$('[data-lang]').forEach(btn => btn.onclick = () => applyLanguage(btn.dataset.lang, true));

applyLanguage(currentLang, false);
}

/* ---------- Directory ---------- */
function distanceKm(a, b) {
  const rad = x => x * Math.PI / 180, dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(value));
}
const fillerWords = new Set(['near', 'me', 'and', 'in', 'the', 'a', 'at', 'for', 'around']);
const queryWords = query => query.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(word => word && !fillerWords.has(word));
const listedKm = business => parseFloat(business.place.split('· ')[1]);
const directionsUrl = coords => `https://www.google.com/maps/dir/?api=1&destination=${Number(coords[0])},${Number(coords[1])}`;
const photo = (business, width) => `<div class="photo">${art(artFor(business.category))}<img loading="lazy" src="https://images.unsplash.com/${esc(business.img)}?auto=format&fit=crop&w=${width}&q=78" alt="" onerror="this.remove()"></div>`;

function businessCard(b) {
  const isSaved = saved.has(b.name), town = b.place.split(' · ')[0];
  const stats = getBusinessStats(b);
  const km = b.distance == null ? b.place.split(' · ')[1] : `${b.distance.toFixed(1)} km`;
  const verifiedPill = b.verified ? `<span class="verified-badge" title="${esc(t('kohomadaVerified'))}">${icon('check')} ${esc(t('verified'))}</span>` : '';
  const offerRow = b.offer ? `<div class="biz-offer-line">${icon('tag')}<span>${esc(b.offer)}</span></div>` : '';
  const bookCfg = getBookingConfig(b.category);
  const primaryAction = bookCfg
    ? `<button type="button" class="deal-btn" data-book="${esc(b.name)}">${icon('calendar')} ${esc(bookCfg.cta)}</button>`
    : `<button type="button" class="deal-btn" data-enquiry="${esc(b.name)}">${icon('quote')} ${esc(t('getBestDeal'))}</button>`;
  return `<article class="business-card ${selectedBusiness === b.name ? 'card-selected' : ''}" data-business="${esc(b.name)}">
    <div class="business-image">${photo(b, 780)}
      <span class="rank-badge"><b>#${Number(b.rank)}</b> · ${esc(catLabel(b.category))}</span>
      <button class="save-button ${isSaved ? 'saved' : ''}" aria-label="Save ${esc(b.name)}" aria-pressed="${isSaved}" data-save="${esc(b.name)}">${icon('heart')}</button>
    </div>
    <div class="biz-topline"><h3>${esc(b.name)} ${verifiedPill}</h3><span class="biz-rating">${icon('star')}<b>${esc(stats.rating)}</b> (${stats.reviews})</span></div>
    <p class="biz-meta">${esc(town)}, ${esc(km)} <span class="biz-open">${esc(b.open)}</span></p>
    ${offerRow}
    <div class="biz-quick-actions">
      <button type="button" data-call="${esc(b.name)}">${icon('phone')} ${esc(t('call'))}</button>
      <a target="_blank" rel="noopener" href="${whatsappUrl(b)}">${icon('whatsapp')} ${esc(t('whatsapp'))}</a>
      ${primaryAction}
    </div>
    <div class="biz-bottom"><span class="score"><b>${Number(b.score)}</b> ${esc(t('kohomadaScore'))}</span>
      <a class="icon-btn" aria-label="Directions to ${esc(b.name)}" title="${esc(t('directions'))}" target="_blank" rel="noopener" href="${directionsUrl(b.coords)}">${icon('route')}</a>
      <button class="btn btn-soft" data-profile="${esc(b.name)}">${esc(t('viewProfile'))}</button></div>
  </article>`;
}

function renderBusinesses() {
  const words = queryWords(activeQuery), town = townSelect.value;
  const searchTown = Object.keys(townCenters).find(name => words.includes(name.toLowerCase()));
  const chosenTown = searchTown || (userCoords ? '' : town);
  const stem = activeCategory.toLowerCase().replace(/s$/, '');
  let rows = businesses.filter(b => {
    const haystack = `${b.name} ${b.category} ${b.place} ${b.services}`.toLowerCase();
    return (!activeCategory || activeCategory === 'More services' || b.category.toLowerCase().includes(stem))
      && (!chosenTown || b.place.toLowerCase().startsWith(chosenTown.toLowerCase()))
      && (!quickFilters.verified || b.verified)
      && (!quickFilters.topRated || parseFloat(b.rating) >= 4.8)
      && (!quickFilters.offers || Boolean(b.offer))
      && words.every(word => haystack.includes(word));
  });
  if (userCoords) rows = rows.map(b => ({ ...b, distance: distanceKm(userCoords, b.coords) }));
  if (sortMode === 'near') rows.sort((a, b) => (a.distance ?? listedKm(a)) - (b.distance ?? listedKm(b)));
  else if (sortMode === 'popular') rows.sort((a, b) => Number(b.reviews) - Number(a.reviews));
  else rows.sort((a, b) => a.rank - b.rank);

  const visible = showAll || directoryView !== 'list' ? rows : rows.slice(0, PAGE);
  businessGrid.innerHTML = visible.map(businessCard).join('')
    || `<div class="no-results">${art('more')}<h3>${esc(t('noMatchesTitle'))}</h3><p>${esc(t('noMatchesSub'))}</p><button class="btn btn-purple" id="resetFilters">${esc(t('clearFilters'))}</button></div>`;

  $('#directoryTown').textContent = chosenTown || t('yourArea');
  $('#resultCount').textContent = `${rows.length} ${rows.length === 1 ? t('placesSingular') : t('placesPlural')}`;
  $('#activeFilters').innerHTML = [
    activeCategory && ['category', catLabel(activeCategory)],
    activeQuery && ['query', `“${activeQuery}”`],
    quickFilters.verified && ['verified', t('qfVerified')],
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
    const name = button.dataset.save;
    saved.has(name) ? saved.delete(name) : saved.add(name);
    writeStore('kohomada-saved', [...saved]);
    button.classList.toggle('saved', saved.has(name));
    button.setAttribute('aria-pressed', String(saved.has(name)));
    syncSavedBadge();
    toast(saved.has(name) ? 'Saved to your local favourites' : 'Removed from your favourites');
  });
  $$('[data-profile]', businessGrid).forEach(button => button.onclick = () => openProfile(button.dataset.profile));
  $$('[data-call]', businessGrid).forEach(button => button.onclick = () => showPhoneModal(button.dataset.call));
  $$('[data-enquiry]', businessGrid).forEach(button => button.onclick = () => openEnquiry(button.dataset.enquiry));
  $$('[data-book]', businessGrid).forEach(button => button.onclick = () => openBookingModal(button.dataset.book));
  $$('[data-business]', businessGrid).forEach(card => card.onmouseenter = () => window.dispatchEvent(new CustomEvent('map-highlight', { detail: card.dataset.business })));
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
    window.renderLeafletMap(rows, userCoords || townCenters[chosenTown] || townCenters.Panadura);
  }
  updateHeroSpotlight(rows[0] || businesses[0]);
  motionApi?.animateCards?.('#businessGrid .business-card');
}

function toggleQuickFilter(key, force, rerender = true) {
  quickFilters[key] = typeof force === 'boolean' ? force : !quickFilters[key];
  const btn = $(`[data-qf="${key}"]`);
  if (btn) btn.setAttribute('aria-pressed', String(quickFilters[key]));
  if (rerender) { showAll = false; /* ---------- Bilingual (EN / SI) Language Switcher ---------- */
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
  const heroH1 = $('#heroHeadline');
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderCategories();
  renderBusinesses();
  renderCommunityReviews();
  renderDashboardBookings();
  motionApi?.renderHeroTrustBits?.(trustLabelsForLang());
  if (!profileView.hidden && activeProfileName) {
    const currentBiz = businesses.find(item => item.name === activeProfileName);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}
$$('[data-lang]').forEach(btn => btn.onclick = () => applyLanguage(btn.dataset.lang, true));

applyLanguage(currentLang, false); }
}
$$('[data-qf]').forEach(btn => btn.onclick = () => toggleQuickFilter(btn.dataset.qf));

function updateHeroSpotlight(biz) {
  const card = $('#heroSpotlight');
  if (!card || !biz) return;
  const townName = biz.place.split(' · ')[0];
  card.dataset.spotlight = biz.name;
  card.innerHTML = `<span class="float-badge">${icon('star')} ${esc(biz.rating)}</span><span class="float-copy"><b>${esc(biz.name)}</b><small>${esc(townName)} · ${esc(biz.open)}</small></span><svg class="i float-arrow" aria-hidden="true"><use href="#i-arrow"/></svg>`;
}
$('#heroSpotlight')?.addEventListener('click', () => {
  const name = $('#heroSpotlight').dataset.spotlight || businesses[0]?.name;
  if (name) openProfile(name);
});

function syncSavedBadge() {
  const pill = $('#savedBtn'), count = $('#savedCount');
  if (!pill || !count) return;
  count.textContent = String(saved.size);
  pill.classList.toggle('has-saved', saved.size > 0);
}
$('#savedBtn')?.addEventListener('click', () => {
  const items = businesses.filter(b => saved.has(b.name));
  if (!items.length) {
    openModal('Your saved favourites', 'Tap the heart on any local business to save it here for quick access.');
    return;
  }
  openModal(`Saved favourites (${items.length})`, 'Quick access to the local places you’ve bookmarked.');
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<div class="saved-list">${items.map(b => `<button class="saved-item" data-saved-open="${esc(b.name)}"><span><b>${esc(b.name)}</b><small>${esc(b.category)} · ${esc(b.place.split(' · ')[0])}</small></span>${icon('arrow')}</button>`).join('')}</div>`;
  $$('[data-saved-open]', $('#modalExtra')).forEach(btn => btn.onclick = () => openProfile(btn.dataset.savedOpen));
});
syncSavedBadge();

$$('[data-sort]').forEach(button => button.onclick = () => setSort(button.dataset.sort));
function setSort(mode) {
  sortMode = mode;
  $$('[data-sort]').forEach(b => { b.classList.toggle('selected', b.dataset.sort === mode); b.setAttribute('aria-pressed', String(b.dataset.sort === mode)); });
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
  const heroH1 = $('#heroHeadline');
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderCategories();
  renderBusinesses();
  renderCommunityReviews();
  renderDashboardBookings();
  motionApi?.renderHeroTrustBits?.(trustLabelsForLang());
  if (!profileView.hidden && activeProfileName) {
    const currentBiz = businesses.find(item => item.name === activeProfileName);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}
$$('[data-lang]').forEach(btn => btn.onclick = () => applyLanguage(btn.dataset.lang, true));

applyLanguage(currentLang, false);
}
$$('[data-view]').forEach(button => button.onclick = () => {
  directoryView = button.dataset.view;
  $$('[data-view]').forEach(b => { b.classList.toggle('selected', b === button); b.setAttribute('aria-pressed', String(b === button)); });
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
  const heroH1 = $('#heroHeadline');
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderCategories();
  renderBusinesses();
  renderCommunityReviews();
  renderDashboardBookings();
  motionApi?.renderHeroTrustBits?.(trustLabelsForLang());
  if (!profileView.hidden && activeProfileName) {
    const currentBiz = businesses.find(item => item.name === activeProfileName);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}
$$('[data-lang]').forEach(btn => btn.onclick = () => applyLanguage(btn.dataset.lang, true));

applyLanguage(currentLang, false);
});
$('#moreBtn').onclick = () => { showAll = !showAll; /* ---------- Bilingual (EN / SI) Language Switcher ---------- */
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
  const heroH1 = $('#heroHeadline');
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderCategories();
  renderBusinesses();
  renderCommunityReviews();
  renderDashboardBookings();
  motionApi?.renderHeroTrustBits?.(trustLabelsForLang());
  if (!profileView.hidden && activeProfileName) {
    const currentBiz = businesses.find(item => item.name === activeProfileName);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}
$$('[data-lang]').forEach(btn => btn.onclick = () => applyLanguage(btn.dataset.lang, true));

applyLanguage(currentLang, false); if (!showAll) scrollTo('#businesses'); };

/* ---------- Town ---------- */
function setTown(town, announce = true) {
  townSelect.value = town;
  districtSelect.value = districtOf[town];
  $('#headerTown').textContent = town;
  userCoords = null;
  showAll = false;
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
  const heroH1 = $('#heroHeadline');
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderCategories();
  renderBusinesses();
  renderCommunityReviews();
  renderDashboardBookings();
  motionApi?.renderHeroTrustBits?.(trustLabelsForLang());
  if (!profileView.hidden && activeProfileName) {
    const currentBiz = businesses.find(item => item.name === activeProfileName);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}
$$('[data-lang]').forEach(btn => btn.onclick = () => applyLanguage(btn.dataset.lang, true));

applyLanguage(currentLang, false);
  if (announce) toast(`Showing local favourites around ${town}`);
}
townSelect.onchange = () => setTown(townSelect.value);
districtSelect.onchange = () => setTown(Object.keys(districtOf).find(town => districtOf[town] === districtSelect.value));
$('#locationBtn').onclick = () => { showCustomer(); window.scrollTo({ top: 0 }); townSelect.focus(); toast('Choose your town to explore nearby'); };

/* ---------- Search ---------- */
const searchInput = $('#smartSearch'), suggestionBox = $('#searchSuggestions'), clearButton = $('#clearSearch');
const popularTerms = ['Barber shops', 'Restaurants', 'Haircut and beard trim', 'Pharmacy near Panadura'];
const recentKey = 'kohomada-recent-searches';
const row = (term, iconName, note = '') => `<button class="suggestion-row" data-term="${esc(term)}">${icon(iconName)}<b>${esc(term)}</b><small>${esc(note)}</small></button>`;

function clearSearch() {
  activeQuery = '';
  searchInput.value = '';
  clearButton.hidden = true;
  suggestionBox.hidden = true;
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
  const heroH1 = $('#heroHeadline');
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderCategories();
  renderBusinesses();
  renderCommunityReviews();
  renderDashboardBookings();
  motionApi?.renderHeroTrustBits?.(trustLabelsForLang());
  if (!profileView.hidden && activeProfileName) {
    const currentBiz = businesses.find(item => item.name === activeProfileName);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}
$$('[data-lang]').forEach(btn => btn.onclick = () => applyLanguage(btn.dataset.lang, true));

applyLanguage(currentLang, false);
}
function showSuggestions() {
  const q = searchInput.value.trim().toLowerCase(), recent = readStore(recentKey);
  let html;
  if (!q) {
    html = `<h3>Popular near ${esc(townSelect.value)}</h3>${popularTerms.map(term => row(term, 'trend')).join('')}`;
    if (recent.length) html += `<h3>Recent searches <button id="clearRecent">Clear</button></h3>${recent.slice(0, 3).map(term => row(term, 'clock')).join('')}`;
  } else {
    const words = queryWords(q);
    const matches = businesses.filter(b => words.every(word => `${b.name} ${b.category} ${b.services} ${b.place}`.toLowerCase().includes(word))).slice(0, 4);
    const kinds = [...new Set(businesses.map(b => b.category))].filter(category => category.toLowerCase().includes(q));
    html = kinds.map(category => row(category, 'list', 'Category')).join('') + matches.map(b => row(b.name, 'store', `${b.category}, ${b.place.split(' · ')[0]}`)).join('')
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
  if (town && townCenters[town]) setTown(town, false); else { showAll = false; /* ---------- Bilingual (EN / SI) Language Switcher ---------- */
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
  const heroH1 = $('#heroHeadline');
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderCategories();
  renderBusinesses();
  renderCommunityReviews();
  renderDashboardBookings();
  motionApi?.renderHeroTrustBits?.(trustLabelsForLang());
  if (!profileView.hidden && activeProfileName) {
    const currentBiz = businesses.find(item => item.name === activeProfileName);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}
$$('[data-lang]').forEach(btn => btn.onclick = () => applyLanguage(btn.dataset.lang, true));

applyLanguage(currentLang, false); }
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
$$('[data-quick]').forEach(button => button.onclick = () => submitSearch(button.dataset.quick));
document.addEventListener('click', event => { if (!event.target.closest('.smart-search') && !event.target.closest('.search-suggestions')) suggestionBox.hidden = true; });
$('#useLocation').onclick = () => {
  if (!navigator.geolocation) { toast('Location is not available. Choose your town above.'); return; }
  toast('Checking your location…');
  navigator.geolocation.getCurrentPosition(position => {
    userCoords = [position.coords.latitude, position.coords.longitude];
    $('#headerTown').textContent = 'Near you';
    setSort('near');
    scrollTo('#businesses');
    toast('Sorted by distance from you');
  }, () => toast('Location permission unavailable. Choose a town to explore nearby.'), { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
};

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
function showPhoneModal(name) {
  const b = businesses.find(item => item.name === name);
  if (!b) return;
  const phone = b.phone || '038 224 1900';
  openModal(`Call ${b.name}`, `${b.address || b.place.split(' · ')[0]} · ${b.open}`);
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<div class="profile-facts" style="grid-template-columns:1fr"><div><dt>Phone number</dt><dd>${esc(phone)}</dd></div></div>
    <div style="display:grid;gap:8px;margin-top:12px">
      <a class="btn btn-purple" href="tel:${esc(phone.replace(/\s+/g, ''))}">${icon('phone')} Call ${esc(phone)}</a>
      <a class="btn btn-whatsapp" target="_blank" rel="noopener" href="${whatsappUrl(b)}">${icon('whatsapp')} Chat on WhatsApp</a>
    </div>`;
}

function openEnquiry(name, serviceName = '') {
  const b = businesses.find(item => item.name === name);
  if (!b) return;
  openModal(`Get Best Deal · ${b.name}`, 'Share your requirement to receive a quick quote or callback directly from this business.');
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<form id="enquiryForm" class="registration-form">
    <label>Your name<input name="customer" required maxlength="60" placeholder="e.g. Nimal Silva"></label>
    <label>Mobile / WhatsApp number<input name="phone" required maxlength="20" placeholder="e.g. 077 123 4567"></label>
    <label>What are you looking for?<input name="note" required maxlength="140" value="${esc(serviceName)}" placeholder="e.g. Weekend appointment or price quote"></label>
    <button class="btn btn-purple" type="submit">${icon('quote')} Send enquiry</button></form>`;
  $('#enquiryForm').onsubmit = event => {
    event.preventDefault();
    const data = new FormData(event.target);
    const lead = {
      business: b.name,
      customer: String(data.get('customer')).trim(),
      phone: String(data.get('phone')).trim(),
      note: String(data.get('note')).trim(),
      time: 'Just now'
    };
    writeStore(leadsStoreKey, [lead, ...readStore(leadsStoreKey)].slice(0, 12));
    closeModal();
    toast(`Enquiry sent to ${b.name}!`);
  };
}

/* ---------- Category-Tailored Appointment & Booking System ---------- */
function todayIso(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

function openBookingModal(name, preselectedItem = '') {
  const b = businesses.find(item => item.name === name);
  if (!b) return;
  const cfg = getBookingConfig(b.category) || {
    cta: 'Book appointment',
    title: 'Book an appointment',
    subtitle: 'Choose your preferred date and time slot.',
    slots: ['10:00 am', '12:00 pm', '2:30 pm', '5:00 pm']
  };
  const services = (b.catalogue || []).map(item => item.name);
  const serviceOptions = services.map(s => `<option ${s === preselectedItem ? 'selected' : ''}>${esc(s)}</option>`).join('');
  let customFields = '';

  if (b.category === 'Barber shops') {
    customFields = `
      <label>Grooming service<select name="detail1">${serviceOptions}</select></label>
      <div class="booking-row-2">
        <label>Preferred barber<select name="detail2"><option>Any available</option><option>Kasun (Senior)</option><option>Dinesh (Fade specialist)</option><option>Ruwan</option></select></label>
        <label>Date<input type="date" name="date" required min="${todayIso()}" value="${todayIso()}"></label>
      </div>`;
  } else if (b.category === 'Restaurants') {
    customFields = `
      <div class="booking-row-2">
        <label>Party size<select name="detail1"><option>2 guests</option><option>1 guest</option><option>4 guests</option><option>6 guests</option><option>8+ guests</option></select></label>
        <label>Seating<select name="detail2"><option>Indoor AC</option><option>Outdoor / Garden</option><option>Window table</option><option>Family booth</option></select></label>
      </div>
      <div class="booking-row-2">
        <label>Date<input type="date" name="date" required min="${todayIso()}" value="${todayIso()}"></label>
        <label>Special note (optional)<input name="extra" maxlength="80" placeholder="Birthday, high chair…"></label>
      </div>`;
  } else if (b.category === 'Beauty salons') {
    customFields = `
      <label>Treatment / Service<select name="detail1">${serviceOptions}</select></label>
      <div class="booking-row-2">
        <label>Stylist preference<select name="detail2"><option>Any senior stylist</option><option>Nadeesha</option><option>Hashini</option></select></label>
        <label>Date<input type="date" name="date" required min="${todayIso()}" value="${todayIso()}"></label>
      </div>`;
  } else if (b.category === 'Vehicle services') {
    customFields = `
      <label>Service required<select name="detail1">${serviceOptions}</select></label>
      <div class="booking-row-2">
        <label>Vehicle type<select name="detail2"><option>Car / Sedan</option><option>SUV / Van</option><option>Motorbike</option><option>Three-wheeler</option></select></label>
        <label>Vehicle number<input name="extra" required maxlength="18" placeholder="e.g. WP CAB-1234"></label>
      </div>
      <label>Drop-off date<input type="date" name="date" required min="${todayIso()}" value="${todayIso()}"></label>`;
  } else if (b.category === 'Hotels') {
    customFields = `
      <label>Room type<select name="detail1">${serviceOptions}</select></label>
      <div class="booking-row-2">
        <label>Check-in<input type="date" name="date" required min="${todayIso()}" value="${todayIso(1)}"></label>
        <label>Check-out<input type="date" name="checkout" required min="${todayIso(1)}" value="${todayIso(2)}"></label>
      </div>
      <div class="booking-row-2">
        <label>Guests<select name="detail2"><option>2 adults</option><option>1 adult</option><option>2 adults, 1 child</option><option>4 guests</option></select></label>
        <label>Meal plan<select name="extra"><option>Bed &amp; Breakfast</option><option>Room Only</option><option>Half Board</option></select></label>
      </div>`;
  } else {
    customFields = `
      <label>Session / Option<select name="detail1">${serviceOptions || '<option>Standard appointment</option>'}</select></label>
      <label>Date<input type="date" name="date" required min="${todayIso()}" value="${todayIso()}"></label>`;
  }

  const slotHtml = cfg.slots ? `
    <div>
      <small style="display:block;margin-bottom:6px;font-weight:600;color:var(--ink)">Select time slot</small>
      <div class="slot-picker" role="group" aria-label="Available time slots">
        ${cfg.slots.map((slot, i) => `<button type="button" class="${i === 0 ? 'active' : ''}" data-slot="${esc(slot)}">${esc(slot)}</button>`).join('')}
      </div>
    </div>` : '';

  openModal(`${cfg.title} · ${b.name}`, cfg.subtitle);
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<form id="bookingForm" class="registration-form">
    ${customFields}
    ${slotHtml}
    <div class="booking-row-2">
      <label>Your name<input name="customer" required maxlength="60" placeholder="e.g. Nimal Silva"></label>
      <label>Mobile / WhatsApp<input name="phone" required maxlength="20" placeholder="e.g. 077 123 4567"></label>
    </div>
    <button class="btn btn-purple" type="submit">${icon('calendar')} Send ${esc(cfg.cta.toLowerCase())} request</button>
  </form>`;

  const form = $('#bookingForm');
  let selectedSlot = cfg.slots ? cfg.slots[0] : 'Check-in 2:00 pm';
  $$('[data-slot]', form).forEach(btn => btn.onclick = () => {
    selectedSlot = btn.dataset.slot;
    $$('[data-slot]', form).forEach(el => el.classList.toggle('active', el.dataset.slot === selectedSlot));
  });

  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    const detail1 = String(data.get('detail1') || '').trim();
    const detail2 = String(data.get('detail2') || '').trim();
    const extra = String(data.get('extra') || '').trim();
    const date = String(data.get('date') || todayIso());
    const checkout = String(data.get('checkout') || '');
    const customer = String(data.get('customer') || '').trim();
    const phone = String(data.get('phone') || '').trim();
    const ref = `KH-${Math.floor(1000 + Math.random() * 9000)}`;
    const summaryParts = [detail1, detail2, extra].filter(Boolean);
    const schedule = checkout ? `${date} → ${checkout}` : `${date} · ${selectedSlot}`;

    const booking = {
      ref,
      business: b.name,
      category: b.category,
      town: b.place.split(' · ')[0],
      customer,
      phone,
      schedule,
      summary: summaryParts.join(' · '),
      status: 'Pending confirmation'
    };
    writeStore(bookingsStoreKey, [booking, ...readStore(bookingsStoreKey)].slice(0, 20));
    syncBookingsBadge();
    renderDashboardBookings();

    openModal('Booking request sent', `Your request has been sent to ${b.name}. They will confirm your slot shortly — track live status in Your bookings.`);
    $('#modalOk').hidden = true;
    $('#modalExtra').innerHTML = `<div class="booking-ticket">
      <div class="booking-ticket-head"><b>${esc(b.name)}</b><span class="booking-status status-pending">Pending confirmation · ${esc(ref)}</span></div>
      <dl>
        <div><dt>Schedule</dt><dd>${esc(schedule)}</dd></div>
        <div><dt>Details</dt><dd>${esc(booking.summary)}</dd></div>
        <div><dt>Guest</dt><dd>${esc(customer)} (${esc(phone)})</dd></div>
      </dl>
    </div>
    <div style="display:grid;gap:8px;margin-top:14px">
      <a class="btn btn-whatsapp" target="_blank" rel="noopener" href="${whatsappUrl(b, `Hi ${b.name}, I sent a booking request on Kohomada.lk (Ref: ${ref}) for ${schedule} — ${booking.summary}. Please confirm availability.`)}">${icon('whatsapp')} Follow up on WhatsApp</a>
      <button class="btn btn-white" type="button" id="closeTicketBtn">Done</button>
    </div>`;
    $('#closeTicketBtn').onclick = closeModal;
    toast(`Request ${ref} sent — awaiting business confirmation`);
  };
}

function syncBookingsBadge() {
  const pill = $('#bookingsBtn'), count = $('#bookingsCount');
  if (!pill || !count) return;
  const total = readStore(bookingsStoreKey).length;
  count.textContent = String(total);
  pill.classList.toggle('has-bookings', total > 0);
}

function statusClass(status) {
  if (status === 'Confirmed' || status === 'Completed') return '';
  if (status === 'Declined') return 'status-declined';
  return 'status-pending';
}

function openMyBookingsModal() {
  const list = readStore(bookingsStoreKey);
  if (!list.length) {
    openModal('Your bookings', 'You haven’t requested any appointments yet. Pick a barber, restaurant, salon, vehicle service, or hotel to send a booking request.');
    return;
  }
  openModal(`Your bookings (${list.length})`, 'Track confirmation status from each business or cancel a request.');
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<div class="booking-list">${list.map(item => `<article class="booking-item">
    <div class="booking-item-top"><b>${esc(item.business)}</b><span class="booking-status ${statusClass(item.status)}">${esc(item.status)} · ${esc(item.ref)}</span></div>
    <p>${esc(item.schedule)}</p>
    <p>${esc(item.summary)}</p>
    <div class="booking-item-actions">
      <button type="button" class="btn btn-soft" style="min-height:32px;padding:0 12px" data-book-open="${esc(item.business)}">View business</button>
      <button type="button" class="booking-cancel" data-book-cancel="${esc(item.ref)}">${item.status === 'Pending confirmation' ? 'Cancel request' : 'Remove'}</button>
    </div>
  </article>`).join('')}</div>`;
  $$('[data-book-open]', $('#modalExtra')).forEach(btn => btn.onclick = () => openProfile(btn.dataset.bookOpen));
  $$('[data-book-cancel]', $('#modalExtra')).forEach(btn => btn.onclick = () => {
    const ref = btn.dataset.bookCancel;
    writeStore(bookingsStoreKey, readStore(bookingsStoreKey).filter(b => b.ref !== ref));
    syncBookingsBadge();
    renderDashboardBookings();
    toast(`Booking ${ref} cancelled`);
    openMyBookingsModal();
  });
}
$('#bookingsBtn')?.addEventListener('click', openMyBookingsModal);
syncBookingsBadge();

/* ---------- Business Profile Sub-Page ---------- */
const profileView = $('#profileView'), profileContainer = $('#profileContainer');
let activeProfileName = '', activeProfileTab = 'overview', reviewStarFilter = 'all';

function getReviewsFor(b) {
  const custom = readObjStore(reviewsStoreKey)[b.name] || [];
  const samples = (b.sampleReviews || []).map((r, i) => ({
    id: `${b.name}-sample-${i}`,
    tags: i === 0 ? ['Friendly staff', 'Great quality'] : ['Fair pricing', 'Fast service'],
    helpful: i === 0 ? 4 : 2,
    ...r
  }));
  return [...custom, ...samples];
}

function openProfile(name, tab = 'overview') {
  const b = businesses.find(item => item.name === name);
  if (!b) { openModal(name, 'This fictional demo listing does not have a full profile yet.'); return; }
  closeModal();
  closeMenu();
  if (!customerHome.hidden) savedScroll = window.scrollY;
  activeProfileName = b.name;
  activeProfileTab = tab;
  customerHome.hidden = true;
  dashboardView.hidden = true;
  profileView.hidden = false;
  document.body.classList.remove('in-dashboard');
  renderProfilePage(b);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderProfilePage(b) {
  const town = b.place.split(' · ')[0];
  const isSaved = saved.has(b.name);
  const allReviews = getReviewsFor(b);
  const stats = getBusinessStats(b);
  const totalReviews = stats.reviews;
  const bookCfg = getBookingConfig(b.category);
  const tabHtml = renderProfileTabContent(b, allReviews, stats);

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
          ${b.verified ? `<span class="profile-tag tag-verified">${icon('check')} ${esc(t('kohomadaVerified'))}</span>` : ''}
          <span class="profile-tag tag-rank">#${Number(b.rank)} · ${esc(catLabel(b.category))}</span>
          ${b.years ? `<span class="profile-tag">${Number(b.years)} yrs</span>` : ''}
        </div>
        <h1>${esc(b.name)}</h1>
        <div class="profile-submeta">
          <span class="profile-rating-pill">${icon('star')} ${esc(stats.rating)}</span>
          <span>${totalReviews} ${esc(t('tabReviews'))}</span>
          <span>·</span>
          <span class="biz-open">${esc(b.open)}</span>
          <span>·</span>
          <span><b>${Number(b.score)}</b> ${esc(t('kohomadaScore'))}</span>
        </div>
        <p class="profile-address">${icon('pin')} ${esc(b.address || `${town}, Sri Lanka`)}</p>
        <div class="profile-action-bar">
          ${bookCfg ? `<button class="btn btn-purple" id="profBook">${icon('calendar')} ${esc(bookCfg.cta)}</button>` : ''}
          <button class="btn ${bookCfg ? 'btn-white' : 'btn-purple'}" id="profCall">${icon('phone')} ${esc(b.phone || t('call'))}</button>
          <a class="btn btn-whatsapp" target="_blank" rel="noopener" href="${whatsappUrl(b)}">${icon('whatsapp')} ${esc(t('whatsapp'))}</a>
          <button class="btn btn-white" id="profEnquire">${icon('quote')} ${esc(t('getBestDeal'))}</button>
          <a class="btn btn-white" target="_blank" rel="noopener" href="${directionsUrl(b.coords)}">${icon('route')} ${esc(t('directions'))}</a>
          <button class="btn btn-white" id="profSave" aria-pressed="${isSaved}">${icon('heart')} ${isSaved ? esc(t('saved')) : esc(t('save'))}</button>
          <button class="btn btn-white" id="profShare">${icon('share')} ${esc(t('share'))}</button>
        </div>
      </div>
      <div class="profile-hero-media">${photo(b, 960)}</div>
    </section>

    <nav class="profile-tabs" role="tablist" aria-label="Business sections">
      ${[
        ['overview', t('tabOverview')],
        ['catalogue', `${t('tabServices')} (${(b.catalogue || []).length})`],
        ['photos', `${t('tabPhotos')} (${(b.gallery || [b.img]).length})`],
        ['reviews', `${t('tabReviews')} (${totalReviews})`],
        ['offers', b.offer ? `${t('tabOffers')} (1)` : t('tabOffers')]
      ].map(([id, label]) => `<button role="tab" aria-selected="${activeProfileTab === id}" class="${activeProfileTab === id ? 'tab-active' : ''}" data-ptab="${id}">${label}</button>`).join('')}
    </nav>

    <div class="profile-body">
      <div class="profile-main">${tabHtml}</div>
      <aside class="profile-side">
        <div class="quick-quote-box">
          <h3>${bookCfg ? esc(bookCfg.title) : 'Need a quick price or slot?'}</h3>
          <p>${bookCfg ? esc(bookCfg.subtitle) : `Send a free enquiry to ${esc(b.name)} and get a response via call or WhatsApp.`}</p>
          ${bookCfg
            ? `<button class="btn btn-purple" id="sideBook">${icon('calendar')} ${esc(bookCfg.cta)}</button>`
            : `<button class="btn btn-purple" id="sideEnquire">${icon('quote')} Get Best Deal</button>`}
        </div>
        <div class="profile-panel">
          <h2>Location &amp; map</h2>
          <p>${esc(b.address || town)}</p>
          <div id="profileMap" class="mini-map"></div>
          <a class="btn btn-soft" style="width:100%" target="_blank" rel="noopener" href="${directionsUrl(b.coords)}">${icon('route')} Open in Google Maps</a>
        </div>
      </aside>
    </div>`;

  $('#profileBack').onclick = showCustomer;
  $('#crumbHome').onclick = showCustomer;
  $('#crumbCat').onclick = () => { showCustomer(); setCategory(b.category); scrollTo('#businesses'); };
  $('#profCall').onclick = () => showPhoneModal(b.name);
  $('#profEnquire').onclick = () => openEnquiry(b.name);
  $('#profBook')?.addEventListener('click', () => openBookingModal(b.name));
  $('#sideBook')?.addEventListener('click', () => openBookingModal(b.name));
  $('#sideEnquire')?.addEventListener('click', () => openEnquiry(b.name));
  $('#profSave').onclick = () => {
    saved.has(b.name) ? saved.delete(b.name) : saved.add(b.name);
    writeStore('kohomada-saved', [...saved]);
    syncSavedBadge();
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
  const heroH1 = $('#heroHeadline');
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderCategories();
  renderBusinesses();
  renderCommunityReviews();
  renderDashboardBookings();
  motionApi?.renderHeroTrustBits?.(trustLabelsForLang());
  if (!profileView.hidden && activeProfileName) {
    const currentBiz = businesses.find(item => item.name === activeProfileName);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}
$$('[data-lang]').forEach(btn => btn.onclick = () => applyLanguage(btn.dataset.lang, true));

applyLanguage(currentLang, false);
    renderProfilePage(b);
    toast(saved.has(b.name) ? 'Saved to your local favourites' : 'Removed from your favourites');
  };
  $('#profShare').onclick = () => {
    navigator.clipboard?.writeText(`${b.name} (${b.category}) — ${b.address || town} · ${b.phone || ''}`).catch(() => {});
    toast('Business details copied to share');
  };
  $$('[data-ptab]', profileContainer).forEach(btn => btn.onclick = () => {
    activeProfileTab = btn.dataset.ptab;
    renderProfilePage(b);
  });
  $$('[data-service-enquire]', profileContainer).forEach(btn => btn.onclick = () => {
    if (bookCfg) openBookingModal(b.name, btn.dataset.serviceEnquire);
    else openEnquiry(b.name, btn.dataset.serviceEnquire);
  });
  $('#claimOfferBtn')?.addEventListener('click', () => openEnquiry(b.name, `Claim offer: ${b.offer}`));

  // Review filter pills & helpful voting
  $$('[data-rev-filter]', profileContainer).forEach(btn => btn.onclick = () => {
    reviewStarFilter = btn.dataset.revFilter;
    renderProfilePage(b);
  });
  $$('[data-helpful]', profileContainer).forEach(btn => btn.onclick = () => {
    const id = btn.dataset.helpful;
    const voted = new Set(readStore(helpfulStoreKey));
    voted.has(id) ? voted.delete(id) : voted.add(id);
    writeStore(helpfulStoreKey, [...voted]);
    renderProfilePage(b);
  });

  // Interactive Write a Review form with feedback tags
  const revForm = $('#reviewForm');
  if (revForm) {
    let chosenStars = 5;
    const chosenTags = new Set();
    $$('[data-star-pick]', revForm).forEach(btn => btn.onclick = () => {
      chosenStars = Number(btn.dataset.starPick);
      $$('[data-star-pick]', revForm).forEach(el => el.classList.toggle('active', Number(el.dataset.starPick) === chosenStars));
    });
    $$('[data-tag-pick]', revForm).forEach(btn => btn.onclick = () => {
      const t = btn.dataset.tagPick;
      chosenTags.has(t) ? chosenTags.delete(t) : chosenTags.add(t);
      btn.classList.toggle('active', chosenTags.has(t));
    });
    revForm.onsubmit = event => {
      event.preventDefault();
      const data = new FormData(revForm);
      const author = String(data.get('author')).trim(), text = String(data.get('text')).trim();
      if (!author || !text) return;
      const store = readObjStore(reviewsStoreKey);
      store[b.name] = [{
        id: `${b.name}-${Date.now()}`,
        author,
        rating: chosenStars,
        date: 'Just now',
        text,
        tags: [...chosenTags],
        helpful: 0
      }, ...(store[b.name] || [])];
      writeObjStore(reviewsStoreKey, store);
      reviewStarFilter = 'all';
      renderBusinesses();
      renderCommunityReviews();
      toast('Thanks! Your review & feedback have been posted');
      renderProfilePage(b);
    };
  }

  import('./map.js').then(module => module.renderProfileMap(b)).catch(() => $('#profileMap')?.remove());
}

function renderProfileTabContent(b, allReviews, stats) {
  if (activeProfileTab === 'catalogue') {
    const items = b.catalogue || [];
    const bookable = Boolean(getBookingConfig(b.category));
    return `<section class="profile-panel">
      <h2>Services &amp; price guide</h2>
      <p>Indicative local pricing in LKR. Tap ${bookable ? 'book to reserve a slot' : 'enquire to confirm availability or request a quote'}.</p>
      <div class="catalogue-list">${items.map(item => `<div class="catalogue-row">
        <div><b>${esc(item.name)}</b><small>${esc(item.note)}</small></div>
        <div class="catalogue-price"><strong>${esc(item.price)}</strong><button class="btn btn-soft" data-service-enquire="${esc(item.name)}">${bookable ? 'Book' : 'Enquire'}</button></div>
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
    const avgNum = parseFloat(stats.rating) || 4.8;
    const filledStars = Math.round(avgNum);

    return `<section class="profile-panel">
      <h2>Customer reviews &amp; feedback</h2>
      <div class="review-summary-grid">
        <div class="review-summary-score">
          <strong>${esc(stats.rating)}</strong>
          <div class="review-stars">${'★'.repeat(filledStars)}${'☆'.repeat(5 - filledStars)}</div>
          <small>${stats.reviews} ratings</small>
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

      <form id="reviewForm" class="review-form">
        <h3>Write a review &amp; feedback</h3>
        <div class="star-select" role="group" aria-label="Select star rating">
          ${[5, 4, 3, 2, 1].map(n => `<button type="button" class="${n === 5 ? 'active' : ''}" data-star-pick="${n}">${n} ★</button>`).join('')}
        </div>
        <div>
          <small style="display:block;margin-bottom:6px;color:var(--muted)">What stood out? (optional)</small>
          <div class="tag-picker">${feedbackTagOptions.map(t => `<button type="button" data-tag-pick="${esc(t)}">${esc(t)}</button>`).join('')}</div>
        </div>
        <input name="author" required maxlength="50" placeholder="Your name">
        <textarea name="text" required maxlength="280" placeholder="Share your experience with ${esc(b.name)}…"></textarea>
        <button class="btn btn-purple" type="submit" style="justify-self:start">Post review</button>
      </form>
    </section>`;
  }
  if (activeProfileTab === 'offers') {
    return `<section class="profile-panel">
      <h2>Offers &amp; local deals</h2>
      ${b.offer
        ? `<div class="offer-card"><div><b>${esc(b.offer)}</b><small>Valid for walk-in and Kohomada.lk enquiries · ${esc(b.open)}</small></div><button class="btn btn-purple" id="claimOfferBtn">Claim offer</button></div>`
        : `<p>No active promotional deals listed right now. Use “Get Best Deal” to ask ${esc(b.name)} directly.</p>`}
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
    ${b.offer ? `<div class="offer-card" style="margin-top:20px"><div><b>${esc(b.offer)}</b><small>Active local offer</small></div><button class="btn btn-purple" id="claimOfferBtn">Claim offer</button></div>` : ''}
  </section>`;
}

/* ---------- Free Listing / Registration ---------- */
function openRegistration() {
  const town = townSelect.value;
  let selectedCoords = townCenters[town] || townCenters.Panadura;
  openModal('Free business listing', 'List your business for free on Kohomada.lk. Tap the map to set your location — saved locally in this demo.');
  $('#modalOk').hidden = true;
  const options = [...categories.slice(0, -1).map(([, name]) => name), 'Other services'];
  $('#modalExtra').innerHTML = `<form id="registrationForm" class="registration-form">
    <label>Business name<input name="name" required maxlength="60" placeholder="e.g. Riverside Cafe"></label>
    <label>Category<select name="category">${options.map(name => `<option>${name}</option>`).join('')}</select></label>
    <label>Phone / WhatsApp<input name="phone" required maxlength="20" placeholder="e.g. 077 456 7890"></label>
    <label>Street address<input name="address" required maxlength="80" placeholder="e.g. 24 Main Street, ${esc(town)}"></label>
    <div class="map-pick-label"><b>Map location</b><small id="selectedCoords">Tap the map to move your pin</small></div>
    <div id="registrationMap" class="mini-map"></div>
    <button class="btn btn-purple" type="submit">Publish free listing</button></form>`;
  const form = $('#registrationForm');
  const drawPicker = () => import('./map.js').then(module => module.renderLocationPicker(townCenters[town] || townCenters.Panadura, coords => {
    selectedCoords = coords;
    $('#selectedCoords').textContent = `${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}`;
    drawPicker();
  }, selectedCoords)).catch(() => { $('#registrationMap').textContent = 'Map unavailable. Try again while online.'; });
  drawPicker();
  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form), name = String(data.get('name')).trim(), category = String(data.get('category'));
    const phone = String(data.get('phone')).trim(), address = String(data.get('address')).trim();
    if (!name) return;
    const listing = {
      name, category, rating: 'New', reviews: 0, place: `${town} · 0.3 km`, score: 65,
      rank: businesses.filter(b => b.category === category && b.place.startsWith(town)).length + 1,
      open: 'Open until 8:00 pm', img: 'photo-1517248135467-4c7edcad34c4', accent: '#e5e4da',
      coords: selectedCoords, services: category.toLowerCase(),
      verified: true, years: 1, phone, whatsapp: phone.replace(/\s+/g, '').replace(/^0/, '94'),
      address, payments: ['Cash', 'LankaQR'],
      about: `${name} is a newly listed ${category.toLowerCase()} in ${town}.`,
      catalogue: [{ name: 'Standard Local Service', price: 'On enquiry', note: 'Call or WhatsApp for details' }],
      gallery: ['photo-1517248135467-4c7edcad34c4'],
      sampleReviews: []
    };
    businesses.push(listing);
    writeStore('kohomada-registered-demo-businesses', [...readStore('kohomada-registered-demo-businesses'), listing]);
    activeQuery = '';
    searchInput.value = '';
    clearButton.hidden = true;
    userCoords = null;
    closeModal();
    showCustomer();
    setCategory(categories.some(([, label]) => label === category) ? category : '');
    showAll = true;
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
  const heroH1 = $('#heroHeadline');
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderCategories();
  renderBusinesses();
  renderCommunityReviews();
  renderDashboardBookings();
  motionApi?.renderHeroTrustBits?.(trustLabelsForLang());
  if (!profileView.hidden && activeProfileName) {
    const currentBiz = businesses.find(item => item.name === activeProfileName);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}
$$('[data-lang]').forEach(btn => btn.onclick = () => applyLanguage(btn.dataset.lang, true));

applyLanguage(currentLang, false);
    scrollTo('#businesses');
    toast('Your free demo listing is now live');
  };
}
$('#registerBtn').onclick = openRegistration;
$('#headerFreeList')?.addEventListener('click', openRegistration);

/* ---------- Navigation and dashboard ---------- */
const customerHome = $('#home'), dashboardView = $('#dashboardView'), menuBtn = $('#menuBtn'), mainNav = $('#mainNav');
let savedScroll = 0;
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
}
$$('[data-open-dashboard]').forEach(button => button.onclick = showDashboard);
$('#customerViewBtn').onclick = showCustomer;
menuBtn.onclick = () => menuBtn.setAttribute('aria-expanded', String(mainNav.classList.toggle('open')));
$$('.main-nav a, .brand').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  closeMenu();
  showCustomer();
  const target = link.getAttribute('href');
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
  { ref: 'KH-2048', business: 'Urban Barber Studio', customer: 'Kavinda Jayawardena', phone: '077 512 9084', schedule: `${todayIso()} · 5:00 pm`, summary: 'Skin Fade / Taper Cut · Dinesh (Fade specialist)', status: 'Pending confirmation', sample: true },
  { ref: 'KH-2051', business: 'Urban Barber Studio', customer: 'Ashen Mendis', phone: '071 883 4120', schedule: `${todayIso(1)} · 11:00 am`, summary: 'Full Grooming Package · Kasun (Senior)', status: 'Confirmed', sample: true }
];
const sampleStatusKey = 'kohomada-sample-booking-status';
let activeDashBizName = 'Urban Barber Studio';
function getActiveDashBiz() {
  return businesses.find(b => b.name === activeDashBizName) || businesses[0];
}
function saveBizOverride(biz, patch) {
  Object.assign(biz, patch);
  const all = readObjStore(bizOverridesKey);
  all[biz.name] = { ...(all[biz.name] || {}), ...patch };
  writeObjStore(bizOverridesKey, all);
  renderBusinesses();
  renderCommunityReviews();
  syncDashboard();
}
function populateDashBizSelect() {
  const sel = $('#dashBizSelect');
  if (!sel) return;
  sel.innerHTML = businesses.map(b => `<option value="${esc(b.name)}" ${b.name === activeDashBizName ? 'selected' : ''}>${esc(b.name)}</option>`).join('');
  sel.onchange = () => {
    activeDashBizName = sel.value;
    syncDashboard();
    drawRankChart();
    toast(`Switched dashboard to ${activeDashBizName}`);
  };
}
function syncDashboard() {
  populateDashBizSelect();
  const b = getActiveDashBiz();
  if (!b) return;
  const town = b.place.split(' · ')[0];
  const district = districtOf[town] || 'Sri Lanka';
  const stats = getBusinessStats(b);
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

  const storedBookings = readStore(bookingsStoreKey);
  const storedLeads = readStore(leadsStoreKey);
  $('#dashEnqVal').textContent = String(184 + storedBookings.length + storedLeads.length);

  // Live reviews summary
  const avgNum = parseFloat(stats.rating) || 4.8;
  $('#dashRevScore').textContent = String(stats.rating);
  $('#dashRevStars').style.setProperty('--fill', `${Math.round((avgNum / 5) * 100)}%`);
  $('#dashRevCount').textContent = `Based on ${stats.reviews} reviews`;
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
  const checks = [Boolean(b.phone), Boolean(b.address), Boolean(b.open), Boolean(b.about), Boolean(b.offer), (b.catalogue || []).length >= 2];
  const compPct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  $('#dashCompTitle').textContent = `Your profile is ${compPct}% complete`;
  $('#dashCompBar').style.width = `${compPct}%`;

  // Live active promotion panel
  $('#dashPromoTitle').textContent = b.offer ? 'Live promotion active' : 'No active promotion yet';
  $('#dashPromoBody').textContent = b.offer || 'Share a simple local offer or weekend discount to attract more nearby customers.';

  renderDashboardBookings();
  renderLeads();
}

function openBusinessEditor() {
  const b = getActiveDashBiz();
  if (!b) return;
  let workingCat = [...(b.catalogue || [])];
  const renderEditor = () => {
    openModal(`Edit business · ${b.name}`, 'Changes update your live customer listing and Business Profile page immediately.');
    $('#modalOk').hidden = true;
    $('#modalExtra').innerHTML = `<form id="bizEditForm" class="registration-form">
      <div class="booking-row-2">
        <label>Phone / WhatsApp<input name="phone" required maxlength="22" value="${esc(b.phone || '')}"></label>
        <label>Opening hours<input name="open" required maxlength="40" value="${esc(b.open || '')}"></label>
      </div>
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
      const phone = String(data.get('phone')).trim();
      saveBizOverride(b, {
        phone,
        whatsapp: phone.replace(/\s+/g, '').replace(/^0/, '94'),
        open: String(data.get('open')).trim(),
        address: String(data.get('address')).trim(),
        about: String(data.get('about')).trim(),
        catalogue: workingCat
      });
      closeModal();
      toast('Business profile updated live!');
    };
  };
  renderEditor();
}

function openPromotionsManager() {
  const b = getActiveDashBiz();
  if (!b) return;
  openModal(`Promotions · ${b.name}`, 'Publish a local deal or discount. It appears on your directory card and Offers tab immediately.');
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
    toast(offer ? 'Promotion is now live!' : 'Promotion cleared');
  };
  $('#clearPromoBtn')?.addEventListener('click', () => {
    saveBizOverride(b, { offer: '' });
    closeModal();
    toast('Promotion removed');
  });
}

function updateBookingStatus(ref, newStatus) {
  const stored = readStore(bookingsStoreKey);
  const idx = stored.findIndex(item => item.ref === ref);
  if (idx >= 0) {
    stored[idx] = { ...stored[idx], status: newStatus };
    writeStore(bookingsStoreKey, stored);
  } else {
    const map = readObjStore(sampleStatusKey);
    map[ref] = newStatus;
    writeObjStore(sampleStatusKey, map);
  }
  renderDashboardBookings();
  toast(newStatus === 'Confirmed' ? `Booking ${ref} confirmed` : newStatus === 'Completed' ? `Booking ${ref} marked completed` : `Booking ${ref} declined`);
}
function renderDashboardBookings() {
  const box = $('#dashBookingsList'), badge = $('#dashBookingsCount'), navBadge = $('#dashBookNavBadge');
  if (!box) return;
  const sampleOverrides = readObjStore(sampleStatusKey);
  const samples = sampleBookings.map(s => ({ ...s, status: sampleOverrides[s.ref] || s.status }));
  const all = [...readStore(bookingsStoreKey), ...samples];
  const pendingCount = all.filter(b => b.status === 'Pending confirmation').length;
  if (badge) badge.textContent = pendingCount ? `${pendingCount} pending · ${all.length} total` : `${all.length} ${all.length === 1 ? 'booking' : 'bookings'}`;
  if (navBadge) navBadge.textContent = String(pendingCount);
  box.innerHTML = all.map(b => `<div class="lead-row">
    <div>
      <b>${esc(b.customer)} · ${esc(b.phone)}</b>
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
  { id: 'lead-1', business: 'Urban Barber Studio', customer: 'Chamara Wijesinghe', phone: '077 812 3409', note: 'Looking for a Saturday 10 am skin fade + beard trim slot.', time: '2 hrs ago' },
  { id: 'lead-2', business: 'Urban Barber Studio', customer: 'Sahan Perera', phone: '071 440 9281', note: 'Enquiring about groom grooming package pricing.', time: 'Yesterday' }
];
function renderLeads() {
  const box = $('#leadsList'), badge = $('#leadsCount');
  if (!box) return;
  const contacted = new Set(readStore(contactedLeadsKey));
  const leads = [...readStore(leadsStoreKey).map((l, i) => ({ id: `user-lead-${i}-${l.phone}`, ...l })), ...sampleLeads];
  if (badge) badge.textContent = `${leads.length} ${leads.length === 1 ? 'lead' : 'leads'}`;
  box.innerHTML = leads.map(l => {
    const isDone = contacted.has(l.id);
    const waNum = l.phone.replace(/\s+/g, '').replace(/^0/, '94');
    return `<div class="lead-row">
      <div><b>${esc(l.customer)} · ${esc(l.phone)}</b><p>${esc(l.note)} <small style="color:var(--muted)">(${esc(l.business)})</small></p></div>
      <div style="text-align:right">
        <small>${esc(l.time)}</small>
        <div class="lead-actions">
          <a class="btn btn-whatsapp" target="_blank" rel="noopener" href="https://wa.me/${esc(waNum)}?text=${encodeURIComponent(`Hi ${l.customer}, thanks for enquiring with ${l.business} on Kohomada.lk!`)}">WhatsApp</a>
          <button type="button" class="btn ${isDone ? 'btn-soft' : 'btn-white'}" data-lead-done="${esc(l.id)}">${isDone ? '✓ Contacted' : 'Mark contacted'}</button>
        </div>
      </div>
    </div>`;
  }).join('');
  $$('[data-lead-done]', box).forEach(btn => btn.onclick = () => {
    const id = btn.dataset.leadDone;
    const set = new Set(readStore(contactedLeadsKey));
    set.has(id) ? set.delete(id) : set.add(id);
    writeStore(contactedLeadsKey, [...set]);
    renderLeads();
  });
}
const reviewsNote = () => openDashboardReviews();
function openDashboardReviews() {
  const b = getActiveDashBiz();
  const all = getReviewsFor(b);
  const replies = readObjStore(repliesStoreKey);
  openModal(`Customer reviews · ${b.name}`, 'Read customer feedback and reply as the business owner. Replies appear live on your public profile.');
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
    toast('Owner reply published!');
    openDashboardReviews();
  });
}

/* ---------- Homepage Community Reviews & Platform Feedback ---------- */
function renderCommunityReviews() {
  const grid = $('#communityGrid');
  if (!grid) return;
  const userStore = readObjStore(reviewsStoreKey);
  const recent = [];
  Object.entries(userStore).forEach(([bizName, list]) => {
    list.forEach(r => recent.push({ ...r, bizName }));
  });
  businesses.slice(0, 3).forEach(b => {
    const first = getReviewsFor(b)[0];
    if (first && !recent.some(item => item.id === first.id)) recent.push({ ...first, bizName: b.name });
  });
  grid.innerHTML = recent.slice(0, 3).map(r => `<article class="community-card">
    <div class="review-item-head"><b>${esc(r.author)}</b><small>${esc(r.date)}</small></div>
    <div class="review-stars" aria-label="${r.rating} out of 5 stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
    <p>“${esc(r.text)}”</p>
    ${r.tags?.length ? `<div class="review-tags" style="margin:0 0 12px">${r.tags.slice(0, 2).map(t => `<span class="review-tag">${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="community-biz"><button type="button" data-comm-open="${esc(r.bizName)}">${esc(r.bizName)}</button><small>View reviews →</small></div>
  </article>`).join('');
  $$('[data-comm-open]', grid).forEach(btn => btn.onclick = () => openProfile(btn.dataset.commOpen, 'reviews'));
  motionApi?.bindSpotlightCards?.($$('.community-card', grid));
}

function openQuickRateModal() {
  openModal('Rate a local business', 'Pick any business on Kohomada.lk and share your review with the neighbourhood.');
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<form id="quickRateForm" class="registration-form">
    <label>Select business<select name="biz">${businesses.map(b => `<option value="${esc(b.name)}">${esc(b.name)} (${esc(b.place.split(' · ')[0])})</option>`).join('')}</select></label>
    <div class="star-select" role="group" aria-label="Select star rating">
      ${[5, 4, 3, 2, 1].map(n => `<button type="button" class="${n === 5 ? 'active' : ''}" data-qstar="${n}">${n} ★</button>`).join('')}
    </div>
    <div class="tag-picker">${feedbackTagOptions.map(t => `<button type="button" data-qtag="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <label>Your name<input name="author" required maxlength="50" placeholder="e.g. Tharindu Perera"></label>
    <label>Your feedback<input name="text" required maxlength="240" placeholder="Tell neighbours what you liked or what could improve"></label>
    <button class="btn btn-purple" type="submit">Submit review</button>
  </form>`;
  let stars = 5;
  const tags = new Set();
  const form = $('#quickRateForm');
  $$('[data-qstar]', form).forEach(btn => btn.onclick = () => {
    stars = Number(btn.dataset.qstar);
    $$('[data-qstar]', form).forEach(el => el.classList.toggle('active', Number(el.dataset.qstar) === stars));
  });
  $$('[data-qtag]', form).forEach(btn => btn.onclick = () => {
    const t = btn.dataset.qtag;
    tags.has(t) ? tags.delete(t) : tags.add(t);
    btn.classList.toggle('active', tags.has(t));
  });
  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    const bizName = String(data.get('biz')), author = String(data.get('author')).trim(), text = String(data.get('text')).trim();
    if (!author || !text) return;
    const store = readObjStore(reviewsStoreKey);
    store[bizName] = [{ id: `${bizName}-${Date.now()}`, author, rating: stars, date: 'Just now', text, tags: [...tags], helpful: 0 }, ...(store[bizName] || [])];
    writeObjStore(reviewsStoreKey, store);
    closeModal();
    renderBusinesses();
    renderCommunityReviews();
    toast(`Review published for ${bizName}!`);
  };
}

function openSiteFeedbackModal() {
  openModal('Share Kohomada.lk feedback', 'Help us improve local discovery in Sri Lanka. Tell us what you love or what feature you want next.');
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<form id="siteFeedbackForm" class="registration-form">
    <label>Feedback type<select name="topic"><option>General experience</option><option>Suggest a feature</option><option>Report a listing issue</option><option>Add my town</option></select></label>
    <label>Your name (optional)<input name="name" maxlength="50" placeholder="Your name"></label>
    <label>Your message<input name="message" required maxlength="240" placeholder="Share your thoughts with the Kohomada.lk team…"></label>
    <button class="btn btn-purple" type="submit">Send feedback</button>
  </form>`;
  $('#siteFeedbackForm').onsubmit = event => {
    event.preventDefault();
    const data = new FormData(event.target);
    writeStore(siteFeedbackKey, [{
      topic: String(data.get('topic')),
      name: String(data.get('name')).trim() || 'Anonymous',
      message: String(data.get('message')).trim(),
      time: 'Just now'
    }, ...readStore(siteFeedbackKey)].slice(0, 20));
    closeModal();
    toast('Thank you for your feedback!');
  };
}

$('#quickRateBiz')?.addEventListener('click', openQuickRateModal);
$('#openSiteFeedback')?.addEventListener('click', openSiteFeedbackModal);
$('#floatSupport')?.addEventListener('click', openSiteFeedbackModal);
$('#floatWhatsapp')?.addEventListener('click', () => toast('WhatsApp support: +94 77 000 4173 (Demo)'));
$('#refreshTips').onclick = () => { syncDashboard(); toast('Dashboard data refreshed'); };
$('#tipAction').onclick = openPromotionsManager;
$('#openPublicProfile')?.addEventListener('click', () => openProfile(getActiveDashBiz().name));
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
  const heroH1 = $('#heroHeadline');
  if (heroH1) heroH1.innerHTML = t('heroTitleHtml');
  if (searchInput) searchInput.placeholder = t('searchPlaceholder');
  $('#dashGreeting').textContent = hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  renderCategories();
  renderBusinesses();
  renderCommunityReviews();
  renderDashboardBookings();
  motionApi?.renderHeroTrustBits?.(trustLabelsForLang());
  if (!profileView.hidden && activeProfileName) {
    const currentBiz = businesses.find(item => item.name === activeProfileName);
    if (currentBiz) renderProfilePage(currentBiz);
  }
  if (announce) toast(currentLang === 'si' ? 'භාෂාව සිංහල වෙත මාරු කරන ලදී' : 'Switched language to English');
}
$$('[data-lang]').forEach(btn => btn.onclick = () => applyLanguage(btn.dataset.lang, true));

applyLanguage(currentLang, false);
