// /categories/<slug> lists every approved business in one category, and /categories those in all of them. The filters
// are in the address, so a page can be shared, refreshed and returned to as it was.
import { DOCTORS_SLUG, findCategory } from '../../config/categories';
import { $, $$, catLabel, esc, fill, onLanguage, site, t } from '../core.js';
import { businessCard, toListing } from '../listings.js';
import { onPlace, openLocationPicker, place, placeReady, setPlace } from '../location.js';
import { createResults, keepInAddress, showChips } from '../results.js';
import { addSamples } from '../sample-listings.js';
import { bindSearch, press } from '../search.js';

export default function start({ register }) {
  const category = findCategory(site.dataset.category), doctors = category?.slug === DOCTORS_SLUG;
  const params = new URLSearchParams(location.search);
  const filters = {
    q: params.get('q') ?? '', specialty: doctors ? params.get('specialty') ?? '' : '',
    open: params.get('open') === '1' ? '1' : '', offers: params.get('offers') === '1' ? '1' : '', sort: params.get('sort') === 'name' ? 'name' : '',
  };
  const pills = $$('[data-filter]'), sort = $('#sortSelect'), specialties = $('#specialtyPills');

  const results = createResults({
    grid: $('#results'), more: $('#moreBtn'), path: '/api/businesses', list: 'businesses',
    query: () => ({ category: category?.slug, ...place, ...filters }),
    card: record => businessCard(toListing(record)),
    drawn({ items, answer }) {
      // Demo only: the sample shops are on the page of their own category, not on the one with all categories.
      drawCount(answer, category ? addSamples($('#results'), { items, answer }, place, filters, category.name) : '');
      drawSpecialties(answer?.specialties);
    },
    empty: emptyState,
  });
  const narrowed = () => Object.entries(filters).some(([key, value]) => key !== 'sort' && value);

  function drawCount(answer, samples) {
    $('#resultCount').textContent = answer ? fill(answer.total === 1 ? 'countOne' : 'countMany', { count: answer.total, place: place.town || place.district || t('locAll') }) + samples : '';
    showChips([
      [filters.q && `“${filters.q}”`, () => change({ q: '' })],
      [filters.specialty, () => change({ specialty: '' })],
      [place.town || place.district, () => clearPlace()],
    ]);
  }
  function drawSpecialties(list = []) {
    // The chosen specialty stays on show even when the other filters leave no doctor in it.
    const names = [...list, ...(filters.specialty && !list.some(({ name }) => name === filters.specialty) ? [{ name: filters.specialty, count: 0 }] : [])];
    specialties.hidden = !names.length;
    specialties.innerHTML = names.map(({ name, count }) => `<button type="button" class="filter-pill-btn" data-specialty="${esc(name)}"><span>${esc(name)}</span><b>${Number(count)}</b></button>`).join('');
    const buttons = $$('button', specialties);
    press(buttons, button => button.dataset.specialty === filters.specialty);
    buttons.forEach(button => button.onclick = () => change({ specialty: button.dataset.specialty === filters.specialty ? '' : button.dataset.specialty }));
  }

  /** Says why there is nothing: the category is empty, the place has none, or the filters are too narrow. */
  function emptyState({ available }) {
    const explore = category ? [[t('exploreOther'), () => location.assign('/categories')]] : [], list = [t('listBizBtn'), () => register(category?.name)];
    const move = [t('changeLocation'), openLocationPicker], icon = category?.icon;
    if (!available) return { icon, title: t('emptyTitle'), text: category ? fill('emptyCategory', { category: catLabel(category.name) }) : t('emptyAll'), actions: [list, ...explore] };
    if (narrowed()) return { icon, title: t('noMatchesTitle'), text: t('noMatchesSub'), actions: [[t('clearFilters'), clearFilters], move, ...explore] };
    return { icon, title: t('emptyTitle'), text: t(category ? 'emptyPlace' : 'emptyPlaceAll'), actions: [move, [t('locShowAll'), clearPlace], list, ...explore] };
  }

  const search = bindSearch({ input: $('#searchInput'), clear: $('#clearSearch'), submit: $('#searchSubmit'), onSearch: q => { if (q !== filters.q) change({ q }); } });
  function drawControls() {
    press(pills, button => button.dataset.filter ? Boolean(filters[button.dataset.filter]) : !filters.open && !filters.offers);
    sort.value = filters.sort;
  }
  function refresh() {
    keepInAddress({ ...place, ...filters });
    drawControls();
    results.load();
  }
  function change(next) {
    Object.assign(filters, next);
    if ('q' in next) search.set(filters.q);
    refresh();
  }
  const clearFilters = () => change({ q: '', specialty: '', open: '', offers: '' });
  const clearPlace = () => setPlace('', '');

  pills.forEach(button => button.onclick = () => {
    const key = button.dataset.filter;
    change(key ? { [key]: filters[key] ? '' : '1' } : { open: '', offers: '' });
  });
  sort.onchange = () => change({ sort: sort.value });
  search.set(filters.q);
  onPlace(refresh);
  window.addEventListener('listings-changed', refresh);
  onLanguage(results.draw);
  drawControls();
  placeReady.then(refresh);
}
