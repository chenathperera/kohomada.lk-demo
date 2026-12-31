import { after } from 'next/server';
import { DISTRICT_OF } from '@/config/locations';
import { LOGO_MAX_BYTES } from '@/config/registration';
import { findRegistrationProblem, registerBusiness, type RegistrationProblem } from '@/lib/businesses';
import { fail, json, readForm, serverError } from '@/lib/http';
import { listBusinesses, parseListingQuery } from '@/lib/listings';
import { addedTown } from '@/lib/locations';
import { cleanupLogos, deleteLogo, readLogo, saveLogo } from '@/lib/logo';
import { withinLimit } from '@/lib/rate-limit';
import { registrationSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const PROBLEMS: Record<RegistrationProblem, string> = {
  email_taken: 'An account with this email already exists.',
  duplicate: 'This business has already been submitted.',
};

/** Approved businesses, one page at a time. Filters: category, district, town, q, specialty, open, offers, ids; sort, page, limit. */
export async function GET(request: Request) {
  const query = parseListingQuery(new URL(request.url).searchParams);
  if ('invalid' in query) return fail(400, 'invalid', 'This filter is not valid.', [query.invalid]);
  try {
    return json(await listBusinesses(query));
  } catch (error) {
    return serverError('GET /api/businesses', error);
  }
}

export async function POST(request: Request) {
  const { data, file, response } = await readForm(request, registrationSchema, 'logo', LOGO_MAX_BYTES);
  if (response) return response;
  try {
    if (!(await withinLimit(request, 'register', 20, 60))) {
      return fail(429, 'too_many', 'Too many registrations from this connection. Please try again in an hour.');
    }
    after(cleanupLogos);
    const town = Object.hasOwn(DISTRICT_OF, data.town) ? data.town : await addedTown(data.town, data.district);
    if (!town) return fail(400, 'invalid', 'Choose a town in this district.', ['town']);
    data.town = town;
    const problem = await findRegistrationProblem(data);
    if (problem) return fail(409, problem, PROBLEMS[problem]);

    const image = file && await readLogo(file);
    if (file && !image) return fail(400, 'invalid', 'The logo is not a PNG, JPG or WebP image.', ['logo']);
    const logo = image ? await saveLogo(image) : null;

    // A thrown database write may have committed remotely. Leave its reservation for the
    // delayed sweep instead of immediately deleting a potentially referenced image.
    const saved = await registerBusiness(data, logo);
    if ('problem' in saved) {
      if (logo) deleteLogo(logo.publicId);
      return fail(409, saved.problem, PROBLEMS[saved.problem]);
    }
    return json({
      id: saved.id,
      status: 'pending',
      // The summary on the success screen. "unavailable" means the registration was saved without its logo.
      business: {
        name: data.name, category: data.category, businessType: data.businessType,
        ownerName: data.ownerName, email: data.email, town: data.town, district: data.district,
      },
      logo: !file ? 'none' : logo ? 'saved' : 'unavailable',
    }, 201);
  } catch (error) {
    return serverError('POST /api/businesses', error);
  }
}
