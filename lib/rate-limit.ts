import 'server-only';
import { createHmac } from 'node:crypto';
import { RateLimit, type RateLimitRecord } from '@/models/RateLimit';
import { authSecret } from './credentials';
import { connectToDatabase } from './mongodb';

/**
 * Counts this visitor's requests for one action and says whether they are still within the limit.
 * The address is stored only as a keyed hash. Vercel sets x-forwarded-for itself, so visitors cannot fake it there.
 */
export async function withinLimit(request: Request, action: string, limit: number, windowMinutes: number): Promise<boolean> {
  await connectToDatabase();
  const address = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const windowMs = windowMinutes * 60_000, window = Math.floor(Date.now() / windowMs);
  const visitor = createHmac('sha256', authSecret()).update(address).digest('hex').slice(0, 32);
  const count = () => RateLimit.findOneAndUpdate(
    { _id: `${action}:${window}:${visitor}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * windowMs) } },
    { upsert: true, returnDocument: 'after' },
  ).lean<RateLimitRecord>();
  // Two first requests at the same moment can both try to create the counter; the second try finds it.
  const record = await count().catch(error => error?.code === 11000 ? count() : Promise.reject(error));
  return (record?.count ?? 1) <= limit;
}
