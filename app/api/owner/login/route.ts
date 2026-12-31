import { getForOwner } from '@/lib/businesses';
import { LOGIN_FAILED } from '@/lib/credentials';
import { fail, json, readJson, serverError } from '@/lib/http';
import { startOwnerSession, verifyOwnerLogin } from '@/lib/owner-auth';
import { withinLimit } from '@/lib/rate-limit';
import { loginSchema } from '@/lib/validation';

export async function POST(request: Request) {
  const { data, response } = await readJson(request, loginSchema);
  if (response) return response;
  try {
    // Each account also locks after 5 wrong passwords; this stops one visitor trying many accounts.
    if (!(await withinLimit(request, 'owner-login', 30, 15))) {
      return fail(429, 'too_many', 'Too many sign-in attempts. Please try again in 15 minutes.');
    }
    const owner = await verifyOwnerLogin(data.email, data.password);
    const own = owner && await getForOwner(owner);
    if (!own) return fail(401, 'bad_login', LOGIN_FAILED);

    // Only an approved business gets a session. The others learn their status and nothing more.
    if (own.status === 'approved') await startOwnerSession(owner);
    return json({ status: own.status, name: own.business.name });
  } catch (error) {
    return serverError('POST /api/owner/login', error);
  }
}
