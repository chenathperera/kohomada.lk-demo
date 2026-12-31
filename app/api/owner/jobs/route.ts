import { JOBS_PER_BUSINESS } from '@/config/jobs';
import { fail, json, readJson, serverError } from '@/lib/http';
import { createJob, listOwnJobs, mayPost } from '@/lib/jobs';
import { getOwner } from '@/lib/owner-auth';
import { withinLimit } from '@/lib/rate-limit';
import { jobSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** The signed-in owner's own vacancies. */
export async function GET() {
  try {
    const owner = await getOwner();
    if (!owner) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!(await mayPost(owner.businessId))) return fail(403, 'unapproved', 'This business is not approved.');
    return json({ jobs: await listOwnJobs(owner.businessId) });
  } catch (error) {
    return serverError('GET /api/owner/jobs', error);
  }
}

export async function POST(request: Request) {
  try {
    const owner = await getOwner();
    if (!owner) return fail(401, 'unauthenticated', 'Sign in to continue.');
    if (!(await mayPost(owner.businessId))) return fail(403, 'unapproved', 'This business is not approved.');
    const { data, response } = await readJson(request, jobSchema);
    if (response) return response;
    if (!(await withinLimit(request, 'post-job', 30, 60))) return fail(429, 'too_many', 'Too many vacancies at once. Please try again in an hour.');
    const job = await createJob(owner.businessId, data);
    return job ? json({ job }, 201) : fail(409, 'full', `You can have ${JOBS_PER_BUSINESS} vacancies at a time. Remove one first.`);
  } catch (error) {
    return serverError('POST /api/owner/jobs', error);
  }
}
