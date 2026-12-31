import sharp from 'sharp';

/**
 * Decodes the upload to prove it really is a PNG, JPG or WebP, then redraws it as a small WebP. Redrawing
 * removes hidden data such as photo locations. Returns null when it is not a usable image.
 * The contents decide, not the name: phones and browsers often save a WebP picture as ".jpg".
 */
export async function readLogo(file, maxBytes) {
  if (!file.size || file.size > maxBytes || !/^image\/(png|jpeg|webp)$/.test(file.type)) return null;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 });
    const { format } = await image.metadata();
    if (!['png', 'jpeg', 'webp'].includes(format)) return null;
    return await image.rotate().resize(512, 512, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 }).toBuffer();
  } catch {
    return null;
  }
}
