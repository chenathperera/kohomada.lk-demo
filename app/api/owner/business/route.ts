import { getForOwner } from '@/lib/businesses';
import { fail, json, serverError } from '@/lib/http';
import { getOwner } from '@/lib/owner-auth';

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
