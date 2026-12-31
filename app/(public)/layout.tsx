import type { Metadata, Viewport } from 'next';
import 'leaflet/dist/leaflet.css';
import '@/src/style.css';
import '@/src/dashboard.css';
import '@/src/map.css';

export const metadata: Metadata = {
  title: 'Kohomada.lk — Good things are closer',
  description: 'Discover local businesses around Sri Lanka with Kohomada.lk.',
  icons: { icon: '/kohomada-brand.png' },
};

export const viewport: Viewport = { themeColor: '#5C12A6' };

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    // The site script switches the lang attribute between "en" and "si".
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- same stylesheet as the original site */}
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Sinhala:wght@400;500;600;700&family=Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,500;1,600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
