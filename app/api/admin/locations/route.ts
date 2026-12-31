import { after } from 'next/server';
import { getAdmin } from '@/lib/auth';
import { fail, json, readJson, serverError } from '@/lib/http';
import { createLocation } from '@/lib/locations';
import { cleanupLogos } from '@/lib/logo';
import { locationSchema } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    if (!(await getAdmin())) return fail(401, 'unauthenticated', 'Sign in to continue.');
    const { data, response } = await readJson(request, locationSchema);
    if (response) return response;
    after(cleanupLogos); // also covers images from a form that was never saved
    const result = await createLocation(data);
    return 'problem' in result ? fail(409, 'conflict', result.problem, [result.field]) : json({ location: result }, 201);
  } catch (error) {
    return serverError('POST /api/admin/locations', error);
  }
}
