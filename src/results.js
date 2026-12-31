// A list that comes from the server one page at a time, with its loading, empty and error states.
import { $, $$, animateCards, art, esc, getJson, t, toast, toQuery } from './core.js';

/** A message in place of a list. `actions` are [label, what happens] pairs; the first is the main one. */
export function showState(box, { icon = 'more', title, text, actions = [] }) {
  box.innerHTML = `<div class="no-results" role="status">${art(icon)}<h3>${esc(title)}</h3><p>${esc(text)}</p>
    <div class="state-actions">${actions.map(([label], i) => `<button type="button" class="btn ${i ? 'btn-white' : 'btn-purple'}">${esc(label)}</button>`).join('')}</div></div>`;
  $$('button', box).forEach((button, i) => { button.onclick = actions[i][1]; });
}

/**
 * `list` names the array in the answer, `query` gives the filters of the moment, `card` the HTML of one item.
 * `drawn` runs after every change to the list with the latest answer, and `empty` describes an answer without items.
 */
export function createResults({ grid, more, path, list, query, card, drawn, empty }) {
  let request = null, page = 1, items = [], answer = null, failed = false;

  function draw() {
    if (failed) showState(grid, { title: t('errorTitle'), text: t('errorText'), actions: [[t('tryAgain'), () => load()]] });
    else if (items.length) grid.innerHTML = items.map(card).join('');
    else if (answer) showState(grid, empty(answer));
    more.hidden = failed || !answer || page >= answer.pages;
    drawn({ items, answer: failed ? null : answer });
  }

  /** Starts again from the first page, or adds the next one. A newer request always replaces an older one. */
  async function load(next = 1) {
    request?.abort();
    const own = request = new AbortController();
    grid.setAttribute('aria-busy', 'true');
    more.disabled = true;
    // Results stay in place while new ones load. The placeholders are for when there is nothing to show yet.
    if (next === 1 && !items.length) grid.innerHTML = '<div class="card-skeleton" aria-hidden="true"></div>'.repeat(4);
    try {
      const reply = await getJson(`${path}?${toQuery({ ...query(), page: next > 1 && next })}`, own.signal);
      const known = new Set(next > 1 ? items.map(item => item.id) : []);
      items = [...(next > 1 ? items : []), ...reply[list].filter(item => !known.has(item.id))];
      page = next;
      answer = reply;
      failed = false;
      draw();
      if (next === 1) animateCards(`#${grid.id} > article`);
    } catch (error) {
      if (own.signal.aborted) return;
      console.warn('The list could not load', error);
      if (next > 1) toast(t('errorText')); else { items = []; failed = true; draw(); }
    }
    grid.removeAttribute('aria-busy');
    more.disabled = false;
  }
  more.onclick = () => load(page + 1);
  return { load, draw, items: () => items };
}

/** Writes the filters of the moment into the address, and leaves an open business profile in it. */
export function keepInAddress(filters) {
  const query = toQuery({ ...filters, business: new URLSearchParams(location.search).get('business') });
  history.replaceState(null, '', location.pathname + (query && `?${query}`));
}

/** Makes the chips for the filters in use. Pressing one takes that filter away. */
export function showChips(filters) {
  const box = $('#activeFilters'), set = filters.filter(([label]) => label);
  box.innerHTML = set.map(([label]) => `<button type="button" class="filter-chip" aria-label="${esc(`${t('removeFilter')}: ${label}`)}">${esc(label)}<svg class="i" aria-hidden="true"><use href="#i-close"/></svg></button>`).join('');
  $$('button', box).forEach((button, i) => { button.onclick = set[i][1]; });
}
