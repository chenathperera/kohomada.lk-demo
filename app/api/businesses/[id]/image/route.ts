import { fail, serverError } from '@/lib/http';
import { getImage } from '@/lib/listings';
import { objectIdSchema } from '@/lib/validation';

/** The profile image of an approved business, or ?photo=<number> or ?promotion=<id>. The address changes with the business. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params, query = new URL(request.url).searchParams;
    const image = objectIdSchema.safeParse(id).success ? await getImage(id, query.get('photo'), query.get('promotion')) : null;
    if (!image) return fail(404, 'not_found', 'This image does not exist.');
    return new Response(new Uint8Array(image.data), {
      headers: { 'Content-Type': image.type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch (error) {
    return serverError('GET /api/businesses/[id]/image', error);
  }
}
