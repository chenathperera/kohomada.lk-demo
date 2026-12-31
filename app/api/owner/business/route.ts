import { getForOwner, updateForOwner } from '@/lib/businesses';
import { fail, json, readJson, serverError } from '@/lib/http';
import { getOwner } from '@/lib/owner-auth';
import { ownerProfileUpdateSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** The business dashboard's data. The status is checked every time, so a later rejection closes the dashboard at once. */
export async function GET() {
  try {
    const owner = await getOwner();
    const own = owner && await getForOwner(owner);
    if (!own) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (own.status !== 'approved') return fail(403, own.status, 'This business is not approved.');
    return json({ business: own.business });
  } catch (error) {
    return serverError('GET /api/owner/business', error);
  }
}

/** Saves the owner's profile image, social links, photo gallery, and promotion banners. */
export async function PATCH(request: Request) {
  try {
    const owner = await getOwner();
    const own = owner && await getForOwner(owner);
    if (!own || !owner) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (own.status !== 'approved') return fail(403, own.status, 'This business is not approved.');
    const parsed = await readJson(request, ownerProfileUpdateSchema, 2_500_000);
    if (parsed.response) return parsed.response;
    const business = await updateForOwner(owner, parsed.data);
    if (!business) return fail(403, 'unapproved', 'This business is not approved.');
    return json({ business });
  } catch (error) {
    return serverError('PATCH /api/owner/business', error);
  }
}
