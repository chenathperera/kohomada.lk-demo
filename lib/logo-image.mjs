import sharp from 'sharp';

/**
 * Decodes the upload to prove it really is a PNG, JPG or WebP, then redraws it as a WebP that fits in a
 * square of `size` pixels. Redrawing removes hidden data such as photo locations. Returns null when it is
 * not a usable image. The contents decide, not the name: phones and browsers often save a WebP as ".jpg".
 */
export async function readImage(file, maxBytes, size) {
  if (!file.size || file.size > maxBytes || !/^image\/(png|jpeg|webp)$/.test(file.type)) return null;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 });
    const { format } = await image.metadata();
    if (!['png', 'jpeg', 'webp'].includes(format)) return null;
    return await image.rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 }).toBuffer();
  } catch {
    return null;
  }
}

export const readLogo = (file, maxBytes) => readImage(file, maxBytes, 512);
