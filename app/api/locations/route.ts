import { json, serverError } from '@/lib/http';
import { listActiveLocations } from '@/lib/locations';

export const dynamic = 'force-dynamic';

/** The towns set up in the admin panel. Their photos are asked for one town at a time. */
export async function GET() {
  try {
    return json({ locations: await listActiveLocations() });
  } catch (error) {
    return serverError('GET /api/locations', error);
  }
}
