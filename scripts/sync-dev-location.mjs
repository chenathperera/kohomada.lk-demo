// Preview: node scripts/sync-dev-location.mjs
// Apply:   node scripts/sync-dev-location.mjs --apply
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual, parseEnv } from 'node:util';
import mongoose from 'mongoose';
import { validateProductionMongoUri, safeDatabaseError } from '../lib/mongodb-config.mjs';

const slug = 'weliweriya';
const fields = { town: 1, district: 1, slug: 1, heroImages: 1, isActive: 1, createdAt: 1, updatedAt: 1 };
const envUri = file => parseEnv(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')).MONGODB_URI;
class SyncError extends Error {}

function developmentUri() {
  const uri = envUri('.env.local');
  let target;
  try { target = new URL(uri); } catch { throw new SyncError('.env.local needs a valid local MongoDB URI.'); }
  if (target.protocol !== 'mongodb:' || !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
      target.pathname !== '/kohomada_dev' || target.hash) {
    throw new SyncError('The destination must be the loopback MongoDB database kohomada_dev.');
  }
  return uri;
}

function cloudinaryPhoto(image) {
  if (typeof image?.publicId !== 'string' || !image.publicId || typeof image.url !== 'string') return false;
  try {
    const url = new URL(image.url);
    return url.protocol === 'https:' && url.hostname === 'res.cloudinary.com' && !url.username && !url.password;
  } catch { return false; }
}

// A local copy can have its own ID and timestamps. Leave it alone if the visible data matches.
function sameLocation(first, second) {
  return ['town', 'district', 'slug', 'heroImages', 'isActive'].every(key => isDeepStrictEqual(first[key], second[key]));
}

let source, destination;
try {
  const args = process.argv.slice(2);
  const apply = args.length === 1 && args[0] === '--apply';
  if (args.length && !apply) throw new SyncError('Use no arguments to preview, or --apply to insert the location.');

  const devUri = developmentUri();
  const atlasUri = validateProductionMongoUri(envUri('.env.production.local'));
  const options = { serverSelectionTimeoutMS: 8000, maxPoolSize: 2 };
  source = new mongoose.mongo.MongoClient(atlasUri, options);
  destination = new mongoose.mongo.MongoClient(devUri, { ...options, directConnection: true });
  const local = destination.db('kohomada_dev');
  const locations = local.collection('locations');

  const record = await source.db('kohomada').collection('locations').findOne({ slug }, { projection: fields });
  if (!record || record.town !== 'Weliweriya' || record.district !== 'Gampaha' || record.isActive !== true ||
      !Array.isArray(record.heroImages) || record.heroImages.length !== 3 || !record.heroImages.every(cloudinaryPhoto) ||
      new Set(record.heroImages.map(image => image.publicId)).size !== 3 ||
      !(record.createdAt instanceof Date) || !(record.updatedAt instanceof Date)) {
    throw new SyncError('Atlas does not contain the expected active Weliweriya record with three Cloudinary photos.');
  }

  const [matches, trackedPhoto] = await Promise.all([
    locations.find({ $or: [{ slug }, { _id: record._id }] }, { projection: fields }).limit(2).toArray(),
    local.collection('logouploads').findOne({ _id: { $in: record.heroImages.map(image => image.publicId) } }, { projection: { _id: 1 } }),
  ]);
  if (trackedPhoto) throw new SyncError('Development already tracks a source photo as a local upload. Check asset ownership before copying.');
  if (matches.length > 1 || (matches[0] && !sameLocation(matches[0], record))) {
    throw new SyncError('An existing development location conflicts with the Atlas record. Review the local record before copying.');
  }

  console.log(`Atlas source: ${record.town}, ${record.district} (${slug}), active, ${record.heroImages.length} existing Cloudinary photos.`);
  if (matches.length) {
    console.log('kohomada_dev already has the matching location. No changes needed.');
  } else if (!apply) {
    console.log('Dry run: --apply would ensure a unique slug index and insert one location into kohomada_dev.');
  } else {
    await locations.createIndex({ slug: 1 }, { unique: true });
    const result = await locations.updateOne({ slug }, { $setOnInsert: record }, { upsert: true });
    const saved = await locations.findOne({ slug }, { projection: fields });
    if (!saved || !sameLocation(saved, record)) throw new SyncError('The development record changed during the copy. Review it before retrying.');
    console.log(result.upsertedCount ? 'Inserted Weliweriya into kohomada_dev.' : 'kohomada_dev already has the matching location.');
  }
} catch (error) {
  console.error(error instanceof SyncError ? error.message : safeDatabaseError(error));
  process.exitCode = 1;
} finally {
  await Promise.allSettled([source?.close(), destination?.close()]);
}
