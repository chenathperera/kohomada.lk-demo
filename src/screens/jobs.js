// /jobs: vacancies that approved businesses have posted from their dashboards.
import { JOB_CATEGORIES } from '../../config/jobs';
import { formatPhone, isMobile } from '../../lib/phone';
import { $, $$, esc, fill, icon, onLanguage, openModal, postedOn, t } from '../core.js';
import { whatsappUrl } from '../listings.js';
import { onPlace, openLocationPicker, place, placeReady, setPlace } from '../location.js';
import { createResults, keepInAddress, showChips } from '../results.js';
import { bindSearch, press } from '../search.js';

const typeBadge = type => `<span class="job-type-badge job-type-${esc(type.toLowerCase().replace(/[^a-z]/g, ''))}">${esc(t(`job:${type}`))}</span>`;
const placeOf = ({ town, district }) => [town, district !== town && district].filter(Boolean).join(', ');

export default function start({ openDashboard }) {
  const params = new URLSearchParams(location.search);
  const filters = { q: params.get('q') ?? '', category: JOB_CATEGORIES.find(name => name === params.get('category')) ?? '', type: params.get('type') ?? '' };
  const types = $$('[data-type]'), categorySelect = $('#jobCategory');
  if (!types.some(button => button.dataset.type === filters.type)) filters.type = '';

  const results = createResults({
    grid: $('#results'), more: $('#moreBtn'), path: '/api/jobs', list: 'jobs',
    query: () => ({ ...place, ...filters }),
    card: job => `<article class="job-card">
      <div class="job-card-head"><span class="job-cat-badge">${esc(t(`job:${job.category}`))}</span>${typeBadge(job.type)}</div>
      <h3>${esc(job.title)}</h3>
      <p class="job-company">${icon('store')} <span>${esc(job.business.name)}</span></p>
      <p class="job-summary">${esc(job.description)}</p>
      <div class="job-meta-row"><span>${icon('pin')} ${esc(placeOf(job.business))}</span><span>${icon('clock')} ${esc(postedOn(job.createdAt))}</span></div>
      <div class="job-foot"><strong class="job-salary">${esc(job.salary || t('jobSalaryAsk'))}</strong><button type="button" class="btn btn-purple" data-job="${esc(job.id)}">${esc(t('jobView'))}</button></div>
    </article>`,
    drawn({ answer }) {
      $('#resultCount').textContent = answer ? fill(answer.total === 1 ? 'jobCountOne' : 'jobCountMany', { count: answer.total, place: place.town || place.district || t('locAll') }) : '';
      showChips([
        [filters.q && `“${filters.q}”`, () => change({ q: '' })],
        [filters.category && t(`job:${filters.category}`), () => change({ category: '' })],
        [place.town || place.district, () => setPlace('', '')],
      ]);
    },
    empty({ available }) {
      const post = [t('jobPost'), () => openDashboard('jobs')], move = [t('changeLocation'), openLocationPicker];
      if (!available) return { title: t('jobsEmptyTitle'), text: t('jobsEmptyText'), actions: [post] };
      return filters.q || filters.category || filters.type
        ? { title: t('jobsNoMatch'), text: t('noMatchesSub'), actions: [[t('clearFilters'), () => change({ q: '', category: '', type: '' })], move] }
        : { title: t('jobsEmptyTitle'), text: t('jobsEmptyPlace'), actions: [move, [t('locShowAll'), () => setPlace('', '')], post] };
    },
  });

  /** Applying is a call or a WhatsApp message from the visitor's own phone. The site takes no applications itself. */
  function openJob(job) {
    const b = { ...job.business, whatsapp: isMobile(job.business.phone) ? job.business.phone.slice(1) : '' }, phone = formatPhone(b.phone);
    openModal(job.title, `${b.name} · ${placeOf(b)}`, `<div class="job-detail">
      <div class="job-card-head"><span class="job-cat-badge">${esc(t(`job:${job.category}`))}</span>${typeBadge(job.type)}</div>
      ${job.salary ? `<p class="job-salary"><b>${esc(job.salary)}</b></p>` : ''}
      <p class="job-description">${esc(job.description)}</p>
      <small>${esc(t('jobApplyNote'))}</small>
      ${b.whatsapp ? `<a class="btn btn-whatsapp" target="_blank" rel="noopener" href="${whatsappUrl(b, fill('waJob', { name: b.name, title: job.title }))}">${icon('whatsapp')} ${esc(t('jobApplyWhatsapp'))}</a>` : ''}
      <a class="btn ${b.whatsapp ? 'btn-white' : 'btn-purple'}" href="tel:${esc(b.phone)}">${icon('phone')} ${esc(t('call'))} ${esc(phone)}</a>
      <button type="button" class="btn btn-white" data-profile="${esc(b.id)}">${icon('store')} ${esc(t('viewProfile'))}</button>
    </div>`, '', false);
  }
  $('#results').addEventListener('click', event => {
    const id = event.target.closest('[data-job]')?.dataset.job;
    if (id) openJob(results.items().find(job => job.id === id));
  });

  const search = bindSearch({ input: $('#searchInput'), clear: $('#clearSearch'), submit: $('#searchSubmit'), onSearch: q => { if (q !== filters.q) change({ q }); } });
  function drawControls() {
    press(types, button => button.dataset.type === filters.type);
    categorySelect.innerHTML = ['', ...JOB_CATEGORIES].map(name => `<option value="${esc(name)}">${esc(t(name ? `job:${name}` : 'jobAllCategories'))}</option>`).join('');
    categorySelect.value = filters.category;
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
  types.forEach(button => button.onclick = () => change({ type: button.dataset.type }));
  categorySelect.onchange = () => change({ category: categorySelect.value });
  search.set(filters.q);
  onPlace(refresh);
  window.addEventListener('jobs-changed', refresh);
  onLanguage(() => { drawControls(); results.draw(); });
  placeReady.then(refresh);
}
