import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import SitePage from '@/components/public/SitePage';
import { CATEGORIES, findCategory } from '@/config/categories';

type Props = { params: Promise<{ slug: string }> };

export const dynamic = 'force-static';
/** One page for each category in config/categories.ts. Any other address is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => CATEGORIES.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = findCategory((await params).slug);
  return category ? { title: `${category.name} | Kohomada.lk`, description: `${category.heading.en}. ${category.intro.en}` } : {};
}

export default async function CategoryPage({ params }: Props) {
  const category = findCategory((await params).slug);
  if (!category) notFound();
  return <SitePage page="category" category={category} />;
}
