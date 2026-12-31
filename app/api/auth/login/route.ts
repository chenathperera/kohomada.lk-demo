import { startSession, verifyLogin } from '@/lib/auth';
import { LOGIN_FAILED } from '@/lib/credentials';
import { fail, json, readJson, serverError } from '@/lib/http';
import { loginSchema } from '@/lib/validation';

export async function POST(request: Request) {
  const { data, response } = await readJson(request, loginSchema);
  if (response) return response;
  try {
    const admin = await verifyLogin(data.email, data.password);
    // One message for every failure, so it never reveals which emails exist or are locked.
    if (!admin) {
      return fail(401, 'bad_login', LOGIN_FAILED);
    }
    await startSession(admin);
    return json({ ok: true });
  } catch (error) {
    return serverError('POST /api/auth/login', error);
  }
}
