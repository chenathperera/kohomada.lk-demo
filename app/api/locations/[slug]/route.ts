import { fail, json, serverError } from '@/lib/http';
import { getActiveLocation } from '@/lib/locations';

/** The hero photos of one active town. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const location = /^[a-z\d-]{1,60}$/.test(slug) ? await getActiveLocation(slug) : null;
    return location ? json({ location }) : fail(404, 'not_found', 'This town has no photos.');
  } catch (error) {
    return serverError('GET /api/locations/[slug]', error);
  }
}
