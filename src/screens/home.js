// The home page: hero search, top discounts, service banners, the business directory and testimonials.
import { DEFAULT_TOWN, TOWN_CENTERS } from '../../config/locations';
import { FEATURED_SLUGS, findCategory } from '../../config/categories';
import { categoriesForWord, namedCategory, queryWords } from '../../lib/search';
import { $, $$, calm, catLabel, debounce, esc, fill, getJson, icon, onLanguage, readStore, scrollTo, t, toast, toQuery, writeStore } from '../core.js';
import { showTownHero } from '../hero.js';
import { businessCard, photo, toListing } from '../listings.js';
import { heroSlugs, onPlace, openLocationPicker, place, placeReady, placesReady, setPlace } from '../location.js';
import { createResults, showChips } from '../results.js';
import { addSamples } from '../sample-listings.js';
import { applyTown, press } from '../search.js';
import { isOpen, markSection } from '../views.js';

export default function start({ register, openProfile }) {
  startDirectory({ register });
  startPlace();
  startOffers();
  startServices();
  startTestimonials();
  startSearch({ openProfile });
}

/* ---------- Town ---------- */
function startPlace() {
  $('#pickOnMap').onclick = () => toast(t('mapPickerSoon'));
  const draw = () => {
    const name = place.town || place.district;
    $('#townWelcomeStrip').hidden = !name;
    $('#townWelcomeName').textContent = name;
    $('#townWelcomeSub').textContent = fill(place.town ? 'welcomeTown' : 'welcomeDistrict', place);
  };
  const showPhotos = () => showTownHero(heroSlugs.get(place.town));
  onLanguage(draw);
  onPlace(() => { draw(); showPhotos(); });
  placesReady.then(() => { draw(); showPhotos(); });
}

/* ---------- Directory ---------- */
const filters = { q: '', open: '', offers: '', sort: '' };
let changeDirectory = () => {};
function startDirectory({ register }) {
  const layout = $('#directoryLayout'), mapShell = $('#mapShell'), pills = $$('[data-filter]'), sorts = $$('[data-sort]'), views = $$('[data-view]');
  let view = 'list', selected = '';
  const results = createResults({
    grid: $('#businessGrid'), more: $('#moreBtn'), path: '/api/businesses', list: 'businesses',
    query: () => ({ ...place, ...filters, limit: 8 }),
    card: record => businessCard(toListing(record)),
    drawn({ items, answer }) {
      const samples = addSamples($('#businessGrid'), { items, answer }, place, filters); // demo only
      $('#directoryTown').textContent = place.town || place.district || t('yourArea');
      $('#resultCount').textContent = answer ? fill(answer.total === 1 ? 'countOne' : 'countMany', { count: answer.total, place: place.town || place.district || t('locAll') }) + samples : '';
      showChips([[filters.q && `“${filters.q}”`, () => changeDirectory({ q: '' })], [place.town || place.district, () => setPlace('', '')]]);
      drawMap();
    },
    empty({ available }) {
      const list = [t('listBizBtn'), () => register()], move = [t('changeLocation'), openLocationPicker];
      if (!available) return { title: t('emptyTitle'), text: t('emptyAll'), actions: [list] };
      return filters.q || filters.open || filters.offers
        ? { title: t('noMatchesTitle'), text: t('noMatchesSub'), actions: [[t('clearFilters'), () => changeDirectory({ q: '', open: '', offers: '' })], move] }
        : { title: t('emptyTitle'), text: t('emptyPlaceAll'), actions: [move, [t('locShowAll'), () => setPlace('', '')], list] };
    },
  });

  function drawMap() {
    layout.classList.toggle('map-only', view === 'map');
    layout.classList.toggle('split-view', view === 'split');
    mapShell.hidden = view === 'list';
    if (view === 'list') return;
    import('../map.js').then(module => {
      mapShell.classList.remove('map-unavailable');
      const pinned = results.items().map(toListing).filter(b => b.coords);
      $('#mapNote').hidden = pinned.length > 0;
      module.renderLeafletMap(pinned, TOWN_CENTERS[place.town] ?? TOWN_CENTERS[DEFAULT_TOWN]);
    }).catch(() => mapShell.classList.add('map-unavailable'));
  }
  const drawControls = () => {
    pills.forEach(button => button.setAttribute('aria-pressed', String(Boolean(filters[button.dataset.filter]))));
    sorts.forEach(button => button.classList.toggle('selected', button.dataset.sort === filters.sort));
    press(sorts, button => button.dataset.sort === filters.sort);
    views.forEach(button => button.classList.toggle('selected', button.dataset.view === view));
    press(views, button => button.dataset.view === view);
  };
  changeDirectory = next => {
    Object.assign(filters, next);
    if ('q' in next) { $('#smartSearch').value = filters.q; $('#clearSearch').hidden = !filters.q; }
    drawControls();
    return results.load();
  };
  pills.forEach(button => button.onclick = () => changeDirectory({ [button.dataset.filter]: filters[button.dataset.filter] ? '' : '1' }));
  sorts.forEach(button => button.onclick = () => changeDirectory({ sort: button.dataset.sort }));
  views.forEach(button => button.onclick = () => { view = button.dataset.view; drawControls(); drawMap(); });

  window.addEventListener('map-select', event => {
    selected = event.detail;
    $$('[data-business]').forEach(card => card.classList.toggle('card-selected', card.dataset.business === selected));
    if (view === 'split') $(`[data-business="${CSS.escape(selected)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  $('#businessGrid').addEventListener('mouseover', event => {
    const card = event.target.closest('[data-business]');
    if (card && view !== 'list') window.dispatchEvent(new CustomEvent('map-highlight', { detail: card.dataset.business }));
  });
  onPlace(() => changeDirectory({}));
  window.addEventListener('listings-changed', () => changeDirectory({}));
  onLanguage(results.draw);
  drawControls();
  // The sections above get their height from the server, so a link to a section settles after the first results.
  placeReady.then(() => changeDirectory({})).then(() => {
    if (!location.hash || !isOpen('home')) return;
    markSection();
    $(location.hash)?.scrollIntoView();
  });
}

/* ---------- Search ---------- */
function startSearch({ openProfile }) {
  const input = $('#smartSearch'), box = $('#searchSuggestions'), clear = $('#clearSearch');
  const ideas = ['Barber shops', 'Restaurants', 'Pharmacies', 'Tuition'], recentKey = 'kohomada-recent-searches';
  let request = null;
  const row = (attribute, value, label, iconName, note = '') => `<button type="button" class="suggestion-row" data-${attribute}="${esc(value)}">${icon(iconName)}<b>${esc(label)}</b><small>${esc(note)}</small></button>`;

  function show(html) {
    box.innerHTML = html;
    box.hidden = false;
    $$('[data-term]', box).forEach(button => button.onclick = () => submit(button.dataset.term));
    $$('[data-open]', box).forEach(button => button.onclick = () => { box.hidden = true; openProfile(button.dataset.open); });
    $('#clearRecent')?.addEventListener('click', event => { event.stopPropagation(); writeStore(recentKey, []); suggest(); });
  }
  const categoryRows = query => queryWords(query).flatMap(categoriesForWord).filter((category, i, all) => all.indexOf(category) === i).slice(0, 3)
    .map(({ name }) => row('term', name, catLabel(name), 'list', t('rfCategory'))).join('');
  const find = debounce(async query => {
    request = new AbortController();
    const { signal } = request;
    try {
      const { businesses } = await getJson(`/api/businesses?${toQuery({ q: query, limit: 4 })}`, signal);
      if (signal.aborted || document.activeElement !== input) return;
      show(categoryRows(query) + businesses.map(b => row('open', b.id, b.name, 'store', `${catLabel(b.category)}, ${b.town}`)).join('') || `<p>${esc(t('suggestNone'))}</p>`);
    } catch { /* the search itself still works, and says so when it cannot */ }
  }, 250);
  function suggest() {
    const query = input.value.trim(), recent = readStore(recentKey);
    request?.abort();
    find.cancel();
    if (!query) {
      show(`<h3>${esc(t('tryIdeas'))}</h3>${ideas.map(name => row('term', name, catLabel(name), 'list')).join('')}`
        + (recent.length ? `<h3>${esc(t('recentSearches'))} <button type="button" id="clearRecent">${esc(t('clear'))}</button></h3>${recent.slice(0, 3).map(term => row('term', term, term, 'clock')).join('')}` : ''));
      return;
    }
    const rows = categoryRows(query);
    if (rows) show(rows);
    find(query);
  }

  /** A category by name opens its own page. Everything else is looked up in the directory below. */
  function submit(value = input.value) {
    const query = value.trim();
    box.hidden = true;
    request?.abort();
    find.cancel();
    if (query) writeStore(recentKey, [query, ...readStore(recentKey).filter(term => term.toLowerCase() !== query.toLowerCase())].slice(0, 5));
    const rest = applyTown(query), category = namedCategory(rest);
    if (category) { location.assign(`/categories/${category.slug}`); return; }
    changeDirectory({ q: rest });
    scrollTo('#businesses');
  }
  input.addEventListener('focus', suggest);
  input.addEventListener('input', () => { clear.hidden = !input.value; suggest(); });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); submit(); }
    if (event.key === 'Escape') box.hidden = true;
  });
  $('.smart-search-wrap').addEventListener('focusout', event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) box.hidden = true; });
  document.addEventListener('click', event => { if (!event.target.closest('.smart-search, .search-suggestions')) box.hidden = true; });
  $('#searchSubmit').onclick = () => submit();
  clear.onclick = () => { changeDirectory({ q: '' }); input.focus(); };
}

/* ---------- Carousels ---------- */
/** Moves a sideways list by one item, or by `perView` items at once. `loop` goes from the end back to the start. */
function carousel({ rail, previous, next, changed, loop = false, perView = () => 1 }) {
  const end = () => rail.scrollWidth - rail.clientWidth;
  function starts() {
    const step = perView(), last = end();
    return [...rail.children].filter((item, i) => i % step === 0).map(item => Math.min(item.offsetLeft - rail.children[0].offsetLeft, last));
  }
  const current = () => starts().reduce((best, left, i, all) => Math.abs(left - rail.scrollLeft) < Math.abs(all[best] - rail.scrollLeft) ? i : best, 0);
  function sync() {
    if (!loop) { previous.disabled = rail.scrollLeft < 4; next.disabled = rail.scrollLeft > end() - 4; }
    changed?.(current(), starts().length);
  }
  function go(index) {
    const all = starts(), count = all.length;
    if (!count) return;
    rail.scrollTo({ left: all[loop ? (index + count) % count : Math.max(0, Math.min(count - 1, index))], behavior: calm.matches ? 'auto' : 'smooth' });
  }
  previous.onclick = () => go(current() - 1);
  next.onclick = () => go(current() + 1);
  rail.addEventListener('scroll', sync, { passive: true });
  new ResizeObserver(sync).observe(rail);
  return { go, sync, step: () => go(current() + 1) };
}
/** One dot for each place a carousel can stop at. */
function drawDots(dots, slider, count, label) {
  dots.innerHTML = Array.from({ length: count }, (_, i) => `<button type="button" data-slide="${i}" aria-label="${esc(fill(label, { number: i + 1, count }))}"></button>`).join('');
  [...dots.children].forEach((dot, i) => { dot.onclick = () => slider.go(i); });
}
const markDot = (dots, current) => press([...dots.children], dot => Number(dot.dataset.slide) === current);

/* ---------- Top discounts ---------- */
function startOffers() {
  const rail = $('#offersRail'), wrap = $('#offersRailWrap'), button = $('#exploreDealsBtn'), arrows = $('#offersArrows');
  const slider = carousel({ rail, previous: $('#offersPrev'), next: $('#offersNext') });
  let promotions = null, failed = false;

  function draw() {
    const open = wrap.classList.contains('is-open');
    button.textContent = t(open ? 'hideDeals' : 'exploreDeals');
    arrows.hidden = !open || !promotions?.length;
    rail.innerHTML = promotions?.length
      ? promotions.map(({ business: b, badge, title, note, bannerUrl }, i) => `<li class="offer-banner" style="--offer-i:${i}">
        <div class="offer-banner-copy"><h3>${esc(badge || title)}</h3><p>${esc(badge ? [title, note].filter(Boolean).join(' · ') : note || b.name)}</p>
          <small>${esc(b.name)}, ${esc(b.town)}</small>
          <button type="button" class="btn" data-profile="${esc(b.id)}" data-tab="offers" aria-label="${esc(`${t('offerView')}: ${b.name}`)}">${esc(t('offerView'))}</button></div>
        ${bannerUrl ? `<div class="photo"><img loading="lazy" decoding="async" src="${esc(bannerUrl)}" alt=""></div>` : photo(b)}</li>`).join('')
      : `<li class="offers-empty">${icon('tag')}<div><b>${esc(t(failed ? 'errorTitle' : promotions ? 'dealsNone' : 'loading'))}</b>${failed || promotions ? `<p>${esc(t(failed ? 'errorText' : 'dealsNoneText'))}</p>` : ''}</div></li>`;
    slider.sync();
  }
  function load() {
    getJson('/api/promotions').then(reply => { promotions = reply.promotions; failed = false; }, () => { failed = true; }).then(draw);
  }
  button.onclick = () => {
    const open = !wrap.classList.contains('is-open');
    wrap.classList.toggle('is-open', open);
    wrap.inert = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open && failed) load();
    draw();
  };
  onLanguage(draw);
  window.addEventListener('listings-changed', load);
  load();
}

/* ---------- Doctors, real estate and tuition ---------- */
const TURN_MS = 6000;
function startServices() {
  const rail = $('#serviceRail'), dots = $('#serviceDots'), general = [...rail.children];
  let promotions = [], paused = false;

  const slider = carousel({
    rail, previous: $('#servicePrev'), next: $('#serviceNext'), loop: true,
    changed: current => markDot(dots, current),
  });
  function draw() {
    // A service with a real promotion shows that. The others keep their general banner.
    const busy = new Set(promotions.map(({ business }) => business.categorySlug));
    $$('.service-promo', rail).forEach(slide => slide.remove());
    general.forEach(slide => { if (busy.has(slide.dataset.service)) slide.remove(); else rail.append(slide); });
    rail.insertAdjacentHTML('afterbegin', promotions.map(({ business: b, badge, title, note, bannerUrl }) => `<li class="service-banner service-promo" data-service="${esc(b.categorySlug)}">
      <div class="service-banner-copy"><small>${esc([b.name, b.town].join(', '))}</small><h3>${esc(title)}</h3><p>${esc([badge, note].filter(Boolean).join(' · '))}</p>
        <button type="button" class="btn" data-profile="${esc(b.id)}" data-tab="offers">${esc(t('offerView'))} ${icon('arrow')}</button></div>
      ${bannerUrl ? `<div class="photo"><img loading="lazy" decoding="async" src="${esc(bannerUrl)}" alt=""></div>`
        : b.profileImage || b.logoUrl ? photo(b) : `<svg class="scene" aria-hidden="true"><use href="#s-${findCategory(b.categorySlug).scene}"/></svg>`}</li>`).join(''));
    drawDots(dots, slider, rail.children.length, 'slideOf');
    slider.sync();
  }
  const frame = $('#serviceCarousel');
  for (const [type, value] of [['pointerenter', true], ['pointerleave', false], ['focusin', true], ['focusout', false]]) frame.addEventListener(type, () => { paused = value; });
  setInterval(() => {
    const { top, bottom } = frame.getBoundingClientRect();
    if (!paused && !calm.matches && !document.hidden && top < innerHeight && bottom > 0) slider.step();
  }, TURN_MS);

  onLanguage(draw);
  // The general banners stay when this fails, so there is nothing to tell the visitor.
  const load = () => getJson(`/api/promotions?categories=${FEATURED_SLUGS}`).then(reply => { promotions = reply.promotions.slice(0, 5); draw(); }).catch(() => {});
  window.addEventListener('listings-changed', load);
  load();
}

/* ---------- Testimonials ---------- */
const READING_MS = 8000;
function startTestimonials() {
  const frame = $('#testimonials'), rail = $('#testimonialRail'), dots = $('#testimonialDots');
  const slider = carousel({
    rail, previous: $('#testimonialPrev'), next: $('#testimonialNext'), loop: true,
    perView: () => Number(getComputedStyle(rail).getPropertyValue('--per-view')) || 1,
    changed(current, count) {
      $('#testimonialControls').hidden = count < 2;
      if (dots.children.length !== count) drawDots(dots, slider, count, 'commPage');
      markDot(dots, current);
    },
  });
  onLanguage(() => { dots.replaceChildren(); slider.sync(); });
  // Never moves while the visitor points at it, has the focus in it, asked for less motion or cannot see it.
  setInterval(() => {
    const { top, bottom } = frame.getBoundingClientRect();
    if (!calm.matches && !document.hidden && !frame.matches(':hover, :focus-within') && top < innerHeight && bottom > 0) slider.step();
  }, READING_MS);
}
