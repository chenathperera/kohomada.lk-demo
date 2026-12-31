// Checks that the website's Cloudinary key can add, show and delete a logo. It uses one temporary picture with
// a random name in kohomada/businesses, never lists or changes any other file, and needs no database.
// Reads .env.local, or .env.production.local with --production.
import { subscribe } from 'node:diagnostics_channel';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';
import { CLOUDINARY_KEYS } from '../lib/cloudinary-env.mjs';
import { readLogo } from '../lib/logo-image.mjs';
import { createLogoStorage, logoStorageReady } from '../lib/logo-storage.mjs';

const file = process.argv.includes('--production') ? '.env.production.local' : '.env.local';
let env = {}, reason = '', removed;
const hide = text => [env.CLOUDINARY_API_SECRET, env.CLOUDINARY_API_KEY].filter(Boolean)
  .reduce((clean, value) => clean.replaceAll(value, '[hidden]'), String(text));
const say = (step, ok, detail) => {
  console.log(`${step.padEnd(8)}${ok ? 'OK' : 'FAILED'}${detail ? `  ${hide(detail)}` : ''}`);
  if (!ok) process.exitCode = 1;
};

// The SDK drops the text of a 403 answer. Cloudinary repeats it in a header, which says what is missing.
subscribe('http.client.response.finish', ({ response }) => {
  const text = response.headers['x-cld-error'];
  if (text) reason ||= `HTTP ${response.statusCode}: ${text}`;
});

try {
  const saved = parseEnv(readFileSync(file, 'utf8'));
  env = Object.fromEntries(CLOUDINARY_KEYS.map(key => [key, saved[key] ?? '']));
  if (!logoStorageReady(env)) throw new Error(`The three CLOUDINARY_ settings are not all set in ${file}.`);

  const noDatabase = { collection: () => ({ insertOne: async () => {}, findOne: async () => null }) };
  const storage = createLogoStorage(noDatabase, {
    env,
    log: message => { reason ||= message; },
    uploader: {
      upload_stream: (options, done) => cloudinary.uploader.upload_stream(options, done),
      destroy: async (id, options) => { removed = await cloudinary.uploader.destroy(id, options); return removed; },
    },
  });

  const png = await sharp({ create: { width: 16, height: 16, channels: 3, background: '#268f93' } }).png().toBuffer();
  const logo = await storage.save(await readLogo(new File([png], 'test.png', { type: 'image/png' }), 2 * 1024 * 1024));
  say('Upload', Boolean(logo), logo ? '' : reason);

  if (logo) {
    try {
      const picture = await fetch(logo.url, { headers: { accept: 'image/webp' }, signal: AbortSignal.timeout(15_000) });
      const { width, height, format } = picture.ok ? await sharp(Buffer.from(await picture.arrayBuffer())).metadata() : {};
      say('View', width === 16 && height === 16, picture.ok ? `${format}, ${width} x ${height}` : `HTTP ${picture.status}: ${picture.headers.get('x-cld-error') ?? 'no reason given'}`);
    } finally {
      reason = '';
      await storage.discard(logo.publicId);
      // The same picture at an address nobody has opened yet, so no cached copy can answer.
      const gone = await fetch(logo.url.replace('f_auto,q_auto/', ''), { signal: AbortSignal.timeout(15_000) });
      say('Delete', removed?.result === 'ok' && gone.status === 404, removed?.result === 'ok' ? `address now answers HTTP ${gone.status}` : `${reason} Delete it by hand: ${logo.publicId}`);
    }
  }
} catch (error) {
  say('Check', false, error.message);
}
