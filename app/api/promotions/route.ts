import { findCategory } from '@/config/categories';
import { fail, json, serverError } from '@/lib/http';
import { listPromotions } from '@/lib/listings';

export const dynamic = 'force-dynamic';

/** Promotions that approved businesses have running, for every category or only for ?categories=<slug>,<slug>. */
export async function GET(request: Request) {
  const slugs = new URL(request.url).searchParams.get('categories')?.split(',') ?? [];
  const categories = slugs.flatMap(slug => findCategory(slug) ?? []);
  if (categories.length !== slugs.length) return fail(400, 'invalid', 'Unknown category.', ['categories']);
  try {
    return json({ promotions: await listPromotions(categories) });
  } catch (error) {
    return serverError('GET /api/promotions', error);
  }
}
