import 'server-only';
import { jwtVerify, SignJWT } from 'jose';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Admin, type AdminRecord } from '@/models/Admin';
import { authSecret, checkPassword, passwordVersion, sessionCookie } from './credentials';
import { connectToDatabase } from './mongodb';

export const SESSION_COOKIE = 'kohomada_admin';
const SESSION_SECONDS = 8 * 60 * 60;

export type AdminSession = { id: string; email: string };

export const verifyLogin = (email: string, password: string) => checkPassword(Admin, email, password);

export async function startSession(admin: AdminRecord) {
  const token = await new SignJWT({ pv: passwordVersion(admin) })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(admin._id))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(authSecret());
  (await cookies()).set(SESSION_COOKIE, token, { ...sessionCookie, maxAge: SESSION_SECONDS });
}

export async function endSession() {
  (await cookies()).set(SESSION_COOKIE, '', { ...sessionCookie, maxAge: 0 });
}

/** The signed-in admin, or null. Always confirmed against the database. */
export async function getAdmin(): Promise<AdminSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  let id: string | undefined;
  let version: unknown;
  try {
    const { payload } = await jwtVerify(token, authSecret(), { algorithms: ['HS256'] });
    if (payload.aud) return null; // a business owner's token is never an admin session
    id = payload.sub;
    version = payload.pv;
  } catch {
    return null;
  }

  await connectToDatabase();
  const admin = await Admin.findById(id).lean<AdminRecord>();
  if (!admin || passwordVersion(admin) !== version) return null;
  return { id: String(admin._id), email: admin.email };
}

/** For admin pages: sends visitors who are not signed in to the login page. */
export async function requireAdmin(): Promise<AdminSession> {
  const admin = await getAdmin();
  if (!admin) redirect('/admin/login');
  return admin;
}
