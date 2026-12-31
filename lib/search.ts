import { CATEGORIES, type Category } from '../config/categories';

const FILLER_WORDS = new Set(['near', 'me', 'and', 'in', 'the', 'a', 'at', 'for', 'around', 'of']);
const MAX_WORDS = 8;

/** The words a search is about, in lower case and without punctuation or filler words. */
export const queryWords = (query: string): string[] => [...new Set(
  query.normalize('NFC').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(word => word && !FILLER_WORDS.has(word)),
)].slice(0, MAX_WORDS);

/** Categories a word stands for, by their English and Sinhala names and everyday words such as "haircut". */
export function categoriesForWord(word: string): Category[] {
  return CATEGORIES.filter(category => category.keywords.includes(word)
    || [category.name, category.si, ...(category.aliases ?? [])].some(label => queryWords(label).some(part => part.startsWith(word) && word.length > 2)));
}

/** The category a search names exactly, such as "Barber shops" or "restaurants". */
export function namedCategory(query: string): Category | undefined {
  const wanted = queryWords(query).join(' ');
  return wanted ? CATEGORIES.find(category => [category.name, category.si, category.slug].some(label => queryWords(label).join(' ') === wanted)) : undefined;
}
