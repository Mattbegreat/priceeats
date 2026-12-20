import {pendingReason,review} from '@/lib/search/menu-review';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import snapshot from '@/data/budget-gains.json';
import { AREA_DIST_M, type AreaInfo } from '@/data/areas';
import { lookupStat, searchHref, statDateLabel, type AreaStats } from '@/lib/area-pages';
import type { budgetGain } from '@/lib/area-listing';

type Gain = ReturnType<typeof budgetGain>;
const gains: Partial<Record<string, Gain>> = snapshot.areas;

function storeLink(area: AreaInfo, id: string) {
  const search = new URLSearchParams(searchHref(area, 120).slice(2));
  search.set('view', 'store');
  search.set('store', id);
  return '/?' + search.toString();
}

function NewStores({ rows, area }: { rows: Gain['added']; area: AreaInfo }) {
  return (
    <ul className="divide-y divide-edge">
      {rows.map(s => (
        <li key={s.id}>
          <a href={storeLink(area, s.id)} data-budget-entry="shop"
            className="flex items-center gap-2 py-3 hover:text-brand" aria-label={s.name + '，查看 120 元內菜單'}>
            <div className="min-w-0 flex-1 break-words">
              <div className="font-bold leading-snug">{s.name}</div>
              <div className="mt-0.5 text-aux">{pendingReason(s.name,s.dish)||review(s.name,s.dish)?.[0]?'歷史價格，品項待核對':s.dish}</div>
              <div className="mt-1 text-small text-carbon">步行約 {s.walk} 分鐘 · {s.month ? '菜單 ' + s.month : '菜單日期待確認'}</div>
            </div>
            <span className="amount whitespace-nowrap text-brand">${s.price}</span>
            <ArrowUpRight aria-hidden size={16} className="shrink-0 text-brand" />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function BudgetGain({ area, stats }: { area: AreaInfo; stats: AreaStats }) {
  const gain = gains[area.slug];
  const low = lookupStat(stats, area.slug, 100);
  const high = lookupStat(stats, area.slug, 120);
  // Hide the comparison if the menu snapshot was refreshed separately.
  if (!gain || !low || !high || !stats.generatedAt || snapshot.checked < stats.generatedAt ||
      stats.distM !== AREA_DIST_M || gain.from !== low.stores || gain.to !== high.stores ||
      gain.fromDishes !== low.dishes || gain.toDishes !== high.dishes ||
      !gain.added.length || gain.added.length !== gain.to - gain.from) return null;
  const extra = gain.toDishes - gain.fromDishes;
  return (
    <section aria-label="100 元和 120 元比較" data-testid="budget-gain" className="overflow-hidden rounded-2xl border border-edge bg-white">
      <div className="bg-brand-soft p-4">
        <div className="flex items-center justify-between gap-2 text-small font-bold text-brand">
          <span>預算比較</span><span className="tabular-nums">100 元 → 120 元</span>
        </div>
        <h2 className="mt-1 text-[21px] font-extrabold">多 20 元，多 {gain.added.length} 家店可選</h2>
        <p className="mt-1 text-aux leading-relaxed">同樣在 {AREA_DIST_M} 公尺內，從 {gain.from} 家增至 {gain.to} 家。多出的 {extra} 道餐點中，{gain.moreAtExisting} 道來自原有店家，{extra - gain.moreAtExisting} 道來自新增店家。</p>
      </div>
      <div className="px-4 pb-4">
        <h3 className="pt-3 text-small font-semibold text-carbon">新增店家 · 依步行時間排序</h3>
        <NewStores rows={gain.added.slice(0, 3)} area={area} />
        {gain.added.length > 3 && (
          <details className="group border-t border-edge">
            <summary className="tap flex cursor-pointer list-none items-center justify-center gap-1 text-aux font-semibold text-brand">
              <span className="group-open:hidden">再看 {gain.added.length - 3} 家</span>
              <span className="hidden group-open:inline">收合清單</span>
              <ChevronDown aria-hidden size={16} className="group-open:rotate-180" />
            </summary>
            <NewStores rows={gain.added.slice(3)} area={area} />
          </details>
        )}
        <a href={searchHref(area, 120)} data-budget-entry="results" className="btn-line mt-1 w-full">搜尋 120 元內的全部 {gain.to} 家</a>
        <p className="mt-2 text-center text-small text-carbon">{statDateLabel(snapshot.checked)} 比對 · 價格以店內為準</p>
      </div>
    </section>
  );
}
