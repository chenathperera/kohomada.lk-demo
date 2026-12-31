import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { load } from './load-config.mjs';

const { testimonials } = await load('testimonials');

test('every testimonial on show is marked as a sample, in both languages, and holds no rating', () => {
  assert.equal(testimonials().length, 6);
  for (const testimonial of testimonials()) {
    assert.equal(testimonial.sample, true);
    assert.deepEqual(Object.keys(testimonial).sort(), ['name', 'photo', 'sample', 'text', 'town']);
    for (const words of [testimonial.name, testimonial.town, testimonial.text]) assert.ok(words.en && /\p{Script=Sinhala}/u.test(words.si));
  }
});

test('each sample has its own small WebP picture on this site', async () => {
  const photos = testimonials().map(({ photo }) => photo);
  assert.equal(new Set(photos).size, photos.length);
  for (const photo of photos) {
    assert.match(photo, /^\/testimonials\/sample-\d\.webp$/);
    const { format, width, height, size } = await sharp(await sharp(new URL(`../public${photo}`, import.meta.url).pathname.replace(/^\/(?=[A-Z]:)/i, '')).toBuffer()).metadata();
    assert.deepEqual([format, width, height], ['webp', 160, 160]);
    assert.ok(size < 20_000);
  }
});

test('real testimonials take the place of every sample', () => {
  const real = [{ name: { en: 'A', si: 'A' }, town: { en: 'B', si: 'B' }, text: { en: 'C', si: 'C' }, photo: '/a.webp' }];
  assert.deepEqual(testimonials(real), real);
});
