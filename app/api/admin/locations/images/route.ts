import { HERO_IMAGE_MAX_BYTES, slugOf } from '@/config/locations';
import { getAdmin } from '@/lib/auth';
import { readHeroImage, saveHeroImage } from '@/lib/hero-images';
import { fail, json, readForm, serverError } from '@/lib/http';
import { logoStorageReady } from '@/lib/logo';
import { heroImageSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const maxDuration = 60; // seconds, for a slow upload to Cloudinary

/** Takes one image at a time: three together can be over the 4.5 MB that Vercel accepts in a request. */
export async function POST(request: Request) {
  try {
    if (!(await getAdmin())) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!logoStorageReady()) return fail(503, 'no_storage', 'Cloudinary is not set up on this server.');
    const { data, file, response } = await readForm(request, heroImageSchema, 'image', HERO_IMAGE_MAX_BYTES);
    if (response) return response;
    const image = file && await readHeroImage(file);
    if (!image) return fail(400, 'invalid', 'This file is not a PNG, JPG or WebP image.', ['image']);
    const saved = await saveHeroImage(image, slugOf(data.town));
    return saved ? json({ image: saved }, 201) : fail(502, 'not_stored', 'Cloudinary did not save the image. Please try again.');
  } catch (error) {
    return serverError('POST /api/admin/locations/images', error);
  }
}
