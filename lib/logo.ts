import 'server-only';
import { after } from 'next/server';
import mongoose from 'mongoose';
import { LOGO_MAX_BYTES } from '@/config/registration';
import { connectToDatabase } from './mongodb';
import { readLogo as decodeLogo } from './logo-image.mjs';
import { createLogoStorage, logoStorageReady } from './logo-storage.mjs';

export { logoStorageReady };
export type StoredLogo = { url: string; publicId: string };

export const readLogo = (file: File): Promise<Buffer | null> => decodeLogo(file, LOGO_MAX_BYTES);

async function storage() {
  await connectToDatabase();
  return createLogoStorage(mongoose.connection.db!, { later: task => after(task) });
}

export async function saveLogo(image: Buffer): Promise<StoredLogo | null> {
  return (await storage()).save(image);
}

/** Runs once the visitor has the answer. The persistent reservation keeps failed cleanup retryable. */
export function deleteLogo(publicId: string): void {
  after(async () => {
    try {
      await (await storage()).discard(publicId);
    } catch {
      console.error('[logo] Cleanup deferred. Run the logo cleanup command to retry.');
    }
  });
}

/** Best effort after registrations and location changes; durable records survive process termination and retries. */
export async function cleanupLogos(): Promise<void> {
  if (!logoStorageReady()) return;
  try {
    const result = await (await storage()).sweep({ apply: true, limit: 1 });
    if (result.failed) console.error('[logo] Cleanup deferred. Run the logo cleanup command to retry.');
  } catch {
    console.error('[logo] Cleanup deferred. Run the logo cleanup command to retry.');
  }
}
