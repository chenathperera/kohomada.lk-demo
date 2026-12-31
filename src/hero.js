// Town photos behind the home page hero. The original hero is never changed: the photos are a layer that is
// put over its background, and taken away again when there is nothing to show.
import { heroPhotoUrl } from '../lib/hero-photo';

const SHOW_MS = 5000, FADE_MS = 900, SLOW_MS = 1500;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero');
const answers = new Map(); // photo addresses by town, so going back to a town asks the server nothing
let wanted = '', layer = null, loading = null, timer = 0;

/** Fades to an opacity from wherever the element is now. Visitors who prefer less movement see it change at once. */
async function fade(element, opacity) {
  const from = getComputedStyle(element).opacity;
  element.style.opacity = opacity;
  if (!calm.matches) await element.animate({ opacity: [from, opacity] }, { duration: FADE_MS, easing: 'ease-in-out' }).finished.catch(() => {});
}
/** Runs a little longer than the photo is shown, so it never stops in sight. */
function zoom(photo) {
  if (!calm.matches) photo.lastChild.animate({ transform: ['scale(1)', 'scale(1.06)'] }, { duration: SHOW_MS + 2 * FADE_MS, easing: 'linear', fill: 'forwards' });
}

const sizes = (url, shape, widths) => widths.map(width => `${heroPhotoUrl(url, `${shape},w_${width}`)} ${width}w`).join(', ');

/** Adds a photo at the bottom of a layer. Gives it back once it can be shown, or null if it cannot load. */
function addPhoto(target, url, priority) {
  const photo = document.createElement('picture'), phone = document.createElement('source'), image = new Image();
  // The hero is tall on phones, so they get the middle of the photo already cut to that shape.
  phone.media = '(max-width: 860px)';
  phone.srcset = sizes(url, 'c_fill,ar_3:4', [600, 900, 1200]);
  phone.sizes = image.sizes = '100vw';
  image.alt = '';
  image.decoding = 'async';
  image.fetchPriority = priority;
  photo.append(phone, image);
  target.append(photo);
  return new Promise(resolve => {
    image.onload = () => image.decode().catch(() => {}).then(() => resolve(photo));
    image.onerror = () => { photo.remove(); resolve(null); };
    image.srcset = sizes(url, 'c_limit', [960, 1280, 1600, 1920, 2560]);
  });
}

/** Swaps the photos on show. Without a new layer the original hero comes back. */
function setLayer(next, photos = []) {
  const old = layer;
  if (next === old) return;
  clearInterval(timer);
  layer = next;
  hero.classList.toggle('has-photos', Boolean(next));
  if (!next) { fade(old, 0).then(() => old.remove()); return; }

  let current = photos[0];
  current.style.zIndex = 2;
  zoom(current);
  fade(next, 1).then(() => old?.remove());
  timer = setInterval(() => {
    // Nothing moves while the hero is out of sight, or before another photo has loaded.
    if (photos.length < 2 || calm.matches || document.hidden || hero.getBoundingClientRect().bottom <= 0) return;
    const last = current;
    current = photos[(photos.indexOf(last) + 1) % photos.length];
    photos.forEach(photo => { photo.style.zIndex = photo === current ? 2 : photo === last ? 1 : 0; });
    current.animate({ opacity: [0, 1] }, { duration: FADE_MS, easing: 'ease-in-out' });
    zoom(current);
  }, SHOW_MS);
}

async function photosOf(slug, signal) {
  if (!answers.has(slug)) {
    const response = await fetch(`/api/locations/${slug}`, { cache: 'no-store', signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    answers.set(slug, (await response.json()).location.heroImages);
  }
  return [...answers.get(slug)];
}

/** Shows the photos of a town. Without a slug, or when no photo can be loaded, the original hero is shown. */
export async function showTownHero(slug = '') {
  if (slug === wanted) return;
  wanted = slug;
  loading?.abort();
  loading = new AbortController();
  const { signal } = loading;
  if (!slug) { setLayer(null); return; }

  // On a slow connection the photos of the last town must not stay up while these load.
  const slow = setTimeout(() => setLayer(null), SLOW_MS);
  signal.addEventListener('abort', () => clearTimeout(slow));
  const next = document.createElement('div'), photos = [];
  next.className = 'hero-photos';
  next.setAttribute('aria-hidden', 'true');
  hero.insertBefore(next, hero.querySelector('.hero-row'));
  try {
    const waiting = await photosOf(slug, signal);
    while (waiting.length && !photos.length && !signal.aborted) photos.push(...[await addPhoto(next, waiting.shift(), 'high')].filter(Boolean));
    if (signal.aborted) { next.remove(); return; }
    if (!photos.length) throw new Error('No photo could be loaded');
    clearTimeout(slow);
    setLayer(next, photos);
    // The others load one by one behind the first. They are not needed when nothing moves.
    while (waiting.length && !calm.matches && !signal.aborted) photos.push(...[await addPhoto(next, waiting.shift(), 'low')].filter(Boolean));
  } catch (error) {
    next.remove();
    if (signal.aborted) return;
    clearTimeout(slow);
    console.warn('Town photos could not load', error);
    wanted = ''; // choosing the town again tries again
    setLayer(null);
  }
}
