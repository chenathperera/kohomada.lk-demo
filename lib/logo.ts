import 'server-only';
import { del, put } from '@vercel/blob';
import sharp from 'sharp';
import { LOGO_MAX_BYTES } from '@/config/registration';

/** Vercel sets these when a Blob store is connected to the project. Until then logos cannot be kept. */
export const logoStorageReady = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

/**
 * Decodes the upload to prove it really is a PNG, JPG or WebP, then redraws it as a small WebP.
 * Redrawing removes hidden data such as photo locations. Returns null when it is not a usable image.
 */
export async function readLogo(file: File): Promise<Buffer | null> {
  if (!file.size || file.size > LOGO_MAX_BYTES) return null;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 });
    const { format } = await image.metadata();
    if (!['png', 'jpeg', 'webp'].includes(format ?? '')) return null;
    return await image.rotate().resize(512, 512, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
  } catch {
    return null;
  }
}

// Slow storage must not hold up a registration, which is saved without its logo instead.
const patience = () => AbortSignal.timeout(5_000);

/** Stores the logo and returns its address, or null when it could not be stored. */
export async function saveLogo(image: Buffer): Promise<string | null> {
  if (!logoStorageReady()) return null;
  try {
    const { url } = await put('business-logos/logo.webp', image, {
      access: 'public', addRandomSuffix: true, contentType: 'image/webp', abortSignal: patience(),
    });
    return url;
  } catch {
    console.error('[logo] The logo could not be stored. Check the Blob store connected to this project.');
    return null;
  }
}

export const deleteLogo = (url: string) => del(url, { abortSignal: patience() }).catch(() => console.error('[logo] An unused logo could not be deleted.'));
