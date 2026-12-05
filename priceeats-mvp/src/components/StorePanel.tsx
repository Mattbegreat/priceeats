'use client';

import { useState } from 'react';
import { ArrowLeft, Footprints, MapPin, Navigation } from 'lucide-react';
import type { LineCode } from '@/data/stations';
import { googleMapsDirectionsUrl } from '@/lib/geo/maps-url';
import { walkOrKm } from '@/lib/geo/walk';
import type { StoreMenu } from '@/lib/search/store-menu';
import { RatingText, TestDataTag } from './Badges';
import { DishRow } from './DishRow';
import { RouteTags } from './RouteTag';

/**
 * 店家頁內容：店名、步行時間、路線標籤、「導航到這家」、預算內餐點、其他餐點 (預設收合)。
 * 手機是整頁 (有 onBack)，桌機是結果頁右欄的嵌入版 (沒有 onBack)。
 */
export function StorePanel({
  menu,
  lines,
  budget,
  onBack,
  onOpenFood,
  onNavigate,
}: {
  menu: StoreMenu;
  lines: LineCode[];
  budget: number;
  onBack?: () => void;
  onOpenFood: (id: string) => void;
  onNavigate: () => void;
}) {
  const { restaurant, distanceM, within, others } = menu;
  const [showOthers, setShowOthers] = useState(false);
  const rating = within[0]?.rating ?? restaurant.google_rating;
  return (
    <section aria-label={`${restaurant.name} 菜單`} data-testid="store-panel">
      {onBack && (
        <button type="button" onClick={onBack} data-testid="store-back" aria-label="回結果" className="tap mb-1 inline-flex items-center gap-1 text-[15px] font-semibold">
          <ArrowLeft aria-hidden size={22} />
          回結果
        </button>
      )}
      <div className="receipt !pb-4 !pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="min-w-0 flex-1 text-[24px] font-extrabold leading-tight" data-testid="store-name">
            {restaurant.name}
          </h1>
          <span className="flex shrink-0 items-center gap-1 text-small text-carbon">
            <Footprints aria-hidden size={14} />
            {walkOrKm(distanceM)}
          </span>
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
        <p className="mt-1.5 flex items-start gap-1 text-small text-carbon">
          <MapPin aria-hidden size={14} className="mt-0.5 shrink-0" />
          {restaurant.address}
        </p>
        <a
          href={googleMapsDirectionsUrl(restaurant.latitude, restaurant.longitude)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onNavigate}
          data-testid="store-navigate"
          className="btn-ink mt-4 h-12 w-full gap-2 text-[16px]"
        >
          <Navigation aria-hidden size={18} />
          導航到這家
        </a>

        <h2 className="-mx-4 mt-5 bg-soft px-4 py-2 text-[15px] font-bold">
          預算內（{budget} 元以內，{within.length} 道）
        </h2>
        {within.length === 0 ? (
          <p className="py-3 text-aux" data-testid="store-within-empty">
            這家店目前沒有符合條件的餐點。
          </p>
        ) : (
          <div className="flex flex-col" data-testid="store-within">
            {within.map((v) => (
              <DishRow key={v.food.id} view={v} onOpen={onOpenFood} />
            ))}
          </div>
        )}

        {others.length > 0 && (
          <div className="mt-3">
            <button
              type="button"
              aria-expanded={showOthers}
              aria-controls="store-others"
              onClick={() => setShowOthers((o) => !o)}
              data-testid="store-others-toggle"
              className="opt opt-pill"
            >
              {showOthers ? '收合其他餐點' : `其他餐點（${others.length} 道）`}
            </button>
            {showOthers && (
              <div id="store-others" className="flex flex-col" data-testid="store-others">
                {others.map((b) => (
                  <DishRow key={b.food.id} view={b} onOpen={onOpenFood} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
