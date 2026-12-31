import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Writable } from 'node:stream';
import sharp from 'sharp';
import { readLogo } from '../lib/logo-image.mjs';
import { createLogoStorage, logoStorageReady, LOGO_IN_USE_RECHECK_MS, LOGO_RECHECK_MS } from '../lib/logo-storage.mjs';

const MAX_BYTES = 2 * 1024 * 1024;
const env = { CLOUDINARY_CLOUD_NAME: 'unit-cloud', CLOUDINARY_API_KEY: 'test-key', CLOUDINARY_API_SECRET: 'test-secret' };
const future = () => new Date(Date.now() + 2 * LOGO_RECHECK_MS);
const source = () => sharp({ create: { width: 800, height: 400, channels: 4, background: '#33669980' } });

for (const [format, mime] of [['png', 'image/png'], ['jpeg', 'image/jpeg'], ['webp', 'image/webp']]) {
  test(`${format}: accepts real images, caps dimensions and strips metadata`, async () => {
    const input = await source()[format]().withMetadata().toBuffer();
    const output = await readLogo(new File([input], 'logo.bin', { type: mime }), MAX_BYTES);
    assert.ok(Buffer.isBuffer(output));
    const metadata = await sharp(output).metadata();
    assert.equal(metadata.format, 'webp');
    assert.equal(metadata.width, 512);
    assert.equal(metadata.height, 256);
    assert.equal(metadata.exif, undefined);
    assert.equal(metadata.icc, undefined);
  });
}

test('2 MB is accepted; anything larger and zero-byte files are rejected', async () => {
  const png = await source().png().toBuffer();
  const exact = new File([png, Buffer.alloc(MAX_BYTES - png.length)], 'logo.png', { type: 'image/png' });
  assert.ok(await readLogo(exact, MAX_BYTES));
  assert.equal(await readLogo(new File([Buffer.alloc(MAX_BYTES + 1)], 'logo.png', { type: 'image/png' }), MAX_BYTES), null);
  assert.equal(await readLogo(new File([], 'logo.png', { type: 'image/png' }), MAX_BYTES), null);
});

test('a real picture is accepted when its name claims another accepted type', async () => {
  const webp = await source().webp().toBuffer();
  assert.equal((await sharp(await readLogo(new File([webp], 'logo.jpg', { type: 'image/jpeg' }), MAX_BYTES)).metadata()).format, 'webp');
});

test('rejects corrupt data, unsupported formats and SVG or GIF disguised as PNG', async () => {
  const png = await source().png().toBuffer();
  const cases = [
    new File(['not an image'], 'logo.jpg', { type: 'image/jpeg' }),
    new File([png.subarray(0, 24)], 'logo.png', { type: 'image/png' }),
    new File([png], 'logo.png', { type: 'application/octet-stream' }),
    new File(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'], 'logo.png', { type: 'image/png' }),
    new File([await source().gif().toBuffer()], 'logo.gif', { type: 'image/gif' }),
    new File([await source().gif().toBuffer()], 'logo.png', { type: 'image/png' }),
  ];
  for (const file of cases) assert.equal(await readLogo(file, MAX_BYTES), null);
});

function fixture(options = {}) {
  const reservations = new Map(), references = new Set(), sent = [], destroyed = [], logs = [], writes = [];
  const state = { ...options, reads: 0 };
  const uploads = {
    async insertOne(record) {
      if (state.reserveError) throw new Error('Database not available');
      reservations.set(record._id, record);
      writes.push('insert');
    },
    find(filter) {
      let limit = Infinity;
      return {
        sort() { return this; },
        limit(value) { limit = value; return this; },
        async toArray() {
          return [...reservations.values()].filter(row => row.checkAfter <= filter.checkAfter.$lte)
            .sort((a, b) => a.checkAfter - b.checkAfter).slice(0, limit);
        },
      };
    },
    async updateOne(filter, update) { Object.assign(reservations.get(filter._id), update.$set); writes.push('update'); },
    async deleteOne(filter) { reservations.delete(filter._id); writes.push('delete'); },
    async createIndex() { writes.push('index'); },
  };
  const businesses = {
    async findOne(filter, settings) {
      state.reads++;
      assert.equal(settings.readPreference, 'primary');
      if (state.readError) throw new Error('Database read failed');
      if (state.referenceOnRead === state.reads) references.add(filter['formData.logoPublicId']);
      return references.has(filter['formData.logoPublicId']) ? { _id: 'business' } : null;
    },
  };
  const database = { collection: name => name === 'logouploads' ? uploads : businesses };
  const uploader = {
    upload_stream(settings, callback) {
      assert.ok(reservations.has(settings.public_id), 'Reservation must exist before any upload');
      sent.push(settings);
      return new Writable({
        write(chunk, encoding, done) { assert.ok(chunk.length); done(); },
        final(done) {
          if (state.streamError) { done(new Error('Sensitive stream failure')); return; }
          if (state.uploadError) callback(Object.assign(new Error('Sensitive provider failure'), { http_code: 403 }));
          else callback(null, {
            public_id: settings.public_id,
            secure_url: `${state.insecure ? 'http' : 'https'}://res.cloudinary.com/unit-cloud/image/upload/v123/${settings.public_id}.webp`,
          });
          done();
        },
      });
    },
    async destroy(publicId, settings) {
      destroyed.push({ publicId, settings });
      if (state.destroyError) throw new Error('Sensitive deletion failure');
      return { result: state.destroyResult ?? 'ok' };
    },
  };
  const storage = createLogoStorage(database, { env: options.env ?? env, uploader, log: (...args) => logs.push(args), later: options.later });
  return { storage, reservations, references, sent, destroyed, logs, writes, state };
}

test('all three server variables are required; no upload or reservation without them', async () => {
  assert.equal(logoStorageReady(env), true);
  for (const key of Object.keys(env)) {
    const partial = { ...env, [key]: ' ' };
    assert.equal(logoStorageReady(partial), false);
    const f = fixture({ env: partial });
    assert.equal(await f.storage.save(Buffer.from('image')), null);
    assert.equal(f.sent.length + f.reservations.size, 0);
  }
});

test('authenticated uploads use unique app-owned IDs and return only optimized HTTPS URL and ID', async () => {
  const f = fixture();
  const logos = await Promise.all(Array.from({ length: 5 }, () => f.storage.save(Buffer.from('image'))));
  assert.equal(new Set(logos.map(logo => logo.publicId)).size, 5);
  for (const logo of logos) {
    assert.deepEqual(Object.keys(logo).sort(), ['publicId', 'url']);
    assert.match(logo.publicId, /^kohomada\/businesses\//);
    assert.equal(logo.url, `https://res.cloudinary.com/unit-cloud/image/upload/f_auto,q_auto/v123/${logo.publicId}.webp`);
    assert.deepEqual(Object.keys(f.reservations.get(logo.publicId)).sort(), ['_id', 'checkAfter']);
  }
  for (const settings of f.sent) {
    assert.equal(settings.api_key, env.CLOUDINARY_API_KEY);
    assert.equal(settings.api_secret, env.CLOUDINARY_API_SECRET);
    assert.equal(settings.asset_folder, 'kohomada/businesses');
    assert.equal(settings.overwrite, false);
    assert.equal(settings.resource_type, 'image');
    assert.equal(settings.type, 'upload');
    assert.equal(settings.timeout, 10_000);
    assert.equal(settings.upload_preset, undefined);
  }
});

test('failed reservation prevents Cloudinary upload', async () => {
  const f = fixture({ reserveError: true });
  await assert.rejects(f.storage.save(Buffer.from('image')));
  assert.equal(f.sent.length, 0);
});

for (const failure of ['uploadError', 'streamError', 'insecure']) {
  test(`${failure}: fallback, immediate cleanup and durable retry without sensitive logs`, async () => {
    const f = fixture({ [failure]: true, destroyError: true });
    assert.equal(await f.storage.save(Buffer.from('image')), null);
    assert.equal(f.destroyed.length, 1);
    assert.equal(f.reservations.size, 1);
    assert.ok(f.logs.length);
    assert.ok(f.logs.every(args => args.length === 1 && typeof args[0] === 'string' && !args[0].includes('Sensitive')));
    assert.match(f.logs[0][0], failure === 'uploadError' ? /\(HTTP 403\)/ : /\(no valid answer\)/);
    f.state.destroyError = false;
    const result = await f.storage.sweep({ apply: true, now: future() });
    assert.equal(result.deleted, 1);
    assert.equal(f.reservations.size, 0);
  });
}

test('the visitor is answered before the cleanup of a failed upload starts', async () => {
  const waiting = [];
  const f = fixture({ uploadError: true, later: task => { waiting.push(task); } });
  assert.equal(await f.storage.save(Buffer.from('image')), null);
  assert.equal(f.destroyed.length, 0);
  await waiting[0]();
  assert.equal(f.destroyed.length, 1);
});

test('failed registration cleans up by public ID and invalidates cached derivatives', async () => {
  const f = fixture();
  const logo = await f.storage.save(Buffer.from('image'));
  await f.storage.discard(logo.publicId);
  assert.equal(f.destroyed[0].publicId, logo.publicId);
  assert.equal(f.destroyed[0].settings.invalidate, true);
  assert.equal(f.reservations.size, 1, 'Keep reservation to catch late remote completion');
});

test('unknown DB outcome, database outage and referenced logos never trigger deletion', async () => {
  const f = fixture();
  const logo = await f.storage.save(Buffer.from('image'));
  f.references.add(logo.publicId);
  await f.storage.discard(logo.publicId);
  let result = await f.storage.sweep({ apply: true, now: future() });
  assert.equal(result.referenced, 1);
  assert.equal(f.destroyed.length, 0);
  assert.equal(f.reservations.size, 1);
  f.state.readError = true;
  await f.storage.discard(logo.publicId);
  result = await f.storage.sweep({ apply: true, now: new Date(Date.now() + 2 * LOGO_IN_USE_RECHECK_MS) });
  assert.equal(result.failed, 1);
  assert.equal(f.destroyed.length, 0);
});

test('a crash before registration is recovered after the grace period; dry-run makes no changes', async () => {
  const f = fixture();
  await f.storage.save(Buffer.from('image'));
  assert.equal((await f.storage.sweep({ apply: true })).checked, 0);
  f.writes.length = 0;
  const preview = await f.storage.sweep({ now: future() });
  assert.equal(preview.orphaned, 1);
  assert.equal(preview.deleted, 0);
  assert.equal(f.writes.length + f.destroyed.length, 0);
  assert.equal((await f.storage.sweep({ apply: true, now: future() })).deleted, 1);
});

test('logos from deleted businesses are discovered without scanning unrelated Cloudinary assets', async () => {
  const f = fixture();
  const logo = await f.storage.save(Buffer.from('image'));
  f.references.add(logo.publicId);
  await f.storage.sweep({ apply: true, now: future() });
  f.references.delete(logo.publicId);
  // Logos in use are looked at once a month, so they do not hold up the cleanup of unused ones.
  assert.equal((await f.storage.sweep({ apply: true, now: new Date(Date.now() + 4 * LOGO_RECHECK_MS) })).checked, 0);
  const result = await f.storage.sweep({ apply: true, now: new Date(Date.now() + 2 * LOGO_IN_USE_RECHECK_MS) });
  assert.equal(result.deleted, 1);
});

test('a fresh reference discovered just before destruction protects the logo', async () => {
  const f = fixture({ referenceOnRead: 2 });
  await f.storage.save(Buffer.from('image'));
  await f.storage.sweep({ apply: true, now: future() });
  assert.equal(f.destroyed.length, 0);
  assert.equal(f.reservations.size, 1);
});

test('unconfirmed deletion is retried and unmanaged IDs are never destroyed', async () => {
  const f = fixture({ destroyResult: 'error' });
  await f.storage.save(Buffer.from('image'));
  f.reservations.set('another-app/image', { _id: 'another-app/image', checkAfter: new Date(0) });
  const result = await f.storage.sweep({ apply: true, now: future() });
  assert.equal(result.failed, 2);
  assert.equal(f.reservations.size, 2);
  assert.equal(f.destroyed.length, 1);
  assert.match(f.destroyed[0].publicId, /^kohomada\/businesses\//);
});
