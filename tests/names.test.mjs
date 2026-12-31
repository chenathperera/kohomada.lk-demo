import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load-config.mjs';

const { CATEGORIES, categoryOf, findCategory, keysOf } = await load('categories');
const { DISTRICT_NAMES, DISTRICT_OF, districtNamed, townNamed } = await load('locations');
const { nameKey, namePattern } = await load('names');

/** The ways a person, an address or an older record may write one name. */
const styles = name => [name, name.toLowerCase(), name.toUpperCase(), `  ${name.replace(/ /g, '  ')} `, name.replace(/[^A-Za-z]+/g, '-'), name.replace(/[^A-Za-z]+/g, '_'), name.replace(/[^A-Za-z]+/g, '')];

test('every slug, label and older name leads to its category, in any style', () => {
  for (const category of CATEGORIES) {
    for (const name of [category.slug, category.name, ...(category.aliases ?? [])]) {
      for (const style of styles(name)) assert.equal(findCategory(style)?.slug, category.slug, style);
    }
  }
});

test('no two categories, districts or towns share a name', () => {
  const unique = names => assert.equal(new Set(names.map(nameKey)).size, names.length);
  const keys = CATEGORIES.flatMap(keysOf);
  assert.equal(new Set(keys).size, keys.length);
  unique(DISTRICT_NAMES);
  unique(Object.keys(DISTRICT_OF));
});

test('"Services" stays its own category, and takes only what no other category knows', () => {
  assert.equal(findCategory('Services').slug, 'services');
  assert.equal(categoryOf('Something new').slug, 'services');
  assert.equal(findCategory('Something new'), undefined);
  for (const nothing of ['', ' ', '-', null, undefined]) assert.equal(findCategory(nothing), undefined);
});

test('districts and towns come back in their listed spelling', () => {
  for (const name of DISTRICT_NAMES) for (const style of styles(name)) assert.equal(districtNamed(style), name);
  for (const name of Object.keys(DISTRICT_OF)) for (const style of styles(name)) assert.equal(townNamed(style), name);
  for (const nothing of ['', ' ', 'Nowhere', 'constructor', null, undefined]) {
    assert.equal(districtNamed(nothing), undefined);
    assert.equal(townNamed(nothing), undefined);
  }
});

test('the database pattern and the name lists agree', () => {
  const names = [...CATEGORIES.map(({ name }) => name), ...DISTRICT_NAMES, ...Object.keys(DISTRICT_OF)];
  for (const name of names) for (const style of styles(name)) assert.match(style, namePattern(name));
  for (const one of CATEGORIES) for (const other of CATEGORIES) assert.equal(namePattern(one.name).test(other.name), one === other);
  assert.doesNotMatch('Barber shops and more', namePattern('Barber shops'));
  assert.doesNotMatch('anything', namePattern('.*'));
});
