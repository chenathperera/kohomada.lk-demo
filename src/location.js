// The place a visitor is looking in. It is chosen in the header or in the page's own fields, is the same on every
// page, and never has a default: without a choice nothing is filtered.
import { DISTRICT_OF, districtNamed, TOWN_CENTERS, townNamed } from '../config/locations';
import { $, $$, closeModal, esc, fill, getJson, icon, onLanguage, openModal, readStore, t, toast, writeStore } from './core.js';

const storeKey = 'kohomada-location';
const districtSelect = $('#districtSelect'), townSelect = $('#townSelect');
/** Towns with photos for the home page hero, and the address of each. */
export const heroSlugs = new Map();
export const place = { district: '', town: '' };

const listeners = [];
/** Runs when the visitor chooses another place. */
export const onPlace = listener => listeners.push(listener);

const districts = () => [...new Set(Object.values(DISTRICT_OF))];
const townsOf = district => Object.keys(DISTRICT_OF).filter(town => DISTRICT_OF[town] === district);
const options = (names, chosen) => names.map(name => `<option value="${esc(name)}"${name === chosen ? ' selected' : ''}>${esc(name)}</option>`).join('');
/** Fills a district field and a town field for a place. The towns follow the district. */
function fillSelects(districtField, townField, { district, town }) {
  districtField.innerHTML = `<option value="">${esc(t('selectDistrict'))}</option>${options(districts(), district)}`;
  townField.innerHTML = `<option value="">${esc(t('selectTown'))}</option>${options(townsOf(district), town)}`;
  townField.disabled = !district;
}
function draw() {
  $('#headerTown').textContent = place.town || place.district || t('selectLocation');
  if (districtSelect) fillSelects(districtSelect, townSelect, place);
}
onLanguage(draw);

/** A place that exists, in its listed spelling. A town brings its own district with it. */
function known(district, town) {
  const name = townNamed(town);
  return name ? { district: DISTRICT_OF[name], town: name } : { district: districtNamed(district) ?? '', town: '' };
}
export function setPlace(district, town, announce = true) {
  Object.assign(place, known(district, town));
  writeStore(storeKey, [place.district, place.town]);
  draw();
  listeners.forEach(listener => listener());
  if (announce) toast(place.district ? fill('showingTown', { town: place.town || place.district }) : t('showingAll'));
}

/** The place in the address of the page wins, so that a shared link opens as it was sent. */
function startingPlace() {
  const params = new URLSearchParams(location.search);
  return params.has('district') || params.has('town') ? [params.get('district') ?? '', params.get('town') ?? ''] : readStore(storeKey);
}
const [startDistrict, startTown] = startingPlace();
Object.assign(place, known(startDistrict, startTown));

const added = getJson('/api/locations')
  .then(({ locations }) => {
    locations.forEach(({ town, district, slug }) => { DISTRICT_OF[town] ??= district; heroSlugs.set(town, slug); });
    // A town that an admin added is known only now.
    if (startTown && !place.town && place.district === known(startDistrict).district) Object.assign(place, known(startDistrict, startTown));
    writeStore(storeKey, [place.district, place.town]);
    draw();
  })
  .catch(error => console.warn('Locations could not load', error));
/** Settles once the towns from the admin panel are here, or could not be loaded. */
export const placesReady = added;
/** Settles once the starting place is certain. Only a town that is not built in has to wait for the server. */
export const placeReady = startTown && !place.town ? added : Promise.resolve();

// A page the browser kept alive still shows the place from before; the visitor may have changed it on another page.
window.addEventListener('pageshow', event => {
  const [district = '', town = ''] = readStore(storeKey);
  if (event.persisted && (district !== place.district || town !== place.town)) setPlace(district, town, false);
});

if (districtSelect) {
  districtSelect.onchange = () => setPlace(districtSelect.value, '', false);
  townSelect.onchange = () => setPlace(districtSelect.value, townSelect.value);
}

export function openLocationPicker() {
  openModal(t('locTitle'), t('locText'), `<div class="loc-modal-body">
    <div class="loc-quick-grid">
      ${Object.keys(TOWN_CENTERS).map(name => `<button type="button" class="loc-town-chip${place.town === name ? ' active' : ''}" data-pick-town="${esc(name)}">${icon('pin')}<span>${esc(name)}</span></button>`).join('')}
      <button type="button" class="loc-town-chip${place.district ? '' : ' active'}" data-pick-town=""><span>${esc(t('locAll'))}</span></button>
    </div>
    <div class="loc-modal-selects">
      <div class="auth-field"><label for="modalDistrict">${esc(t('districtLabel'))}</label><select id="modalDistrict"></select></div>
      <div class="auth-field"><label for="modalTown">${esc(t('townLabel'))}</label><select id="modalTown"></select></div>
    </div>
    <button type="button" class="btn btn-purple" id="applyModalLocation" style="width:100%">${esc(t('locApply'))}</button>
  </div>`, '', t('close'));
  const district = $('#modalDistrict'), town = $('#modalTown');
  fillSelects(district, town, place);
  district.onchange = () => fillSelects(district, town, { district: district.value, town: '' });
  const choose = (...chosen) => { closeModal(); setPlace(...chosen); };
  $$('[data-pick-town]', $('#modalExtra')).forEach(button => button.onclick = () => choose('', button.dataset.pickTown));
  $('#applyModalLocation').onclick = () => choose(district.value, town.value);
}
$('#locationBtn').onclick = openLocationPicker;
