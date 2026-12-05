'use client';

import type { LineCode } from '@/data/stations';
import { accentColor } from '@/lib/geo/station';
import { walkOrKm } from '@/lib/geo/walk';
import type { StoreGroup } from '@/lib/search/group';
import { isMultiServing } from '@/lib/search/multi-serving';
import { RatingText, TestDataTag } from './Badges';
import { LeaderRow, Stamp } from './Receipt';
import { RouteTags } from './RouteTag';

/**
 * 一家店一張收據：店名、步行時間、路線標籤、預算內代表餐點 1 道＋實價、「另有 N 道預算內」。
 * 整張卡可點 (店名按鈕以 ::after 撐滿卡片；鍵盤 Tab 到店名即可)，右下固定「查看菜單」。
 * 手機：進店家頁。桌機 (selected 有值)：只更新右欄，選中時左邊線用路線色。
 */
export function StoreCard({
  group,
  lines,
  selected,
  onSelect,
}: {
  group: StoreGroup;
  /** 搜尋中心對應的路線 (不是店家各自的站) */
  lines: LineCode[];
  /** 桌機清單才傳：是否為選中的店 */
  selected?: boolean;
  onSelect: (id: string) => void;
}) {
  const { restaurant, distanceM, rating } = group.head;
  const rep = group.items[0];
  const more = group.items.length - 1;
  const inList = selected !== undefined;
  return (
    <div
      className="receipt relative !pb-3 !pt-3.5"
      data-testid="store-card"
      data-selected={inList ? String(selected) : undefined}
      style={inList ? { borderLeft: `4px solid ${selected ? accentColor(lines) : 'transparent'}` } : undefined}
    >
      <div className="receipt-head">
        <h2 className="min-w-0 flex-1 text-store" title={restaurant.name}>
          <button
            type="button"
            onClick={() => onSelect(restaurant.id)}
            aria-label={`${restaurant.name}，查看菜單`}
            aria-current={selected ? 'true' : undefined}
            data-testid="store-open"
            className="block min-h-[44px] w-full truncate text-left font-[inherit] after:absolute after:inset-0 after:z-[1] after:content-['']"
          >
            {restaurant.name}
          </button>
        </h2>
        <span className="amount shrink-0 text-small text-carbon">{walkOrKm(distanceM)}</span>
      </div>
      {(restaurant.is_test_data || lines.length > 0) && (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-small leading-tight">
          <RouteTags lines={lines} />
          {restaurant.is_test_data && (
            <>
              <TestDataTag />
              <RatingText rating={rating} isTest />
            </>
          )}
        </p>
      )}
      <div className="mt-2 flex min-h-[44px] items-center" data-testid="store-rep">
        <LeaderRow
          priceTestId="card-price"
          left={
            <>
              {rep.food.name}
              {isMultiServing(rep) && (
                <span className="ml-1.5 border-2 border-ink px-1 py-px align-middle text-[11px] font-bold leading-none" data-testid="multi-tag">
                  多人份
                </span>
              )}
              {rep.freshness === 'old' && (
                <span className="ml-1.5 text-small font-normal" data-testid="old-tag">
                  舊資料
                </span>
              )}
            </>
          }
          right={rep.food.price}
        />
      </div>
      {more > 0 && (
        <p className="text-small" data-testid="store-more">
          另有 <span className="amount">{more}</span> 道預算內
        </p>
      )}
      <div className="mt-2 flex items-center justify-between gap-3">
        <Stamp />
        <button
          type="button"
          onClick={() => onSelect(restaurant.id)}
          data-testid="store-menu-btn"
          className="btn-ink relative z-10 h-11 shrink-0 px-5 text-[15px]"
        >
          查看菜單
        </button>
      </div>
    </div>
  );
}
