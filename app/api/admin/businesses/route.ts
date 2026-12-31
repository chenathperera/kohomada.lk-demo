import type { NextRequest } from 'next/server';
import { getAdmin } from '@/lib/auth';
import { listForAdmin, parsePage, parseStatus } from '@/lib/businesses';
import { fail, json, serverError } from '@/lib/http';

export async function GET(request: NextRequest) {
  try {
    if (!(await getAdmin())) return fail(401, 'unauthenticated', 'Sign in to continue.');
    const params = request.nextUrl.searchParams;
    const status = parseStatus(params.get('status'));
    if (params.get('status') && !status) return fail(400, 'invalid', 'Unknown status.', ['status']);
    return json(await listForAdmin(status, parsePage(params.get('page'))));
  } catch (error) {
    return serverError('GET /api/admin/businesses', error);
  }
}
