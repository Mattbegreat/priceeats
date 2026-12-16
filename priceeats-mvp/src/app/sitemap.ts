import type { MetadataRoute } from 'next';
import stats from '@/data/area-stats.json';
import { absoluteUrl, allPaths, lastmodFor, taipeiToday, type AreaStats } from '@/lib/area-pages';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const buildDate = taipeiToday();
  // The area template changed on 12/16 even where the underlying menu is older.
  const generatedAt = [(stats as AreaStats).generatedAt || '', '2026-12-16'].sort()[1];
  return allPaths(stats as AreaStats).map((p) => ({ url: absoluteUrl(p), lastModified: lastmodFor(p, generatedAt, buildDate) }));
}
