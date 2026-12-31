import { fail, json, serverError } from '@/lib/http';
import { listJobs, parseJobQuery } from '@/lib/jobs';

export const dynamic = 'force-dynamic';

/** Vacancies of approved businesses. Filters: category, type, district, town, q; page. */
export async function GET(request: Request) {
  const query = parseJobQuery(new URL(request.url).searchParams);
  if ('invalid' in query) return fail(400, 'invalid', 'This filter is not valid.', [query.invalid]);
  try {
    return json(await listJobs(query));
  } catch (error) {
    return serverError('GET /api/jobs', error);
  }
}
