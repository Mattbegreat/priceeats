'use client';

import { FocusWordmark } from './FocusArtwork';
import { useState } from 'react';
import { ChevronLeft, ChevronDown, ChevronUp, CornerUpRight } from 'lucide-react';
import type { LineCode } from '@/data/stations';
import { shopTitle } from '@/lib/search/menu-review';
import { googleMapsDirectionsUrl } from '@/lib/geo/maps-url';
import { walkLabel } from '@/lib/geo/walk';
import type { StoreMenu } from '@/lib/search/store-menu';
import { RatingText, ShopSearchLink } from './Badges';
import { DishRow } from './DishRow';
import { RouteTags } from './RouteTag';

/**
 * 店家頁內容 (v3)：店名、步行時間、「導航到這家」、預算內餐點、其他餐點 (預設收合)。
 * 手機是整頁 (有 onBack)：頂部「< 返回」＋字標、底部固定全寬導航按鈕；桌機是結果頁右欄的嵌入版 (沒有 onBack)：導航鈕在右上。
 */
export function StorePanel({
  menu,
  lines,
  budget,
  kcal,
  onBack,
  onOpenFood,
  onNavigate,
  onUpload,
}: {
  menu: StoreMenu;
  lines: LineCode[];
  budget: number;
  kcal?: number;
  onBack?: () => void;
  onOpenFood: (id: string) => void;
  onNavigate: () => void;
  onUpload?: () => void;
}) {
  const { restaurant, distanceM, within, others } = menu;
  const [expanded, setExpanded] = useState(false);
  const [showOthers, setShowOthers] = useState(false);
  const rating = within[0]?.rating ?? restaurant.google_rating;
  const mobile = !!onBack;
  const nav = (
    <a
      href={googleMapsDirectionsUrl(restaurant.latitude, restaurant.longitude)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onNavigate}
      data-testid="store-navigate"
      className={mobile ? 'btn-ink h-14 w-full gap-2 text-[19px]' : 'btn-ink h-14 shrink-0 gap-2 px-6 text-[18px]'}
    >
      {!mobile && <CornerUpRight aria-hidden size={22} strokeWidth={2.6} />}
      導航到這家
    </a>
  );
  const box = mobile ? 'overflow-hidden rounded-2xl border border-edge' : '';
  const head = mobile
    ? 'bg-brand-soft px-4 py-3 text-[20px] font-extrabold'
    : 'pb-1 pt-5 text-[22px] font-extrabold text-brand';
  return (
    <section aria-label={`${restaurant.name} 菜單`} data-testid="store-panel">
      {mobile && (
        <div className="relative -mx-5 mb-5 flex h-12 items-center border-b border-edge px-5">
          <button type="button" onClick={onBack} data-testid="store-back" aria-label="回結果" className="tap inline-flex items-center gap-0.5 text-[18px] font-semibold text-brand">
            <ChevronLeft aria-hidden size={26} />
            返回
          </button>
          <span className="pointer-events-none absolute inset-x-0 text-center text-[22px] font-extrabold text-brand"><FocusWordmark /></span>
        </div>
      )}
      <div className={mobile ? '' : 'flex items-start justify-between gap-6 border-b border-edge pb-5'}>
        <div className="min-w-0">
          <h1 className={`break-words font-extrabold leading-tight ${mobile ? 'text-[32px]' : 'text-[40px]'}`} data-testid="store-name">
            {shopTitle(restaurant.name)}
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[17px] text-carbon">
            <span>{walkLabel(distanceM)}</span>
            <RouteTags lines={lines} />
          </p>
          <p className="mt-1 text-small text-carbon">{restaurant.address}</p>
          {!restaurant.is_test_data && <p className="mt-1"><ShopSearchLink name={restaurant.name} address={restaurant.address} /></p>}
          {restaurant.is_test_data && (
            <p className="mt-1 text-[12px] text-carbon/80">
              測試資料 · <RatingText rating={rating} isTest />
            </p>
          )}
        </div>
        {!mobile && nav}
      </div>

      <div className={`${mobile ? 'mt-5' : ''} ${box}`}>
        <h2 className={head}>{budget} 元內{kcal ? ` · ${kcal} 大卡內` : '的餐點'}</h2>
        {within.length === 0 ? (
          <p className="px-4 py-3 text-aux" data-testid="store-within-empty">
            這家店目前沒有符合條件的餐點。
          </p>
        ) : (
          <div className={`flex flex-col ${mobile ? 'px-4' : ''}`} data-testid="store-within">
            {(!expanded ? within.slice(0, 3) : within).map((v) => (
              <DishRow key={v.food.id} view={v} onOpen={onOpenFood} large={!mobile} />
            ))}
            {within.length > 3 && (
              <button type="button" className="link-brand min-h-[48px]" aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}>{expanded ? '收合' : '看更多符合的餐點'}</button>
            )}
          </div>
        )}
      </div>

      {others.length > 0 && (
        <div className={`mt-4 ${box}`}>
          <button
            type="button"
            aria-expanded={showOthers}
            aria-controls="store-others"
            onClick={() => setShowOthers((o) => !o)}
            data-testid="store-others-toggle"
            className={`flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[17px] font-bold ${mobile ? 'bg-soft' : 'rounded-xl border border-edge'}`}
          >
            {showOthers ? '收合其他餐點' : '其他餐點'}
            {showOthers ? <ChevronUp aria-hidden size={20} /> : <ChevronDown aria-hidden size={20} />}
          </button>
          {showOthers && (
            <div id="store-others" className={`flex flex-col ${mobile ? 'px-4' : ''}`} data-testid="store-others">
              {others.map((b) => (
                <DishRow key={b.food.id} view={b} onOpen={onOpenFood} large={!mobile} />
              ))}
            </div>
          )}
        </div>
      )}

      {onUpload && (
        <p className="mt-5 text-center text-aux text-carbon">
          菜單有誤或缺漏？
          <button type="button" onClick={onUpload} data-testid="store-upload" className="link-brand ml-1 text-aux">
            上傳菜單
          </button>
        </p>
      )}

      {mobile && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-edge bg-white px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto max-w-xl">{nav}</div>
        </div>
      )}
    </section>
  );
}
