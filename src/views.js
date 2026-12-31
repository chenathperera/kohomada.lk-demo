// Every page holds the business profile, registration, sign-in and dashboard next to its own content. One shows at a time.
import { $, $$, calm, scrollTo } from './core.js';

const views = { home: $('#home'), profile: $('#profileView'), register: $('#registerView'), login: $('#loginView'), dashboard: $('#dashboardView') };
const header = $('.site-header'), menu = $('#mainNav'), menuButton = $('#menuBtn');
let savedScroll = 0;

export const isOpen = name => !views[name].hidden;
const syncHeader = () => header.classList.toggle('has-backdrop', window.scrollY > 8 || !isOpen('home'));
window.addEventListener('scroll', syncHeader, { passive: true });
window.addEventListener('resize', syncHeader);
syncHeader();

function toggleMenu(open) {
  menu.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', String(open));
}
menuButton.onclick = () => toggleMenu(!menu.classList.contains('open'));

/** Shows one view and hides the others. Going back to the page returns to where the visitor was. */
export function showView(name) {
  toggleMenu(false);
  if (isOpen('home')) savedScroll = window.scrollY;
  Object.entries(views).forEach(([key, view]) => { view.hidden = key !== name; });
  document.body.classList.toggle('in-dashboard', name === 'dashboard');
  document.body.classList.toggle('in-form', name === 'register' || name === 'login');
  window.scrollTo({ top: name === 'home' ? savedScroll : 0, behavior: 'instant' });
  syncHeader();
}

/** The address of this page without an open business profile. */
export function pageUrl() {
  const url = new URL(location.href);
  url.searchParams.delete('business');
  return url;
}
/** Goes back to the page's own content, from any view. */
export function showHome() {
  if (location.search.includes('business=')) history.replaceState(null, '', pageUrl());
  showView('home');
}

/** Links to a section of the page that is already open scroll there instead of loading it again. */
$$('.main-nav a, .brand').forEach(link => link.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || link.pathname !== location.pathname) return;
  event.preventDefault();
  showHome();
  history.replaceState(null, '', link.pathname + link.hash);
  if (link.hash) scrollTo(link.hash); else window.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
  markSection();
}));
/** On the home page the menu also marks the section that was opened from it. */
export function markSection() {
  const links = $$('.main-nav a'), open = links.find(link => link.pathname === location.pathname && link.hash === location.hash);
  if (!open) return;
  links.forEach(link => {
    link.classList.toggle('active', link === open);
    if (link === open) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });
}
