// Shared by the server-only Next.js wrapper and the local maintenance script.
// Never import this module from a client component or public-site script.
import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';

export const LOGO_FOLDER = 'kohomada/businesses';
export const LOCATION_FOLDER = 'kohomada/locations';
export const LOGO_RECHECK_MS = 24 * 60 * 60 * 1000;
// Logos in use are looked at less often, so they cannot hold up the cleanup of unused ones.
export const LOGO_IN_USE_RECHECK_MS = 30 * LOGO_RECHECK_MS;
const UUID = '[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}';
/** The images this app manages, and the saved field that shows one is still in use. */
const KINDS = [
  { id: new RegExp(`^${LOGO_FOLDER}/${UUID}$`), collection: 'businesses', field: 'formData.logoPublicId' },
  { id: new RegExp(`^${LOCATION_FOLDER}/[a-z0-9]+(?:-[a-z0-9]+)*/${UUID}$`), collection: 'locations', field: 'heroImages.publicId' },
];

export const logoStorageReady = (env = process.env) => Boolean(
  env.CLOUDINARY_CLOUD_NAME?.trim() && env.CLOUDINARY_API_KEY?.trim() && env.CLOUDINARY_API_SECRET?.trim(),
);

/**
 * @param {import('mongodb').Db} database
 * `later` runs the cleanup after a failed upload. The website uses it to answer the visitor first.
 */
export function createLogoStorage(database, { env = process.env, uploader = cloudinary.uploader, log = console.error, later = task => task() } = {}) {
  // No TTL: failed deletions must remain retryable. Records also track logos after listing removal.
  // Location images are recorded here too, so one cleanup covers both.
  const uploads = database.collection('logouploads');
  const credentials = () => {
    if (!logoStorageReady(env)) throw new Error('Logo storage is not configured.');
    return {
      cloud_name: env.CLOUDINARY_CLOUD_NAME.trim(), api_key: env.CLOUDINARY_API_KEY.trim(),
      api_secret: env.CLOUDINARY_API_SECRET.trim(), secure: true, signature_algorithm: 'sha256',
      timeout: 10_000, // slow storage must not hold up a registration for long
    };
  };

  /** A fresh primary database read. Refuses every ID that this app did not generate. */
  async function inUse(publicId) {
    const kind = KINDS.find(({ id }) => id.test(publicId));
    if (!kind) throw new Error('Unmanaged image ID.');
    return Boolean(await database.collection(kind.collection)
      .findOne({ [kind.field]: publicId }, { projection: { _id: 1 }, readPreference: 'primary' }));
  }

  async function removeIfUnused(publicId) {
    // An uncertain/failed write may actually have committed. Never delete on a failed DB read.
    if (await inUse(publicId)) return false;
    const result = await uploader.destroy(publicId, { ...credentials(), resource_type: 'image', type: 'upload', invalidate: true });
    if (!['ok', 'not found'].includes(result?.result)) throw new Error('Image deletion was not confirmed.');
    return true;
  }

  /**
   * @param {Buffer} image
   * @param {{ folder?: string, timeout?: number }} [options]
   */
  async function save(image, { folder = LOGO_FOLDER, timeout } = {}) {
    if (!logoStorageReady(env)) return null;
    const publicId = `${folder}/${randomUUID()}`;
    // Reserve before the external call, covering timeouts and terminated server invocations.
    await uploads.insertOne({ _id: publicId, checkAfter: new Date(Date.now() + LOGO_RECHECK_MS) });
    try {
      const result = await new Promise((resolve, reject) => {
        const stream = uploader.upload_stream({
          ...credentials(), ...(timeout && { timeout }), public_id: publicId, asset_folder: folder,
          resource_type: 'image', type: 'upload', format: 'webp', allowed_formats: ['webp'],
          overwrite: false, unique_filename: false, use_filename: false,
        }, (error, uploaded) => error ? reject(error) : resolve(uploaded));
        stream.on('error', reject);
        stream.end(image);
      });
      const url = new URL(result.secure_url);
      const prefix = `/${env.CLOUDINARY_CLOUD_NAME.trim()}/image/upload/`;
      if (result.public_id !== publicId || url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com' ||
          !url.pathname.startsWith(prefix) || url.username || url.password || url.search || url.hash) {
        throw new Error('Unexpected image upload response.');
      }
      // Keep the versioned HTTPS delivery URL, with browser-aware format and quality selection.
      url.pathname = url.pathname.replace('/image/upload/', '/image/upload/f_auto,q_auto/');
      return { url: url.href, publicId };
    } catch (error) {
      // SDK errors may contain credentials or request details, so only the status number is logged.
      const code = error?.http_code;
      const status = code === 499 ? 'no answer in time' : Number.isInteger(code) ? `HTTP ${code}` : 'no valid answer';
      log(`[images] Upload to ${folder} failed (${status}). It was not saved.`);
      await later(() => discard(publicId));
      return null;
    }
  }

  async function discard(publicId) {
    try {
      await removeIfUnused(publicId);
      // Keep the reservation until the 24-hour sweep, even on "not found": an upload that
      // timed out locally may still complete remotely after this immediate deletion attempt.
    } catch {
      log('[images] Cleanup deferred. Run the logo cleanup command to retry.');
    }
  }

  /** Reconcile a bounded batch. Dry-run is the CLI default; no Cloudinary calls in that mode. */
  async function sweep({ apply = false, limit = 100, now = new Date() } = {}) {
    const summary = { checked: 0, referenced: 0, orphaned: 0, deleted: 0, failed: 0 };
    if (apply) {
      credentials();
      await uploads.createIndex({ checkAfter: 1 });
    }
    const pending = await uploads.find({ checkAfter: { $lte: now } }).sort({ checkAfter: 1 }).limit(limit).toArray();
    for (const record of pending) {
      summary.checked++;
      try {
        if (await inUse(record._id)) {
          summary.referenced++;
          if (apply) await uploads.updateOne({ _id: record._id }, { $set: { checkAfter: new Date(now.getTime() + LOGO_IN_USE_RECHECK_MS) } });
        } else {
          summary.orphaned++;
          if (apply) {
            // Recheck before destroying. Pending, approved and rejected listings all keep logos.
            if (await removeIfUnused(record._id)) {
              await uploads.deleteOne({ _id: record._id });
              summary.deleted++;
            } else {
              await uploads.updateOne({ _id: record._id }, { $set: { checkAfter: new Date(now.getTime() + LOGO_IN_USE_RECHECK_MS) } });
            }
          }
        }
      } catch {
        summary.failed++;
        if (apply) {
          await uploads.updateOne({ _id: record._id }, { $set: { checkAfter: new Date(now.getTime() + 60 * 60 * 1000) } })
            .catch(() => {});
        }
      }
    }
    return summary;
  }

  return { save, discard, sweep };
}
