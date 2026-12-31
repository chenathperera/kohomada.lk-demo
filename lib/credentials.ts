import 'server-only';
import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Model, Types } from 'mongoose';
import { connectToDatabase } from './mongodb';

const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
// Compared when the email is unknown, so both cases take the same time.
const DUMMY_HASH = '$2b$12$MtYXOskAZrTFTH5VhA3TPOTbdp.xBnF9J4.R2aEeNEPYUdsFFrEiK';

export const LOGIN_FAILED = 'The email or password is not correct. After 5 failed attempts, sign-in is locked for 15 minutes.';

/** What admin and business owner accounts have in common. */
export interface Account {
  _id: Types.ObjectId;
  email: string;
  passwordHash: string;
  failedAttempts: number;
  lockUntil: Date | null;
}

export const hashPassword = (password: string) => bcrypt.hash(password, 12);

export function authSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error('AUTH_SECRET must be set to at least 32 characters.');
  return new TextEncoder().encode(secret);
}

/** Changes with the password, so resetting a password ends every existing session. */
export const passwordVersion = (account: Account) =>
  createHash('sha256').update(account.passwordHash).digest('hex').slice(0, 16);

export const sessionCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
};

/** Returns the account when the email and password match and it is not locked. */
export async function checkPassword<T extends Account>(model: Model<T>, email: string, password: string): Promise<T | null> {
  await connectToDatabase();
  const accounts = model as unknown as Model<Account>;
  const now = new Date();

  // An expired lock starts a fresh count.
  await accounts.updateOne(
    { email, lockUntil: { $ne: null, $lte: now } },
    { $set: { failedAttempts: 0, lockUntil: null } },
  );

  // Count the attempt before checking it, so parallel guesses cannot get past the limit.
  const account = await accounts.findOneAndUpdate(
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
  ).lean<T>();

  const matches = await bcrypt.compare(password, account?.passwordHash ?? DUMMY_HASH);
  if (!account || !matches) return null;

  await accounts.updateOne({ _id: account._id }, { $set: { failedAttempts: 0, lockUntil: null } });
  return account;
}
