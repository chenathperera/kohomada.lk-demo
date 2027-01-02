// DEMO ONLY. Three barber shops that do not exist, to show how the directory on the home page and the page of a
// category look with more cards in them. They are in this file and nowhere else: never sent to the server, saved,
// counted, searched or put on the map, and every button on them only says that this is a sample. Empty SAMPLES to take
// them off both pages.
import { esc, fill, icon, lang, openModal, t } from './core.js';
import { gallery } from './gallery.js';
import { bookingFor, cardFrame, shown } from './listings.js';

const BARBER = { category: 'Barber shops', town: 'Weliweriya', district: 'Gampaha' };
/**
 * The names and the ratings are made up. There is no phone number, street, offer or opening time on purpose.
 * `images` takes pictures from public/sample-listings. A card with two or more gets its arrows.
 */
const SAMPLES = [
  {
    ...BARBER, id: 'sample-panawa', name: 'Panawa Barber Studio', rating: 4.8, reviews: 36,
    services: { en: ['Haircuts', 'Beard trims', 'Hot towel shaves'], si: ['කොණ්ඩා කැපීම', 'රැවුල් සැකසීම', 'උණුසුම් තුවා සමඟ රැවුල් කැපීම'] },
    logoUrl: '/sample-listings/panawa-logo.svg', images: ['/sample-listings/panawa-1.webp'],
  },
  {
    ...BARBER, id: 'sample-kathura', name: 'Kathura Cuts', rating: 4.6, reviews: 21,
    services: { en: ['Haircuts', 'Hair colouring', 'Kids’ haircuts'], si: ['කොණ්ඩා කැපීම', 'කොණ්ඩා වර්ණ ගැන්වීම', 'ළමා කොණ්ඩා කැපීම'] },
    logoUrl: '/sample-listings/kathura-logo.svg', images: ['/sample-listings/kathura-1.webp'],
  },
  {
    ...BARBER, id: 'sample-kannadiya', name: 'Kannadiya Barber Lounge', rating: 4.9, reviews: 48,
    services: { en: ['Fades', 'Beard styling', 'Head massage'], si: ['ෆේඩ් කැපීම', 'රැවුල් හැඩගැන්වීම', 'හිස සම්බාහනය'] },
    logoUrl: '/sample-listings/kannadiya-logo.svg', images: ['/sample-listings/kannadiya-1.webp'],
  },
];

/**
 * Puts the sample cards after the last real business in a list, and returns what the line above the list says of them.
 * A search or a filter asks for something real, so they stay out of those, and so does a list without a real business.
 */
export function addSamples(grid, { items, answer }, { district, town }, filters, category = '') {
  const narrowed = Object.entries(filters).some(([key, value]) => key !== 'sort' && value);
  if (!items.length || answer.page < answer.pages || narrowed) return '';
  const fitting = SAMPLES.filter(b => (!category || b.category === category) && (!district || b.district === district) && (!town || b.town === town));
  grid.insertAdjacentHTML('beforeend', fitting.map(sampleCard).join(''));
  return fitting.length ? ` · ${fill('sampleCount', { count: fitting.length })}` : '';
}

/** The same frame as a real card. None of the links and ids of a real one, which call, message, save or open something. */
function sampleCard(sample) {
  const b = { ...sample, address: t('sampleAddress'), services: sample.services[lang] }, booking = bookingFor(b.category);
  // The large view and the alt texts of the photos have to say that it is a sample too.
  const pictured = { ...b, name: `${b.name} (${t('sampleListing')})` };
  shown.set(b.id, pictured);
  const button = (html, attributes = '') => `<button type="button" data-sample-notice="${esc(b.name)}" ${attributes}>${html}</button>`;
  const stars = name => icon(name).repeat(5);
  return cardFrame(b, {
    attribute: `data-sample="${b.id}"`,
    photos: gallery(pictured, `${button(icon('heart'), `class="save-button" aria-label="${esc(`${t('save')}: ${b.name}`)}"`)}
      <span class="sample-badge">${esc(t('sampleListing'))}</span>`),
    title: button(esc(b.name)),
    meta: `<span class="sample-stars" aria-hidden="true"><span>${stars('star-outline')}</span><span style="width:${b.rating * 20}%">${stars('star')}</span></span>
      <span>${b.rating} (${b.reviews})</span><span class="sample-tag">${esc(t('sampleRating'))}</span>`,
    links: `${button(`${icon('route')} ${esc(t('directions'))}`)}${button(`${icon('store')} ${esc(t('viewProfile'))}`)}`,
    actions: `${button(`${icon('phone')} ${esc(t('call'))}`, 'class="biz-call"')}${button(`${icon('whatsapp')} ${esc(t('whatsapp'))}`, 'class="biz-whatsapp"')}
      ${button(`${icon(booking ? 'calendar' : 'tag')} ${esc(booking?.cta ?? t('getBestDeal'))}`, 'class="biz-deal"')}`,
  });
}

document.addEventListener('click', event => {
  const name = event.target.closest('[data-sample-notice]')?.dataset.sampleNotice;
  if (name) openModal(t('sampleListing'), fill('sampleNotice', { name }));
});
