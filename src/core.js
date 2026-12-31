// What every part of the site script shares: element helpers, language, the dialog and short messages.
import { categoryOf, CATEGORIES } from '../config/categories';
import { DAYS } from '../lib/hours';
import { oldCategoryLabelsSi, translations } from './i18n.js';

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const icon = name => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
export const art = name => `<svg class="art" aria-hidden="true"><use href="#c-${name}"/></svg>`;
export const artFor = category => art(categoryOf(category).icon);
export const site = $('#site');

export const readStore = key => { try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
export const writeStore = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is unavailable, keep going */ } };
// Left behind by the demo bookings and demo job applications that the site used to have.
try { ['kohomada-bookings', 'kohomada-posted-jobs', 'kohomada-job-applications', 'kohomada-review-helpful'].forEach(key => localStorage.removeItem(key)); } catch { /* nothing to clear */ }

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
let motion = null;
import('./motion.js')
  .then(module => { motion = module; module.initMotion(); })
  .catch(error => console.warn('Motion libraries could not load', error));
export const animateCards = selector => motion?.animateCards(selector);
export function scrollTo(target) {
  const element = $(target);
  if (motion) motion.smoothScrollTo(element); else element?.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
}

/* ---------- Requests ---------- */
/** Reads JSON from the server. An answer other than 2xx throws an error that carries its status. */
export async function getJson(url, signal) {
  const response = await fetch(url, { cache: 'no-store', signal });
  if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
  return response.json();
}
/** A query string of the values that are set. */
export const toQuery = values => String(new URLSearchParams(Object.entries(values).filter(([, value]) => value).map(([key, value]) => [key, String(value)])));
export function debounce(run, ms) {
  let timer = 0;
  const later = (...values) => { clearTimeout(timer); timer = setTimeout(run, ms, ...values); };
  later.cancel = () => clearTimeout(timer);
  return later;
}

/* ---------- Language ---------- */
const langKey = 'kohomada-lang';
const storedLang = () => { try { return localStorage.getItem(langKey) === 'si' ? 'si' : 'en'; } catch { return 'en'; } };
export let lang = storedLang();
export const t = key => translations[lang][key] || translations.en[key] || key;
/** Fills "{name}" gaps. The values are inserted as they are, so escape the result before using it as HTML. */
export const fill = (key, values) => t(key).replace(/\{(\w+)\}/g, (gap, name) => values[name] ?? gap);
export const catLabel = name => lang === 'si' ? CATEGORIES.find(category => category.name === name)?.si ?? oldCategoryLabelsSi[name] ?? name : name;
/** Day names and wording for opening hours in the current language. */
export const hoursText = () => ({
  days: Object.fromEntries(DAYS.map(day => [day, t(`day${day[0].toUpperCase()}${day.slice(1)}`)])),
  everyDay: t('dayEvery'), open24: t('hoursOpen24'), nextDay: t('hoursNextDay'),
});

/** "Today", "Yesterday" or a date, in the current language. Browsers have no Sinhala dates, so those are in figures. */
export function postedOn(iso) {
  const days = Math.floor((Date.now() - new Date(iso)) / 86_400_000);
  if (days < 7) return days < 1 ? t('postedToday') : days < 2 ? t('postedYesterday') : fill('postedDays', { days });
  return new Date(iso).toLocaleDateString(lang === 'si' ? 'en-CA' : 'en-GB', lang === 'si' ? undefined : { day: 'numeric', month: 'short', year: 'numeric' });
}

const redraws = [];
/** Registers a function that draws text the markup does not translate by itself. It runs again on every language change. */
export const onLanguage = redraw => redraws.push(redraw);

export function applyLanguage(next = lang) {
  lang = next;
  try { localStorage.setItem(langKey, lang); } catch { /* storage is unavailable, keep going */ }
  document.documentElement.lang = lang;
  $$('[data-lang]').forEach(button => {
    button.classList.toggle('active', button.dataset.lang === lang);
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  });
  $$('[data-i18n]').forEach(element => { element.textContent = t(element.dataset.i18n); });
  $$('[data-i18n-html]').forEach(element => { element.innerHTML = t(element.dataset.i18nHtml); });
  $$('[data-i18n-ph]').forEach(element => { element.placeholder = t(element.dataset.i18nPh); });
  $$('[data-i18n-aria]').forEach(element => element.setAttribute('aria-label', t(element.dataset.i18nAria)));
  $$('[data-category-name]').forEach(element => { element.textContent = catLabel(element.dataset.categoryName); });
  $$('[data-si]').forEach(element => { element.textContent = element.dataset[lang]; });
  redraws.forEach(redraw => redraw());
}

let switching = 0;
$$('[data-lang]').forEach(button => button.onclick = () => {
  const next = button.dataset.lang;
  if (next === lang) return;
  const change = () => { applyLanguage(next); toast(t('langSwitched')); };
  if (calm.matches) { change(); return; }
  clearTimeout(switching);
  document.documentElement.classList.add('lang-switching');
  switching = setTimeout(() => {
    change();
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('lang-switching')));
  }, 180);
});

/* ---------- Toast and dialog ---------- */
const toastElement = $('#toast');
let toastTimer = 0;
export function toast(text) {
  toastElement.textContent = text;
  toastElement.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastElement.classList.remove('show'), 2300);
}

const modal = $('#modal');
let returnFocus = null;
/** `okLabel` false leaves the closing button out, for dialogs with a button of their own. */
export function openModal(title, text, extraHtml = '', mediaHtml = '', okLabel = '') {
  if (!modal.classList.contains('open')) returnFocus = document.activeElement;
  $('#modalTitle').textContent = title;
  $('#modalText').textContent = text;
  $('#modalExtra').innerHTML = extraHtml || '';
  $('#modalMedia').innerHTML = mediaHtml || '';
  $('#modalOk').textContent = okLabel || t('ok');
  $('#modalOk').hidden = okLabel === false;
  modal.classList.add('open');
  document.body.classList.add('modal-open');
  $('.modal-card').scrollTop = 0;
  $('#modalClose').focus({ preventScroll: true });
}
export function closeModal() {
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
    const stops = $$('button:not([hidden]),a[href],input,select,textarea', modal).filter(element => element.offsetParent);
    const first = stops[0], last = stops.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});
