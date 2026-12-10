import published from '@/data/area-published.json';
import { AREAS, AREA_DIST_M, findArea } from '@/data/areas';
import { walkMinutes } from '@/lib/geo/walk';
import { areaPath } from '@/lib/area-pages';

/** 首頁的「各區入口」：8 區 × 已發布預算的連結。純靜態 (不需 JS)，
 *  預先產生的首頁 HTML 也看得到，讓搜尋引擎能從首頁爬到全部入口頁。
 *  只讀 area-published.json；不 import area-stats.json，否則整包統計會進首頁 JS。 */
export function AreaDirectory() {
  const pub = published as Record<string, number[] | undefined>;
  const rows = AREAS.map((a) => ({ a, info: findArea(a.slug), budgets: pub[a.slug] ?? [] })).filter((r) => r.info && r.budgets.length > 0);
  if (rows.length === 0) return null;
  return (
    <section aria-label="各區預算餐點" data-testid="area-directory" className="receipt mt-8">
      <div className="receipt-head">
        <h2 className="text-[17px] font-bold">各區預算餐點</h2>
      </div>
      <p className="mt-1 text-small text-carbon">選一個地點和預算，看走路 {walkMinutes(AREA_DIST_M)} 分鐘內吃得到哪些店、一餐多少錢。</p>
      <ul className="mt-3 flex flex-col gap-3">
        {rows.map(({ a, info, budgets }) => (
          <li key={a.slug}>
            <div className="text-[15px] font-bold">{info!.name}</div>
            <ul className="mt-1 flex flex-wrap gap-2">
              {budgets.map((b) => (
                <li key={b}>
                  <a href={areaPath(a.slug, b)} className="btn-line px-3 text-[14px]" data-testid="area-directory-link">
                    <span className="amount">{b}</span> 元內
                  </a>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
