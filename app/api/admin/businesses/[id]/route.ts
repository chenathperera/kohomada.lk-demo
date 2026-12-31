import { getAdmin } from '@/lib/auth';
import { getForAdmin } from '@/lib/businesses';
import { fail, json, serverError } from '@/lib/http';
import { objectIdSchema } from '@/lib/validation';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdmin())) return fail(401, 'unauthenticated', 'Sign in to continue.');
    const { id } = await params;
    const business = objectIdSchema.safeParse(id).success ? await getForAdmin(id) : null;
    return business ? json({ business }) : fail(404, 'not_found', 'This registration does not exist.');
  } catch (error) {
    return serverError('GET /api/admin/businesses/[id]', error);
  }
}
