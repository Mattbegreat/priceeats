'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, MapPin, SlidersHorizontal } from 'lucide-react';
import { centerLabel } from '@/data/centers';
import { accentColor, linesAt, nearestStation } from '@/lib/geo/station';
import { storeMenu } from '@/lib/search/store-menu';
import type { FoodBase } from '@/lib/search/filter';
import { groupByStore } from '@/lib/search/group';
import type { FoodView, SearchParams, SortKey } from '@/types';
import { EmptyState } from './EmptyState';
import { FilterDrawer } from './FilterDrawer';
import { LocationNote } from './LocationPanel';
import { ShareButton } from './ShareButton';
import { resultsShareText } from '@/lib/share';
import { StoreCard } from './StoreCard';
import { StorePanel } from './StorePanel';
import { BudgetControl } from './BudgetControl';
import { FilterPill } from './FilterPill';
import { DistanceChips } from './Chips';
import { RouteTags } from './RouteTag';
import type { LocProps } from './HomeView';

/** 距離膠囊文字：500 公尺／1 公里 */
const distPillLabel = (d: number) => (d >= 1000 ? `${d / 1000} 公里` : `${d} 公尺`);

const SORT_PHRASE: Record<SortKey, string> = {
  budget: '最貼近預算',
  price: '最便宜',
  distance: '最近',
  rating: '評價最高',
};

export function ResultsView({
  index,
  params,
  results,
  desktop,
  selectedStore,
  onParams,
  onOpenStore,
  onSelectStore,
  onOpenFood,
  onNavigate,
  onUpload,
  loc,
}: {
  index: FoodBase[];
  params: SearchParams;
  results: FoodView[];
  /** 桌機 (>= 1024px)：兩欄，左清單右菜單面板 */
  desktop: boolean;
  /** 網址 store= (桌機選中的店)；不在目前結果中就退回第一家 */
  selectedStore: string | null;
  onParams: (p: Partial<SearchParams>) => void;
  /** 手機：進店家頁 */
  onOpenStore: (id: string) => void;
  /** 桌機：只更新右欄 */
  onSelectStore: (id: string) => void;
  onOpenFood: (id: string) => void;
  onNavigate: () => void;
  onUpload: () => void;
  loc: LocProps;
}) {
  const groups = useMemo(() => groupByStore(results), [results]);
  const [drawer, setDrawer] = useState(false);
  const lines = useMemo(() => linesAt({ lat: params.lat, lng: params.lng }), [params.lat, params.lng]);
  const selId = desktop ? (groups.find((g) => g.restaurantId === selectedStore) ?? groups[0])?.restaurantId ?? null : null;
  const menu = useMemo(() => (selId ? storeMenu(index, results, params, selId) : null), [index, results, params, selId]);
  // 桌機：左欄清單高度填滿視窗剩餘空間 (獨立捲動)
  const listRef = useRef<HTMLUListElement>(null);
  const [listH, setListH] = useState<number | null>(null);
  useEffect(() => {
    if (!desktop) return;
    const fit = () => {
      const top = listRef.current?.getBoundingClientRect().top;
      if (top !== undefined) setListH(Math.max(360, Math.round(window.innerHeight - top - 56)));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [desktop, results.length]);
  const where = loc.source === 'gps' ? '目前位置' : centerLabel(params);
  /** v3 地點文字：400m 內有站＝「港墘站附近」；GPS＝「目前位置附近」；其餘＝地點名＋「附近」 */
  const station = loc.source === 'gps' ? null : nearestStation({ lat: params.lat, lng: params.lng });
  const placeText = loc.source === 'gps' ? '目前位置附近' : station ? `${station.name.replace(/站$/, '')}站附近` : `${where}附近`;
  const budgetPill = (
    <FilterPill label={`${params.budget} 元內`} ariaLabel={`預算：${params.budget} 元內`} testId="budget-pill" desktop={desktop}>
      {() => <BudgetControl compact value={params.budget} onChange={(budget) => onParams({ budget })} />}
    </FilterPill>
  );
  const distPill = (
    <FilterPill label={distPillLabel(params.dist)} ariaLabel={`距離：${distPillLabel(params.dist)}`} testId="dist-pill" desktop={desktop}>
      {(close) => (
        <DistanceChips
          value={params.dist}
          onChange={(dist) => {
            onParams({ dist });
            close();
          }}
        />
      )}
    </FilterPill>
  );
  const moreBtn = (
    <button
      type="button"
      data-testid="open-filter"
      aria-label="更多條件"
      onClick={() => setDrawer(true)}
      className={desktop ? 'inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-[16px] font-semibold text-brand' : 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-carbon'}
    >
      <SlidersHorizontal aria-hidden size={desktop ? 18 : 22} />
      {desktop && '更多條件'}
    </button>
  );
  const share = (
    <ShareButton
      icon
      getText={() => resultsShareText(where, params.budget, results.length)}
      className="btn-line h-11 w-11 shrink-0 !bg-transparent !border-transparent text-carbon"
      location="results"
      testId="share-results"
    />
  );
  const inertProps = { 'aria-hidden': drawer || undefined, ...({ inert: drawer ? '' : undefined } as object) };
  return (
    <div>
      <h1 className="sr-only" data-testid="results-heading">
        {where}附近 · {params.cat !== '不限' && `${params.cat} · `}
        <span data-testid="budget-value">${params.budget}</span> 以內 · {groups.length} 家店
      </h1>
      {desktop ? (
        <header className="pb-5 pt-2" {...inertProps}>
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <MapPin aria-hidden size={36} fill="currentColor" className="shrink-0" style={{ color: accentColor(lines) }} />
              <span className="truncate text-[40px] font-extrabold leading-tight" data-testid="center-text">
                {placeText}
              </span>
              <RouteTags lines={lines} />
            </div>
            {share}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3" data-testid="desktop-filters">
            {budgetPill}
            {distPill}
            {moreBtn}
          </div>
        </header>
      ) : (
        <header className="sticky top-0 z-20 -mx-5 -mt-4 bg-white px-5 pb-3 pt-3" {...inertProps}>
          <div className="flex items-center justify-between gap-2">
            <span className="shrink-0 text-[26px] font-extrabold tracking-tight text-brand">PriceEats</span>
            <span className="flex min-w-0 items-center">
              <button
                type="button"
                onClick={() => setDrawer(true)}
                aria-label="切換地點與條件"
                className="tap flex min-w-0 items-center gap-1 text-left"
              >
                <MapPin aria-hidden size={22} fill="currentColor" className="shrink-0" style={{ color: accentColor(lines) }} />
                <span className="min-w-0 truncate text-[18px] font-bold" data-testid="center-text">
                  {placeText}
                </span>
                <ChevronDown aria-hidden size={20} className="shrink-0" />
              </button>
              {share}
            </span>
          </div>
          {lines.length > 0 && (
            <div className="-mt-2 flex justify-end pr-12 text-small">
              <RouteTags lines={lines} />
            </div>
          )}
          <div className="mt-2 flex items-center gap-2" data-testid="filter-row">
            {budgetPill}
            {distPill}
            {moreBtn}
            <span className="ml-auto shrink-0 text-[16px] text-carbon max-[359px]:hidden" data-testid="store-total">
              {groups.length} 家店
            </span>
          </div>
        </header>
      )}
      <p className="sr-only" data-testid="result-summary" aria-live="polite">
        <span data-testid="result-count">
          <span className="amount">{results.length}</span>
        </span>{' '}
        道{results.length > 0 && `，先列${SORT_PHRASE[params.sort]}的`}
        {results.length > 0 && <span className="sr-only" data-testid="store-count">{` · ${groups.length} 家店`}</span>}
      </p>
      <div className="mb-3">
        <LocationNote note={loc.note} />
      </div>
      {results.length === 0 ? (
        <EmptyState index={index} params={params} onParams={onParams} onPickArea={loc.onPickPreset} onUpload={onUpload} />
      ) : desktop ? (
        <div className="grid grid-cols-[2fr_3fr] items-start gap-5" data-testid="desktop-split">
          <div className="rounded-2xl border border-edge bg-white px-4 pb-2 pt-5">
            <div className="flex items-baseline justify-between px-2 pb-3">
              <h2 className="text-[22px] font-extrabold">店家</h2>
              <span className="text-[16px] text-carbon">{groups.length} 家店</span>
            </div>
            <ul
              ref={listRef}
              className="flex flex-col gap-3 overflow-y-auto px-1 pb-3"
              style={listH ? { height: listH } : { height: 'calc(100vh - 360px)' }}
              data-testid="result-list"
            >
              {groups.map((g) => (
                <li key={g.restaurantId}>
                  <StoreCard group={g} lines={lines} selected={g.restaurantId === selId} onSelect={onSelectStore} />
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 overflow-y-auto rounded-2xl border border-edge bg-white px-8 py-7" style={listH ? { height: listH + 76 } : undefined} data-testid="store-pane">
            {menu && <StorePanel menu={menu} lines={lines} budget={params.budget} onOpenFood={onOpenFood} onNavigate={onNavigate} onUpload={onUpload} />}
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-4 pb-2 pt-1" data-testid="result-list">
          {groups.map((g) => (
            <li key={g.restaurantId}>
              <StoreCard group={g} lines={lines} onSelect={onOpenStore} />
            </li>
          ))}
        </ul>
      )}
      {drawer && (
        <FilterDrawer
          params={params}
          onParams={onParams}
          count={results.length}
          loc={{ source: loc.source, locating: loc.locating, onUseGps: loc.onUseGps, onPickPreset: loc.onPickPreset }}
          onClose={() => setDrawer(false)}
        />
      )}
    </div>
  );
}
