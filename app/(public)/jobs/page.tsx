import type { Metadata } from 'next';
import SitePage from '@/components/public/SitePage';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Local jobs | Kohomada.lk',
  description: 'Job vacancies posted by approved local businesses on Kohomada.lk.',
};

export default function JobsPage() {
  return <SitePage page="jobs" />;
}
