import { after } from 'next/server';
import { getAdmin } from '@/lib/auth';
import { fail, isSameOrigin, json, readJson, serverError } from '@/lib/http';
import { deleteLocation, updateLocation } from '@/lib/locations';
import { cleanupLogos } from '@/lib/logo';
import { locationSchema, objectIdSchema } from '@/lib/validation';

type Context = { params: Promise<{ id: string }> };
const notFound = () => fail(404, 'not_found', 'This location does not exist.');

export async function PATCH(request: Request, { params }: Context) {
  try {
    if (!(await getAdmin())) return fail(401, 'unauthenticated', 'Sign in to continue.');
    const { data, response } = await readJson(request, locationSchema);
    if (response) return response;
    after(cleanupLogos);
    const { id } = await params;
    const result = objectIdSchema.safeParse(id).success ? await updateLocation(id, data) : null;
    if (!result) return notFound();
    return 'problem' in result ? fail(409, 'conflict', result.problem, [result.field]) : json({ location: result });
  } catch (error) {
    return serverError('PATCH /api/admin/locations/[id]', error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    if (!(await getAdmin())) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!isSameOrigin(request)) return fail(403, 'bad_origin', 'This request was blocked.');
    const { id } = await params;
    const deleted = objectIdSchema.safeParse(id).success && await deleteLocation(id);
    return deleted ? json({ deleted: true }) : notFound();
  } catch (error) {
    return serverError('DELETE /api/admin/locations/[id]', error);
  }
}
