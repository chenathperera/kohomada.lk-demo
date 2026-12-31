import { startSession, verifyLogin } from '@/lib/auth';
import { fail, json, readJson, serverError } from '@/lib/http';
import { loginSchema } from '@/lib/validation';

export async function POST(request: Request) {
  const { data, response } = await readJson(request, loginSchema);
  if (response) return response;
  try {
    const admin = await verifyLogin(data.email, data.password);
    // One message for every failure, so it never reveals which emails exist or are locked.
    if (!admin) {
      return fail(401, 'bad_login', 'The email or password is not correct. After 5 failed attempts, sign-in is locked for 15 minutes.');
    }
    await startSession(admin);
    return json({ ok: true });
  } catch (error) {
    return serverError('POST /api/auth/login', error);
  }
}
