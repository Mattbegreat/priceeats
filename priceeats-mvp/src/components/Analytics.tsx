'use client';

import { findArea } from '@/data/areas';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { getTracker, trackPageView } from '@/lib/analytics';

/** 全站載入 gtag (只在正式資料＋正式主機名)；非首頁 (/about/*、/area/*) 在這裡送 page_view，
 *  首頁 (單頁 App) 的 view 切換由 App 送，page_path 含 view。 */
export function Analytics() {
  const pathname = usePathname();
  useEffect(() => {
    const tracker = getTracker();
    if (!tracker.init()) return;
    if (pathname && pathname !== '/') trackPageView(pathname);
    const area = /^\/area\/([a-z0-9-]+)\/(\d+)\/?$/.exec(pathname ?? '');
    if (!area) return;
    function onClick(event: MouseEvent) {
      if (!area || event.defaultPrevented || !(event.target instanceof Element)) return;
      const comparison = event.target.closest('a[data-budget-entry]');
      if (comparison) {
        tracker.track('budget_compare_click', {
          area: findArea(area[1])?.name ?? 'other', budget: 120, from_budget: Number(area[2]),
          entry_point: comparison.getAttribute('data-budget-entry') ?? 'unknown', transport_type: 'beacon',
        });
        return;
      }
      const link = event.target.closest('a[data-area-entry]');
      if (!link) return;
      tracker.track('area_search_click', {
        area: findArea(area[1])?.name ?? 'other', budget: Number(area[2]),
        entry_point: link.getAttribute('data-area-entry') ?? 'unknown',
        transport_type: 'beacon',
      });
    }
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [pathname]);
  return null;
}
