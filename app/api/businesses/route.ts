import { listApproved, registerBusiness } from '@/lib/businesses';
import { fail, json, readJson, serverError } from '@/lib/http';
import { registrationSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return json({ businesses: await listApproved() });
  } catch (error) {
    return serverError('GET /api/businesses', error);
  }
}

export async function POST(request: Request) {
  const { data, response } = await readJson(request, registrationSchema);
  if (response) return response;
  try {
    const id = await registerBusiness(data);
    if (!id) return fail(409, 'duplicate', 'This business has already been submitted.');
    return json({ id, status: 'pending' }, 201);
  } catch (error) {
    return serverError('POST /api/businesses', error);
  }
}
