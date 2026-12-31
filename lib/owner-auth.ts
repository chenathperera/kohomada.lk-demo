import 'server-only';
import { jwtVerify, SignJWT } from 'jose';
import { cookies } from 'next/headers';
import { BusinessOwner, type BusinessOwnerRecord } from '@/models/BusinessOwner';
import { authSecret, checkPassword, passwordVersion, sessionCookie } from './credentials';
import { connectToDatabase } from './mongodb';

// Separate from admin sign-in: its own cookie, its own collection, and tokens marked for owners only.
const OWNER_COOKIE = 'kohomada_owner';
const AUDIENCE = 'business-owner';
const SESSION_SECONDS = 24 * 60 * 60;

export const verifyOwnerLogin = (email: string, password: string) => checkPassword(BusinessOwner, email, password);

export async function startOwnerSession(owner: BusinessOwnerRecord) {
  const token = await new SignJWT({ pv: passwordVersion(owner) })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(owner._id))
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(authSecret());
  (await cookies()).set(OWNER_COOKIE, token, { ...sessionCookie, maxAge: SESSION_SECONDS });
}

export async function endOwnerSession() {
  (await cookies()).set(OWNER_COOKIE, '', { ...sessionCookie, maxAge: 0 });
}

/** The signed-in owner, or null. Always confirmed against the database. */
export async function getOwner(): Promise<BusinessOwnerRecord | null> {
  const token = (await cookies()).get(OWNER_COOKIE)?.value;
  if (!token) return null;

  let id: string | undefined;
  let version: unknown;
  try {
    const { payload } = await jwtVerify(token, authSecret(), { algorithms: ['HS256'], audience: AUDIENCE });
    id = payload.sub;
    version = payload.pv;
  } catch {
    return null;
  }

  await connectToDatabase();
  const owner = await BusinessOwner.findById(id).lean<BusinessOwnerRecord>();
  return owner && passwordVersion(owner) === version ? owner : null;
}
