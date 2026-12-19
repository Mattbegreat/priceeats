import type { Metadata, Viewport } from 'next';
import { IS_REAL_DATA } from '@/data/centers';
import { OG_IMAGE_URL, SITE_TITLE, SITE_URL, siteDescription } from '@/lib/site';
import { Analytics } from '@/components/Analytics';
import './globals.css';

const DESCRIPTION = siteDescription(IS_REAL_DATA);

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  verification: { google: 'AlBF-8ICckImbt6pAuA62T4qmFs8SKW14jCUa05HtQk' },
  other: { 'google-adsense-account': 'ca-pub-8139281907731933' },
  title: SITE_TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: 'website',
    locale: 'zh_TW',
    siteName: '食價登錄 PriceEats',
    url: SITE_URL,
    title: SITE_TITLE,
    description: DESCRIPTION,
    images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: 'PriceEats：今天這餐，最多花多少？' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: DESCRIPTION,
    images: [OG_IMAGE_URL],
  },
  applicationName: '食價登錄 PriceEats',
  appleWebApp: { capable: true, title: '食價登錄', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#FFFFFF',
  width: 'device-width',
  initialScale: 1,
};


export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant-TW">
      <head>
        {/* 絕對路徑：說明頁與入口頁在子目錄 (/about/…、/area/…)，相對路徑會找不到 */}
        <link rel="manifest" href="/manifest.webmanifest?v=inspector1" />
        <link rel="icon" href="/icon.svg?v=inspector1" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/icon-192.png?v=inspector1" />
      </head>
      <body className="bg-ground font-sans text-ink antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
