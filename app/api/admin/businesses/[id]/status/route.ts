import { getAdmin } from '@/lib/auth';
import { setStatus } from '@/lib/businesses';
import { fail, json, readJson, serverError } from '@/lib/http';
import { objectIdSchema, statusChangeSchema } from '@/lib/validation';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdmin())) return fail(401, 'unauthenticated', 'Sign in to continue.');
    const { data, response } = await readJson(request, statusChangeSchema);
    if (response) return response;
    const { id } = await params;
    const business = objectIdSchema.safeParse(id).success ? await setStatus(id, data.status) : null;
    return business ? json({ business }) : fail(404, 'not_found', 'This registration does not exist.');
  } catch (error) {
    return serverError('PATCH /api/admin/businesses/[id]/status', error);
  }
}
