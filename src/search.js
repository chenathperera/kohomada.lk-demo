// Reading what a visitor typed: the town they mean and the words that are left.
import { DISTRICT_OF } from '../config/locations';
import { categoriesForWord, queryWords } from '../lib/search';
import { place, setPlace } from './location.js';

/**
 * Finds the town in "barber weliweriya" and gives back the rest of the search. In "Madhu Bakers" the town is only part
 * of a business name, so a town counts only when it stands alone or next to words for a kind of business.
 */
function splitTown(query) {
  const words = queryWords(query);
  const town = Object.keys(DISTRICT_OF).find(name => queryWords(name).every(word => words.includes(word)));
  const rest = town ? words.filter(word => !queryWords(town).includes(word)) : words;
  return town && rest.every(word => categoriesForWord(word).length) ? { town, rest: rest.join(' ') } : { town: '', rest: query.trim() };
}
/** Moves to a town the search names, and returns the words to search for there. */
export function applyTown(query) {
  const { town, rest } = splitTown(query);
  if (town && town !== place.town) setPlace(DISTRICT_OF[town], town);
  return rest;
}

/** The search field of the category and job pages. Results follow the typing after a short pause. */
export function bindSearch({ input, clear, submit, onSearch, wait = 350 }) {
  let timer = 0;
  const sync = () => { clear.hidden = !input.value; };
  const run = value => { clearTimeout(timer); sync(); onSearch(value); };
  input.addEventListener('input', () => { sync(); clearTimeout(timer); timer = setTimeout(() => run(input.value.trim()), wait); });
  const now = () => { input.value = applyTown(input.value); run(input.value); };
  input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); now(); } });
  submit.onclick = now;
  clear.onclick = () => { input.value = ''; run(''); input.focus(); };
  sync();
  return { set(value) { clearTimeout(timer); input.value = value; sync(); } };
}
/** Marks one button of a group as chosen. */
export const press = (buttons, chosen) => buttons.forEach(button => { button.classList.toggle('active', chosen(button)); button.setAttribute('aria-pressed', String(chosen(button))); });
