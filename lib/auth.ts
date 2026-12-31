import 'server-only';
import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { jwtVerify, SignJWT } from 'jose';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Admin, type AdminRecord } from '@/models/Admin';
import { connectToDatabase } from './mongodb';

export const SESSION_COOKIE = 'kohomada_admin';
const SESSION_SECONDS = 8 * 60 * 60;
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
// Compared when the email is unknown, so both cases take the same time.
const DUMMY_HASH = '$2b$12$MtYXOskAZrTFTH5VhA3TPOTbdp.xBnF9J4.R2aEeNEPYUdsFFrEiK';

export type AdminSession = { id: string; email: string };

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error('AUTH_SECRET must be set to at least 32 characters.');
  return new TextEncoder().encode(secret);
}

/** Changes with the password, so resetting a password ends every existing session. */
const passwordVersion = (admin: AdminRecord) =>
  createHash('sha256').update(admin.passwordHash).digest('hex').slice(0, 16);

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
};

/** Returns the admin when the email and password match and the account is not locked. */
export async function verifyLogin(email: string, password: string): Promise<AdminRecord | null> {
  await connectToDatabase();
  const now = new Date();

  // An expired lock starts a fresh count.
  await Admin.updateOne(
    { email, lockUntil: { $ne: null, $lte: now } },
    { $set: { failedAttempts: 0, lockUntil: null } },
  );

  // Count the attempt before checking it, so parallel guesses cannot get past the limit.
  const admin = await Admin.findOneAndUpdate(
    { email, lockUntil: null, failedAttempts: { $lt: MAX_ATTEMPTS } },
    [{
      $set: {
        failedAttempts: { $add: ['$failedAttempts', 1] },
        lockUntil: {
          $cond: [{ $gte: [{ $add: ['$failedAttempts', 1] }, MAX_ATTEMPTS] }, new Date(now.getTime() + LOCK_MS), null],
        },
      },
    }],
    { returnDocument: 'after', updatePipeline: true },
  ).lean<AdminRecord>();

  const matches = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin || !matches) return null;

  await Admin.updateOne({ _id: admin._id }, { $set: { failedAttempts: 0, lockUntil: null } });
  return admin;
}

export async function startSession(admin: AdminRecord) {
  const token = await new SignJWT({ pv: passwordVersion(admin) })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(admin._id))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(secretKey());
  (await cookies()).set(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_SECONDS });
}

export async function endSession() {
  (await cookies()).set(SESSION_COOKIE, '', { ...cookieOptions, maxAge: 0 });
}

/** The signed-in admin, or null. Always confirmed against the database. */
export async function getAdmin(): Promise<AdminSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  let id: string | undefined;
  let version: unknown;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ['HS256'] });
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
