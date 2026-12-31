import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Writable } from 'node:stream';
import sharp from 'sharp';
import { readImage } from '../lib/logo-image.mjs';
import { createLogoStorage, LOCATION_FOLDER, LOGO_RECHECK_MS } from '../lib/logo-storage.mjs';

const MAX_BYTES = 3 * 1024 * 1024;
const env = { CLOUDINARY_CLOUD_NAME: 'unit-cloud', CLOUDINARY_API_KEY: 'test-key', CLOUDINARY_API_SECRET: 'test-secret' };
const folder = `${LOCATION_FOLDER}/weliweriya`;
const tomorrow = () => new Date(Date.now() + 2 * LOGO_RECHECK_MS);

/** Stands in for MongoDB and Cloudinary. `shown` holds the public IDs that a saved location uses. */
function fixture() {
  const records = new Map(), shown = new Set(), sent = [], destroyed = [];
  const collections = {
    logouploads: {
      async insertOne(record) { records.set(record._id, record); },
      find: ({ checkAfter }) => ({
        sort() { return this; },
        limit() { return this; },
        toArray: async () => [...records.values()].filter(row => row.checkAfter <= checkAfter.$lte),
      }),
      async updateOne({ _id }, { $set }) { Object.assign(records.get(_id), $set); },
      async deleteOne({ _id }) { records.delete(_id); },
      async createIndex() {},
    },
    locations: { findOne: async filter => shown.has(filter['heroImages.publicId']) ? { _id: 'location' } : null },
    businesses: { findOne: async () => assert.fail('A location photo was looked up as a logo') },
  };
  const uploader = {
    upload_stream(settings, callback) {
      sent.push(settings);
      return new Writable({
        write(chunk, encoding, done) { done(); },
        final(done) {
          callback(null, { public_id: settings.public_id, secure_url: `https://res.cloudinary.com/unit-cloud/image/upload/v1/${settings.public_id}.webp` });
          done();
        },
      });
    },
    async destroy(publicId) { destroyed.push(publicId); return { result: 'ok' }; },
  };
  const storage = createLogoStorage({ collection: name => collections[name] }, { env, uploader, log() {} });
  return { storage, records, shown, sent, destroyed };
}

test('photos are limited to 2560 px, and smaller ones are not enlarged', async () => {
  for (const [width, height, expected] of [[3200, 1800, [2560, 1440]], [1600, 900, [1600, 900]]]) {
    const photo = await sharp({ create: { width, height, channels: 3, background: '#336699' } }).jpeg().toBuffer();
    const output = await sharp(await readImage(new File([photo], 'town.jpg', { type: 'image/jpeg' }), MAX_BYTES, 2560)).metadata();
    assert.deepEqual([output.format, output.width, output.height], ['webp', ...expected]);
  }
});

test('photos go to the folder of their town, with more time than a logo', async () => {
  const f = fixture();
  const photo = await f.storage.save(Buffer.from('image'), { folder, timeout: 25_000 });
  assert.match(photo.publicId, /^kohomada\/locations\/weliweriya\/[a-f0-9-]{36}$/);
  assert.equal(photo.url, `https://res.cloudinary.com/unit-cloud/image/upload/f_auto,q_auto/v1/${photo.publicId}.webp`);
  assert.equal(f.sent[0].asset_folder, folder);
  assert.equal(f.sent[0].timeout, 25_000);
});

test('a photo is kept while its location uses it, and deleted once it was replaced', async () => {
  const f = fixture();
  const { publicId } = await f.storage.save(Buffer.from('image'), { folder });
  f.shown.add(publicId);
  await f.storage.discard(publicId);
  assert.equal((await f.storage.sweep({ apply: true, now: tomorrow() })).referenced, 1);
  assert.deepEqual(f.destroyed, []);
  f.shown.delete(publicId);
  await f.storage.discard(publicId);
  assert.deepEqual(f.destroyed, [publicId]);
});

test('photos from a form that was never saved are deleted a day later', async () => {
  const f = fixture();
  const { publicId } = await f.storage.save(Buffer.from('image'), { folder });
  assert.equal((await f.storage.sweep({ apply: true })).checked, 0);
  assert.equal((await f.storage.sweep({ apply: true, now: tomorrow() })).deleted, 1);
  assert.deepEqual(f.destroyed, [publicId]);
});

test('nothing outside the folders of this website can be deleted', async () => {
  const f = fixture(), id = '3f2b8c1e-7a4d-4e6f-9b0a-1c2d3e4f5a6b';
  const foreign = [`kohomada/locations/${id}`, `kohomada/locations/Weliweriya/${id}`, `kohomada/locations/../other/${id}`,
    `kohomada/locations/weliweriya/sub/${id}`, `other/locations/weliweriya/${id}`, 'kohomada/locations/weliweriya/town'];
  for (const _id of foreign) f.records.set(_id, { _id, checkAfter: new Date(0) });
  assert.equal((await f.storage.sweep({ apply: true, now: tomorrow() })).failed, foreign.length);
  assert.deepEqual(f.destroyed, []);
});
