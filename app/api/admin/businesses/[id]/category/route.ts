import { getAdmin } from '@/lib/auth';
import { setCategory } from '@/lib/businesses';
import { fail, json, readJson, serverError } from '@/lib/http';
import { categoryChangeSchema, objectIdSchema } from '@/lib/validation';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdmin())) return fail(401, 'unauthenticated', 'Sign in to continue.');
    const { data, response } = await readJson(request, categoryChangeSchema);
    if (response) return response;
    const { id } = await params;
    const business = objectIdSchema.safeParse(id).success ? await setCategory(id, data.category) : null;
    return business ? json({ business }) : fail(404, 'not_found', 'This registration does not exist.');
  } catch (error) {
    return serverError('PATCH /api/admin/businesses/[id]/category', error);
  }
}
