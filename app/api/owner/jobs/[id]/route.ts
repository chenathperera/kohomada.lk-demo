import { fail, isSameOrigin, json, serverError } from '@/lib/http';
import { deleteJob } from '@/lib/jobs';
import { getOwner } from '@/lib/owner-auth';
import { objectIdSchema } from '@/lib/validation';

/** Takes down one of the signed-in owner's own vacancies. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const owner = await getOwner();
    if (!owner) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!isSameOrigin(request)) return fail(403, 'bad_origin', 'This request was blocked.');
    const { id } = await params;
    const deleted = objectIdSchema.safeParse(id).success && await deleteJob(owner.businessId, id);
    return deleted ? json({ deleted: true }) : fail(404, 'not_found', 'This vacancy does not exist.');
  } catch (error) {
    return serverError('DELETE /api/owner/jobs/[id]', error);
  }
}
