import { fail, json, serverError } from '@/lib/http';
import { getListing } from '@/lib/listings';
import { objectIdSchema } from '@/lib/validation';

/** Everything the public page of one approved business shows. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const business = objectIdSchema.safeParse(id).success ? await getListing(id) : null;
    return business ? json({ business }) : fail(404, 'not_found', 'This business is not listed.');
  } catch (error) {
    return serverError('GET /api/businesses/[id]', error);
  }
}
