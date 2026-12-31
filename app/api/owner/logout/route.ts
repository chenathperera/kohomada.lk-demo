import { fail, isSameOrigin, json } from '@/lib/http';
import { endOwnerSession } from '@/lib/owner-auth';

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, 'bad_origin', 'This request was blocked.');
  await endOwnerSession();
  return json({ ok: true });
}
