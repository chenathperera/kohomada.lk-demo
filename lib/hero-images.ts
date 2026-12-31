import 'server-only';
import { after } from 'next/server';
import mongoose from 'mongoose';
import { HERO_IMAGE_MAX_BYTES } from '@/config/locations';
import type { HeroImage } from '@/models/Location';
import { connectToDatabase } from './mongodb';
import { readImage } from './logo-image.mjs';
import { createLogoStorage, LOCATION_FOLDER, LOGO_RECHECK_MS } from './logo-storage.mjs';

/** Large enough for a wide desktop screen. Visitors get smaller copies made by Cloudinary. */
const MASTER_SIZE = 2560;

export const readHeroImage = (file: File): Promise<Buffer | null> => readImage(file, HERO_IMAGE_MAX_BYTES, MASTER_SIZE);

/** The record kept for every upload. `url` is there while a location may still be saved with the image. */
const uploads = () => mongoose.connection.db!.collection<{ _id: string; checkAfter: Date; url?: string }>('logouploads');

async function storage() {
  await connectToDatabase();
  return createLogoStorage(mongoose.connection.db!, { later: task => after(task) });
}

/** Stores one image in the location's own folder. Null when Cloudinary did not take it. */
export async function saveHeroImage(image: Buffer, slug: string): Promise<HeroImage | null> {
  const saved = await (await storage()).save(image, { folder: `${LOCATION_FOLDER}/${slug}`, timeout: 25_000 });
  if (saved) await uploads().updateOne({ _id: saved.publicId }, { $set: { url: saved.url } });
  return saved;
}

/** Turns the public IDs sent by the form into images, in the same order. Null if one was not uploaded here. */
export async function findHeroImages(publicIds: string[], current: HeroImage[] = []): Promise<HeroImage[] | null> {
  await connectToDatabase();
  const known = new Map(current.map(image => [image.publicId, image.url]));
  const wanted = publicIds.filter(id => !known.has(id));
  if (wanted.length) {
    for (const { _id, url } of await uploads().find({ _id: { $in: wanted }, url: { $exists: true } }).toArray()) known.set(_id, url!);
  }
  const images = publicIds.flatMap(publicId => known.has(publicId) ? [{ publicId, url: known.get(publicId)! }] : []);
  return images.length === publicIds.length ? images : null;
}

/** Releases photos this database uploaded once the admin has the answer. Imported references share the source asset. */
export function releaseHeroImages(publicIds: string[]): void {
  if (!publicIds.length) return;
  after(async () => {
    try {
      const { discard } = await storage();
      const checkAfter = new Date(Date.now() + LOGO_RECHECK_MS);
      for (const publicId of publicIds) {
        const { matchedCount } = await uploads().updateOne({ _id: publicId }, { $set: { checkAfter }, $unset: { url: '' } });
        if (matchedCount) await discard(publicId);
      }
    } catch {
      console.error('[images] Cleanup deferred. Run the logo cleanup command to retry.');
    }
  });
}
