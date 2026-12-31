// The Vacancies tab of the business dashboard: post a vacancy, see the ones that are open, and take one down.
import { JOB_CATEGORIES, JOB_DESCRIPTION_MAX, JOB_TYPES, JOBS_PER_BUSINESS } from '../config/jobs';
import { postedOn } from './core.js';

const ERROR_KEYS = { title: 'jobErrTitle', category: 'jobErrCategory', type: 'jobErrType', salary: 'jobErrSalary', description: 'jobErrDescription' };

export function initVacancies({ $, $$, esc, t, toast, send, setText, setBusy }) {
  const form = $('#dashJobForm'), list = $('#dashJobList'), error = $('#dashJobError'), submit = $('#dashJobSubmit');
  let jobs = [], failed = false;

  function draw() {
    for (const [name, first, values] of [['category', 'jobPickCategory', JOB_CATEGORIES], ['type', 'jobPickType', JOB_TYPES]]) {
      const field = form.elements[name], chosen = field.value;
      field.innerHTML = `<option value="">${esc(t(first))}</option>${values.map(value => `<option value="${esc(value)}">${esc(t(`job:${value}`))}</option>`).join('')}`;
      field.value = chosen;
    }
    $('#dashJobCount').textContent = `${jobs.length} / ${JOBS_PER_BUSINESS}`;
    list.innerHTML = jobs.length
      ? jobs.map(job => `<article class="dash-promo-card">
          <div class="dash-promo-body">
            <div class="dash-promo-top"><strong>${esc(job.title)}</strong><span class="dash-promo-badge">${esc(t(`job:${job.type}`))}</span></div>
            <p>${esc([t(`job:${job.category}`), job.salary, postedOn(job.createdAt)].filter(Boolean).join(' · '))}</p>
          </div>
          <button type="button" class="btn btn-white dash-promo-del" data-remove-job="${esc(job.id)}">${esc(t('rfLogoRemove'))}</button>
        </article>`).join('')
      : `<p class="dash-empty-note">${esc(t(failed ? 'errorText' : 'jobDashEmpty'))}</p>`;
    $$('[data-remove-job]', list).forEach(button => button.onclick = () => remove(button));
  }
  async function load() {
    const { status, body } = await send('/api/owner/jobs');
    failed = status !== 200;
    jobs = failed ? [] : body.jobs;
    draw();
  }
  async function remove(button) {
    button.disabled = true;
    const id = button.dataset.removeJob, { status } = await send(`/api/owner/jobs/${id}`, { method: 'DELETE' });
    if (status !== 200 && status !== 404) { button.disabled = false; toast(t('errorText')); return; }
    jobs = jobs.filter(job => job.id !== id);
    draw();
    toast(t('jobRemoved'));
    window.dispatchEvent(new Event('jobs-changed'));
  }

  form.elements.description.maxLength = JOB_DESCRIPTION_MAX;
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    setText(error, '');
    setBusy(submit, true, 'regSending', 'jobPublish');
    const { status, body } = await send('/api/owner/jobs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    setBusy(submit, false, 'regSending', 'jobPublish');
    if (status === 201) {
      jobs = [body.job, ...jobs];
      form.reset();
      draw();
      toast(t('jobPublished'));
      window.dispatchEvent(new Event('jobs-changed'));
      return;
    }
    const field = body.error?.fields?.[0];
    setText(error, ERROR_KEYS[field] ?? { 401: 'dashNeedsLogin', 409: 'jobErrFull', 429: 'jobErrTooMany' }[status] ?? 'errorText');
    form.elements[field]?.focus();
  };
  draw();
  return { load, draw };
}
