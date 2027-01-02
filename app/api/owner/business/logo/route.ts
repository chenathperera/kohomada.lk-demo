import { z } from 'zod';
import { LOGO_MAX_BYTES } from '@/config/registration';
import { getForOwner, setLogoForOwner } from '@/lib/businesses';
import { fail, isSameOrigin, json, readForm, serverError } from '@/lib/http';
import { deleteLogo, logoStorageReady, readLogo, saveLogo } from '@/lib/logo';
import { getOwner } from '@/lib/owner-auth';
import { withinLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** The signed-in owner of an approved business, or the error to send. The business always comes from their account. */
async function approvedOwner() {
  const owner = await getOwner();
  const own = owner && await getForOwner(owner);
  if (!own || !owner) return { response: fail(401, 'unauthenticated', 'Sign in to continue.') };
  return own.status === 'approved' ? { owner } : { response: fail(403, own.status, 'This business is not approved.') };
}

/** Adds the logo, or replaces the one that is there. */
export async function POST(request: Request) {
  try {
    const { owner, response } = await approvedOwner();
    if (response) return response;
    if (!logoStorageReady()) return fail(503, 'no_storage', 'Logo upload is not set up on this server.');
    const form = await readForm(request, z.strictObject({}), 'logo', LOGO_MAX_BYTES);
    if (form.response) return form.response;
    if (!(await withinLimit(request, 'logo', 20, 60))) return fail(429, 'too_many', 'Too many uploads. Please try again in an hour.');
    const image = form.file && await readLogo(form.file);
    if (!image) return fail(400, 'invalid', 'The logo is not a PNG, JPG or WebP image.', ['logo']);
    const logo = await saveLogo(image);
    if (!logo) return fail(502, 'not_stored', 'The logo could not be stored. Please try again.');

    // If this write fails without an answer it may still have been saved, so the delayed sweep decides about the file.
    const saved = await setLogoForOwner(owner, logo);
    if (!saved) {
      deleteLogo(logo.publicId);
      return fail(403, 'unapproved', 'This business is not approved.');
    }
    if (saved.replaced) deleteLogo(saved.replaced);
    return json({ business: saved.business });
  } catch (error) {
    return serverError('POST /api/owner/business/logo', error);
  }
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return fail(403, 'bad_origin', 'This request was blocked.');
  try {
    const { owner, response } = await approvedOwner();
    if (response) return response;
    const saved = await setLogoForOwner(owner, null);
    if (!saved) return fail(403, 'unapproved', 'This business is not approved.');
    if (saved.replaced) deleteLogo(saved.replaced);
    return json({ business: saved.business });
  } catch (error) {
    return serverError('DELETE /api/owner/business/logo', error);
  }
}
