'use client';

import { useEffect } from 'react';

let startedOn: Element | null = null;

/**
 * Starts the existing site script once the markup is on the page.
 * The script binds to the elements it finds when it first loads, so if Next.js ever
 * mounts a fresh copy of the markup without a page load, reload to bind it cleanly.
 */
export default function SiteScript() {
  useEffect(() => {
    const site = document.getElementById('site');
    if (startedOn && startedOn !== site) {
      window.location.reload();
      return;
    }
    if (startedOn) return;
    startedOn = site;
    import('@/src/app.js').catch(error => console.error('The site script could not start', error));
  }, []);
  return null;
}
