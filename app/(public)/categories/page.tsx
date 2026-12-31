import type { Metadata } from 'next';
import SitePage from '@/components/public/SitePage';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'All categories | Kohomada.lk',
  description: 'Browse every category of local business on Kohomada.lk.',
};

export default function CategoriesPage() {
  return <SitePage page="category" />;
}
