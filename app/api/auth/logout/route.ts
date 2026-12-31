import { endSession } from '@/lib/auth';
import { fail, isSameOrigin, json } from '@/lib/http';

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, 'bad_origin', 'This request was blocked.');
  await endSession();
  return json({ ok: true });
}
