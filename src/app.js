import { businesses } from './data.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = name => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const art = name => `<svg class="art" aria-hidden="true"><use href="#c-${name}"/></svg>`;
const readStore = key => { try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
const writeStore = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is unavailable, keep going */ } };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const scrollTo = (target, block = 'start') => $(target)?.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block });

import('./map.js')
  .then(module => { window.renderLeafletMap = module.renderLeafletMap; window.dispatchEvent(new Event('leaflet-ready')); })
  .catch(error => { console.warn('React Leaflet could not load', error); window.dispatchEvent(new Event('leaflet-failed')); });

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
businesses.push(...readStore('kohomada-registered-demo-businesses'));

const categoryGrid = $('#categoryGrid'), businessGrid = $('#businessGrid'), townSelect = $('#townSelect'), districtSelect = $('#districtSelect');
const saved = new Set(readStore('kohomada-saved'));
let activeCategory = '', sortMode = 'top', activeQuery = '', directoryView = 'list', userCoords = null, selectedBusiness = '', showAll = false;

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
categoryGrid.innerHTML = categories.map(([key, name, count]) => `<button class="category-card" data-category="${name}" aria-pressed="false">${art(key)}<b>${name}</b><small>${count}</small></button>`).join('');
$$('[data-category]').forEach(button => button.onclick = () => {
  setCategory(activeCategory === button.dataset.category ? '' : button.dataset.category);
  scrollTo('#businesses');
});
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
const listedKm = business => parseFloat(business.place.split('· ')[1]);
const directionsUrl = coords => `https://www.google.com/maps/dir/?api=1&destination=${Number(coords[0])},${Number(coords[1])}`;
const photo = (business, width) => `<div class="photo">${art(artFor(business.category))}<img loading="lazy" src="https://images.unsplash.com/${esc(business.img)}?auto=format&fit=crop&w=${width}&q=78" alt="" onerror="this.remove()"></div>`;

function businessCard(b) {
  const isSaved = saved.has(b.name), town = b.place.split(' · ')[0];
  const km = b.distance == null ? b.place.split(' · ')[1] : `${b.distance.toFixed(1)} km`;
  return `<article class="business-card ${selectedBusiness === b.name ? 'card-selected' : ''}" data-business="${esc(b.name)}">
    <div class="business-image">${photo(b, 780)}
      <span class="rank-badge"><b>#${Number(b.rank)}</b> in ${esc(b.category)}</span>
      <button class="save-button ${isSaved ? 'saved' : ''}" aria-label="Save ${esc(b.name)}" aria-pressed="${isSaved}" data-save="${esc(b.name)}">${icon('heart')}</button>
    </div>
    <div class="biz-topline"><h3>${esc(b.name)}</h3><span class="biz-rating">${icon('star')}<b>${esc(b.rating)}</b> (${Number(b.reviews)})</span></div>
    <p class="biz-meta">${esc(town)}, ${esc(km)} <span class="biz-open">${esc(b.open)}</span></p>
    <div class="biz-bottom"><span class="score"><b>${Number(b.score)}</b> Kohomada score</span>
      <a class="icon-btn" aria-label="Directions to ${esc(b.name)}" title="Directions" target="_blank" rel="noopener" href="${directionsUrl(b.coords)}">${icon('route')}</a>
      <button class="btn btn-soft" data-profile="${esc(b.name)}">View profile</button></div>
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
      && words.every(word => haystack.includes(word));
  });
  if (userCoords) rows = rows.map(b => ({ ...b, distance: distanceKm(userCoords, b.coords) }));
  rows.sort(sortMode === 'near' ? (a, b) => (a.distance ?? listedKm(a)) - (b.distance ?? listedKm(b)) : (a, b) => a.rank - b.rank);

  const visible = showAll || directoryView !== 'list' ? rows : rows.slice(0, PAGE);
  businessGrid.innerHTML = visible.map(businessCard).join('')
    || `<div class="no-results">${art('more')}<h3>No local matches yet</h3><p>Try another service or town.</p><button class="btn btn-purple" id="resetFilters">Clear filters</button></div>`;

  $('#directoryTown').textContent = chosenTown || 'your area';
  $('#resultCount').textContent = `${rows.length} ${rows.length === 1 ? 'place' : 'places'}`;
  $('#activeFilters').innerHTML = [activeCategory && ['category', activeCategory], activeQuery && ['query', `“${activeQuery}”`]].filter(Boolean)
    .map(([key, label]) => `<button class="filter-chip" data-clear="${key}" aria-label="Remove filter ${esc(label)}">${esc(label)}${icon('close')}</button>`).join('');
  $$('[data-clear]').forEach(chip => chip.onclick = () => chip.dataset.clear === 'category' ? setCategory('') : clearSearch());
  const more = $('#moreBtn');
  more.parentElement.hidden = rows.length <= PAGE || directoryView !== 'list';
  more.textContent = showAll ? 'Show fewer places' : `Show all ${rows.length} places`;

  $$('[data-save]', businessGrid).forEach(button => button.onclick = () => {
    const name = button.dataset.save;
    saved.has(name) ? saved.delete(name) : saved.add(name);
    writeStore('kohomada-saved', [...saved]);
    button.classList.toggle('saved', saved.has(name));
    button.setAttribute('aria-pressed', String(saved.has(name)));
    toast(saved.has(name) ? 'Saved to your local favourites' : 'Removed from your favourites');
  });
  $$('[data-profile]', businessGrid).forEach(button => button.onclick = () => openProfile(button.dataset.profile));
  $$('[data-business]', businessGrid).forEach(card => card.onmouseenter = () => window.dispatchEvent(new CustomEvent('map-highlight', { detail: card.dataset.business })));
  $('#resetFilters')?.addEventListener('click', () => { activeCategory = ''; setCategory(''); clearSearch(); });

  const layout = $('#directoryLayout');
  layout.classList.toggle('map-only', directoryView === 'map');
  layout.classList.toggle('split-view', directoryView === 'split');
  $('#mapShell').hidden = directoryView === 'list';
  if (window.renderLeafletMap && directoryView !== 'list') {
    $('#mapShell').classList.remove('map-unavailable');
    window.renderLeafletMap(rows, userCoords || townCenters[chosenTown] || townCenters.Panadura);
  }
}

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
function setTown(town, announce = true) {
  townSelect.value = town;
  districtSelect.value = districtOf[town];
  $('#headerTown').textContent = town;
  userCoords = null;
  showAll = false;
  renderBusinesses();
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
  renderBusinesses();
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

/* ---------- Business profile ---------- */
function openProfile(name) {
  const b = businesses.find(item => item.name === name);
  if (!b) { openModal(name, 'This fictional demo listing does not have a full profile yet.'); return; }
  openModal(name, `${b.category} in ${b.place.split(' · ')[0]}. Fictional demo listing.`);
  $('#modalMedia').innerHTML = photo(b, 900);
  $('#modalOk').hidden = true;
  $('#modalExtra').innerHTML = `<dl class="profile-facts"><div><dt>Rating</dt><dd>${esc(b.rating)} <small>(${Number(b.reviews)})</small></dd></div><div><dt>Local rank</dt><dd>#${Number(b.rank)}</dd></div><div><dt>Score</dt><dd>${Number(b.score)}</dd></div></dl>
    <p class="biz-open">${esc(b.open)}</p>
    <div id="profileMap" class="mini-map"></div>
    <a class="btn btn-purple" target="_blank" rel="noopener" href="${directionsUrl(b.coords)}">${icon('route')} Directions in Google Maps</a>`;
  import('./map.js').then(module => module.renderProfileMap(b)).catch(() => $('#profileMap')?.remove());
}

/* ---------- Registration ---------- */
function openRegistration() {
  const town = townSelect.value;
  let selectedCoords = townCenters[town] || townCenters.Panadura;
  openModal('List your local business', 'Fill in the basics, then tap the map to set an illustrative location. Your demo listing stays in this browser.');
  $('#modalOk').hidden = true;
  const options = [...categories.slice(0, -1).map(([, name]) => name), 'Other services'];
  $('#modalExtra').innerHTML = `<form id="registrationForm" class="registration-form">
    <label>Business name<input name="name" required maxlength="60" placeholder="e.g. Riverside Cafe"></label>
    <label>Category<select name="category">${options.map(name => `<option>${name}</option>`).join('')}</select></label>
    <div class="map-pick-label"><b>Map location</b><small id="selectedCoords">Tap the map to move your pin</small></div>
    <div id="registrationMap" class="mini-map"></div>
    <button class="btn btn-purple" type="submit">Add demo listing</button></form>`;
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
    if (!name) return;
    const listing = { name, category, rating: 'New', reviews: 0, place: `${town} · 0.3 km`, score: 60, rank: businesses.filter(b => b.category === category && b.place.startsWith(town)).length + 1, open: 'Hours to be added', img: 'photo-1517248135467-4c7edcad34c4', accent: '#e5e4da', coords: selectedCoords, services: category.toLowerCase() };
    businesses.push(listing);
    writeStore('kohomada-registered-demo-businesses', [...readStore('kohomada-registered-demo-businesses'), listing]);
    activeQuery = '';
    searchInput.value = '';
    clearButton.hidden = true;
    userCoords = null;
    closeModal();
    setCategory(categories.some(([, label]) => label === category) ? category : '');
    showAll = true;
    renderBusinesses();
    scrollTo('#businesses');
    toast('Your fictional demo listing was added');
  };
}
$('#registerBtn').onclick = openRegistration;

/* ---------- Navigation and dashboard ---------- */
const customerHome = $('#home'), dashboardView = $('#dashboardView'), menuBtn = $('#menuBtn'), mainNav = $('#mainNav');
let savedScroll = 0;
function closeMenu() { mainNav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
function showDashboard() {
  closeMenu();
  if (!dashboardView.hidden) return;
  savedScroll = window.scrollY;
  customerHome.hidden = true;
  dashboardView.hidden = false;
  document.body.classList.add('in-dashboard');
  window.scrollTo({ top: 0, behavior: 'instant' });
  renderTasks();
  drawRankChart();
}
function showCustomer() {
  if (dashboardView.hidden) return;
  dashboardView.hidden = true;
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
const reviewsNote = () => openModal('Customer reviews', 'Review activity is simulated in this demo. Urban Barber Studio currently shows an average rating of 4.5 from 128 sample reviews.');
$('#refreshTips').onclick = () => toast('Your weekly ideas are up to date');
$('#tipAction').onclick = () => scrollTo('#dash-assistant', 'center');
$('#reviewsAction').onclick = reviewsNote;
$('#completeProfile').onclick = () => openModal('Profile completeness', 'Add service details, opening hours, and a few recent photos to make this demo profile more complete.');
$$('.dash-nav a').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  const target = link.getAttribute('href');
  if (target === '#dash-promos') { openModal('Promotions', 'Create a weekend offer or share a local seasonal promotion. This dashboard preview uses sample activity.'); return; }
  if (target === '#dash-profile') { openModal('My business', 'Urban Barber Studio is a fictional sample listing based in Panadura.'); return; }
  $$('.dash-nav a').forEach(item => item.classList.toggle('dash-active', item === link));
  if (target === '#dash-overview') window.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); else scrollTo(target, 'center');
}));

renderBusinesses();
