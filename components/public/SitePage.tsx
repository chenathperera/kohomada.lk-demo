import SiteScript from '@/components/public/SiteScript';
import type { Category } from '@/config/categories';
import { logoStorageReady } from '@/lib/logo';
import { siteMarkup, type SitePageName } from '@/lib/site-markup';

/** One page of the public site. `category` is only for the category pages; without one, that page lists them all. */
export default function SitePage({ page, category }: { page: SitePageName; category?: Category }) {
  return (
    <>
      {/* The site script owns everything inside this element; React never re-renders it. */}
      <div
        id="site"
        data-page={page}
        data-category={category?.slug}
        data-logo-upload={logoStorageReady() ? 'on' : 'off'}
        style={{ display: 'contents' }}
        dangerouslySetInnerHTML={{ __html: siteMarkup(page, category) }}
      />
      <SiteScript />
    </>
  );
}
