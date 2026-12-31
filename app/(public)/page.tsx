import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import SiteScript from '@/components/public/SiteScript';
import { logoStorageReady } from '@/lib/logo';

// Prerendered at build time, so the markup file is not needed on the server at runtime.
export const dynamic = 'force-static';

const markup = readFileSync(join(process.cwd(), 'src', 'site.html'), 'utf8');

export default function HomePage() {
  return (
    <>
      {/* The site script owns everything inside this element; React never re-renders it. */}
      <div id="site" data-logo-upload={logoStorageReady() ? 'on' : 'off'} style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: markup }} />
      <SiteScript />
    </>
  );
}
