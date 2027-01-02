import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORIES, DOCTORS_SLUG, HOME_CATEGORIES, type Category } from '@/config/categories';
import { JOB_TYPES } from '@/config/jobs';
import { testimonials, type Testimonial } from '@/config/testimonials';

// Every public page is made at build time, so these files are not needed on the server at runtime.
const SHELL = readFileSync(join(process.cwd(), 'src', 'site.html'), 'utf8');
const PAGES = {
  home: readFileSync(join(process.cwd(), 'src', 'screens', 'home.html'), 'utf8'),
  category: readFileSync(join(process.cwd(), 'src', 'screens', 'category.html'), 'utf8'),
  jobs: readFileSync(join(process.cwd(), 'src', 'screens', 'jobs.html'), 'utf8'),
};
export type SitePageName = keyof typeof PAGES;

const esc = (value: string) => value.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/** Text in both languages. The site script shows the one the visitor chose. */
const both = ({ en, si }: { en: string; si: string }) => `<span data-en="${esc(en)}" data-si="${esc(si)}">${esc(en)}</span>`;
const label = (name: string) => `<b data-category-name="${esc(name)}">${esc(name)}</b>`;

const tile = (href: string, art: string, text: string) =>
  `<a class="category-tile" href="${href}"><span class="category-tile-icon">${art}</span>${text}</a>`;
const tiles = (categories: Category[]) => categories
  .map(({ slug, icon, name }) => tile(`/categories/${slug}`, `<svg class="art" aria-hidden="true"><use href="#c-${icon}"/></svg>`, label(name))).join('');
/** The home page shows its 13 cards with 3D pictures from public/category-icons. */
const picture3d = (file: string, alt: string) => `<img class="art" src="/category-icons/${file}.webp" alt="${esc(alt)}" width="200" height="200" loading="lazy" decoding="async">`;
const homeTiles = () => HOME_CATEGORIES.map(({ slug, name, picture = '' }) => tile(`/categories/${slug}`, picture3d(slug, picture), label(name))).join('')
  + tile('/categories', picture3d('more-services', 'Four coloured blocks'), '<b data-i18n="moreServices">More services</b>');
const tileSection = (heading: string, categories: Category[]) => `    <section class="category-section page-categories">
      <div class="wrap">${heading}<div class="category-tiles">${tiles(categories)}</div></div>
    </section>`;

/** Categories without a picture of their own get a shop with their icon in its window. */
const picture = (category?: Category) => category?.scene
  ? `<svg class="page-art" aria-hidden="true"><use href="#s-${category.scene}"/></svg>`
  : `<svg class="page-art" viewBox="0 0 320 240" aria-hidden="true"><use href="#s-shop" width="320" height="240"/><use href="#c-${category?.icon ?? 'more'}" x="92" y="134" width="64" height="64"/></svg>`;

const ALL = {
  heading: { en: 'Explore every category', si: 'සියලුම ප්‍රවර්ග බලන්න' },
  intro: { en: 'Choose a category, or search all approved businesses at once.', si: 'ප්‍රවර්ගයක් තෝරන්න, නැතහොත් අනුමත සියලුම ව්‍යාපාර එකවර සොයන්න.' },
};

const options = () => [...CATEGORIES.map(({ name }) => name), 'Other']
  .map(name => `<option value="${esc(name)}" data-category-name="${esc(name)}">${esc(name)}</option>`).join('');
const jobTypes = () => JOB_TYPES
  .map(type => `<button type="button" class="qf-pill" data-type="${type}" aria-pressed="false" data-i18n="job:${type}">${type}</button>`).join('');

/** The stars are only part of the look of a sample: they are no rating, and screen readers leave them out. */
const SAMPLE_MARK = `<span class="testimonial-stars" aria-hidden="true">${'<svg class="i"><use href="#i-star"/></svg>'.repeat(5)}</span><span class="testimonial-label" data-i18n="commSample">Sample testimonial</span>`;
const testimonial = ({ name, town, text, photo, sample }: Testimonial) => `<li class="testimonial">
            <div class="testimonial-top">${sample ? SAMPLE_MARK : ''}<svg class="i testimonial-mark" aria-hidden="true"><use href="#i-quotation"/></svg></div>
            <blockquote>${both(text)}</blockquote>
            <div class="testimonial-person"><img src="${esc(photo)}" alt="" width="48" height="48" loading="lazy" decoding="async"><div><b>${both(name)}</b><small><svg class="i" aria-hidden="true"><use href="#i-pin"/></svg>${both(town)}</small></div></div>
          </li>`;

/** The whole page: the shared shell of src/site.html with one page of src/screens inside. */
export function siteMarkup(page: SitePageName, category?: Category): string {
  const parts: Record<string, string> = {
    page: PAGES[page],
    'category options': options(),
    'home categories': homeTiles(),
    crumbs: category
      ? `<a href="/categories" data-i18n="navCategories">Categories</a><span aria-hidden="true">/</span>${label(category.name)}`
      : '<b data-i18n="navCategories">Categories</b>',
    heading: both((category ?? ALL).heading),
    intro: both((category ?? ALL).intro),
    picture: picture(category),
    'placeholder key': category?.slug === DOCTORS_SLUG ? 'doctorSearchPh' : 'listSearchPh',
    'all categories': category ? '' : tileSection('', CATEGORIES),
    'other categories': category
      ? tileSection('<div class="section-heading"><h2 data-i18n="exploreOther">Explore other categories</h2></div>', CATEGORIES.filter(other => other !== category))
      : '',
    'job types': jobTypes(),
    testimonials: testimonials().map(testimonial).join(''),
  };
  // The page itself holds more places to fill, so it goes in first.
  return SHELL.replace('<!-- page -->', () => parts.page)
    .replace(/<!-- ([a-z ]+) -->/g, (place, name: string) => parts[name] ?? place)
    .replace(`data-nav="${page}"`, `$& class="active" aria-current="page"`);
}
