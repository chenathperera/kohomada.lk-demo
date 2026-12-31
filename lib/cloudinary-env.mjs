import { parseEnv } from 'node:util';

export const CLOUDINARY_KEYS = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];

/** Replace only these three entries; refuse any change to an unrelated parsed variable. */
export function updateCloudinaryEnv(current, values) {
  if (!/^[a-z0-9-]+$/.test(values.CLOUDINARY_CLOUD_NAME ?? '') ||
      !/^\d{8,64}$/.test(values.CLOUDINARY_API_KEY ?? '') ||
      !/^[A-Za-z0-9_-]{8,512}$/.test(values.CLOUDINARY_API_SECRET ?? '')) {
    throw new Error('Invalid Cloudinary credential format.');
  }
  const newline = current.includes('\r\n') ? '\r\n' : '\n';
  const before = parseEnv(current);
  let next = current.replace(/^(?:export[ \t]+)?CLOUDINARY_(?:CLOUD_NAME|API_KEY|API_SECRET)[ \t]*=[^\r\n]*(?:\r?\n|$)/gm, '');
  if (next && !next.endsWith('\n')) next += newline;
  next += CLOUDINARY_KEYS.map(key => `${key}=${values[key]}`).join(newline) + newline;
  const after = parseEnv(next);
  const unrelated = object => Object.fromEntries(Object.entries(object).filter(([key]) => !CLOUDINARY_KEYS.includes(key)));
  if (JSON.stringify(unrelated(before)) !== JSON.stringify(unrelated(after)) ||
      CLOUDINARY_KEYS.some(key => after[key] !== values[key])) {
    throw new Error('Environment preservation check failed.');
  }
  return next;
}
