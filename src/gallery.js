// The photos on a business card: arrows, swiping, and a large view that opens over the page.
import { $, artFor, esc, fill, icon, t } from './core.js';

const SWIPE_PX = 40;
/** What the alt text and the counter say about one photo. */
const altText = (b, index) => fill('photoAlt', { name: b.name, number: index + 1, count: b.images.length });
const countText = (b, index) => `${index + 1} / ${b.images.length}`;
const wrapAround = (index, count) => (index + count) % count;

/**
 * The picture side of a card. A business without photos gets the icon of its category, and one with a single photo
 * gets no arrows. `over` is the HTML of anything else that lies on the picture.
 */
export function gallery(b, over = '') {
  const many = b.images.length > 1;
  const arrow = (step, name, label) => `<button type="button" class="gallery-arrow gallery-${name}" data-photo-step="${step}" aria-label="${esc(`${t(label)}: ${b.name}`)}">${icon('chevron')}</button>`;
  return `<div class="biz-gallery${b.images.length ? '' : ' photo-art'}" data-gallery="${esc(b.id)}" data-index="0">${artFor(b.category)}
    ${b.images.length ? `<button type="button" class="gallery-open" data-photo-open aria-label="${esc(`${t('photoView')}: ${b.name}`)}"><img loading="lazy" decoding="async" src="${esc(b.images[0])}" alt="${esc(altText(b, 0))}" onerror="this.hidden=true"></button>` : ''}
    ${many ? `${arrow(-1, 'previous', 'photoPrevious')}${arrow(1, 'next', 'photoNext')}<span class="gallery-count" aria-live="polite">${countText(b, 0)}</span>` : ''}
    ${over}</div>`;
}

/** Puts another photo in an image element. The old one stays in sight until the new one has loaded. */
async function swap(image, src, alt) {
  image.dataset.wanted = src;
  const next = new Image();
  next.src = src;
  await next.decode().catch(() => {});
  if (image.dataset.wanted !== src) return; // the visitor has already moved on
  image.hidden = false;
  image.src = src;
  image.alt = alt;
}

function step(frame, b, by) {
  const index = wrapAround(Number(frame.dataset.index) + by, b.images.length);
  frame.dataset.index = index;
  $('.gallery-count', frame).textContent = countText(b, index);
  swap($('img', frame), b.images[index], altText(b, index));
  new Image().src = b.images[wrapAround(index + by, b.images.length)]; // so the next press shows it at once
}

/* ---------- Large view ---------- */
let viewer = null, viewed = null, at = 0;
function makeViewer() {
  viewer = document.createElement('dialog');
  viewer.className = 'photo-viewer';
  viewer.innerHTML = `<div class="photo-viewer-bar"><b></b><span aria-live="polite"></span><button type="button" data-viewer="close">${icon('close')}</button></div>
    <img alt=""><button type="button" class="gallery-arrow gallery-previous" data-viewer="-1">${icon('chevron')}</button><button type="button" class="gallery-arrow gallery-next" data-viewer="1">${icon('chevron')}</button>`;
  $('#site').append(viewer);
  viewer.onclick = event => {
    const action = event.target.closest('[data-viewer]')?.dataset.viewer;
    if (action === 'close' || event.target === viewer) viewer.close(); else if (action) turn(Number(action));
  };
  viewer.onkeydown = event => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (by) { event.preventDefault(); turn(by); }
  };
  viewer.onclose = () => document.body.classList.remove('modal-open');
  onSwipe(viewer, () => true, (target, by) => turn(by));
}
function turn(by) {
  at = wrapAround(at + by, viewed.images.length);
  $('.photo-viewer-bar span', viewer).textContent = viewed.images.length > 1 ? countText(viewed, at) : '';
  return swap($('img', viewer), viewed.images[at], altText(viewed, at));
}
function openViewer(b, index) {
  if (!viewer) makeViewer();
  viewed = b;
  at = index;
  const image = $('img', viewer);
  image.hidden = true; // never the photo of the business that was open before
  $('.photo-viewer-bar b', viewer).textContent = b.name;
  viewer.setAttribute('aria-label', `${t('photoView')}: ${b.name}`);
  for (const [name, label] of [['close', 'close'], ['-1', 'photoPrevious'], ['1', 'photoNext']]) {
    const button = $(`[data-viewer="${name}"]`, viewer);
    button.setAttribute('aria-label', t(label));
    if (name !== 'close') button.hidden = b.images.length < 2;
  }
  viewer.showModal(); // keeps the focus inside, closes on Escape and gives the focus back to the card
  document.body.classList.add('modal-open');
  turn(0);
}

/* ---------- Clicks and swipes ---------- */
/** Calls `swiped` with -1 or 1 after a sideways swipe with a finger. `find` picks the element it belongs to. */
function onSwipe(root, find, swiped) {
  let start = null;
  root.addEventListener('touchstart', event => {
    const target = event.touches.length === 1 && find(event.target);
    start = target ? { target, x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
  }, { passive: true });
  root.addEventListener('touchend', event => {
    if (!start) return;
    const x = event.changedTouches[0].clientX - start.x, y = event.changedTouches[0].clientY - start.y;
    if (Math.abs(x) > SWIPE_PX && Math.abs(x) > 1.5 * Math.abs(y)) swiped(start.target, x < 0 ? 1 : -1);
    start = null;
  }, { passive: true });
}

/** One listener for the photos of all cards. `find` gives the business with an id. */
export function bindGalleries(find) {
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-photo-step],[data-photo-open]');
    if (!button) return;
    const frame = button.closest('[data-gallery]'), b = find(frame.dataset.gallery);
    if (button.dataset.photoStep) step(frame, b, Number(button.dataset.photoStep)); else openViewer(b, Number(frame.dataset.index));
  });
  onSwipe(document, target => target.closest('[data-gallery]'), (frame, by) => {
    const b = find(frame.dataset.gallery);
    if (b.images.length > 1) step(frame, b, by);
  });
}
