'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, MapPin, SlidersHorizontal } from 'lucide-react';
import { centerLabel } from '@/data/centers';
import { linesAt } from '@/lib/geo/station';
import { distLabel } from '@/lib/search/params';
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
import { DistanceChips } from './Chips';
import { RouteTags } from './RouteTag';
import type { LocProps } from './HomeView';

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
      if (top !== undefined) setListH(Math.max(360, Math.round(window.innerHeight - top - 88)));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [desktop, results.length]);
  const where = loc.source === 'gps' ? '目前位置' : centerLabel(params);
  return (
    <div>
      <header className="sticky top-0 z-20 -mx-5 bg-white px-5 pb-2 pt-1" aria-hidden={drawer || undefined} {...({ inert: drawer ? "" : undefined } as object)}>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setDrawer(true)}
            aria-label="切換地點與條件"
            className="tap flex min-w-0 items-center gap-1.5 text-left"
          >
            <MapPin aria-hidden size={20} className="shrink-0" />
            <span className="min-w-0 truncate text-[17px] font-bold" data-testid="center-text">
              {where} {distLabel(params.dist)}
            </span>
            <ChevronDown aria-hidden size={18} className="shrink-0" />
          </button>
          <span className="flex shrink-0 items-center gap-2">
            <RouteTags lines={lines} />
            <ShareButton
              icon
              getText={() => resultsShareText(where, params.budget, results.length)}
              className="btn-line h-11 w-11 shrink-0"
              location="results"
              testId="share-results"
            />
          </span>
        </div>
        <div
          className="chip-scroll -mx-5 mt-1 flex items-center gap-2 overflow-x-auto px-5 py-1"
          data-testid={desktop ? 'desktop-filters' : 'filter-row'}
        >
          <BudgetControl compact row value={params.budget} onChange={(budget) => onParams({ budget })} />
          <DistanceChips row value={params.dist} onChange={(dist) => onParams({ dist })} />
          <button type="button" data-testid="open-filter" onClick={() => setDrawer(true)} className="opt opt-pill opt-compact gap-1.5">
            <SlidersHorizontal aria-hidden size={16} />
            篩選
          </button>
        </div>
      </header>
      <div className="pb-3 pt-2">
        <h1 className="text-[18px] font-bold leading-snug" data-testid="results-heading">
          {where}附近 · {params.cat !== '不限' && `${params.cat} · `}
          <span data-testid="budget-value">${params.budget}</span> 以內 · {groups.length} 家店
        </h1>
        <p className="mt-0.5 text-small text-carbon" data-testid="result-summary" aria-live="polite">
          <span data-testid="result-count">
            <span className="amount">{results.length}</span>
          </span>{' '}
          道{results.length > 0 && `，先列${SORT_PHRASE[params.sort]}的`}
          {results.length > 0 && <span className="sr-only" data-testid="store-count">{` · ${groups.length} 家店`}</span>}
        </p>
      </div>
      <div className="mb-3">
        <LocationNote note={loc.note} />
      </div>
      {results.length === 0 ? (
        <EmptyState index={index} params={params} onParams={onParams} onPickArea={loc.onPickPreset} onUpload={onUpload} />
      ) : desktop ? (
        <div className="grid grid-cols-[minmax(340px,420px)_minmax(0,1fr)] items-start gap-6" data-testid="desktop-split">
          <ul
            ref={listRef}
            className="flex flex-col gap-3 overflow-y-auto pb-4 pr-2"
            style={listH ? { height: listH } : { height: 'calc(100vh - 360px)' }}
            data-testid="result-list"
          >
            {groups.map((g) => (
              <li key={g.restaurantId}>
                <StoreCard group={g} lines={lines} selected={g.restaurantId === selId} onSelect={onSelectStore} />
              </li>
            ))}
          </ul>
          <div className="min-w-0 overflow-y-auto pb-4 pr-1" style={listH ? { height: listH } : undefined} data-testid="store-pane">
            {menu && <StorePanel menu={menu} lines={lines} budget={params.budget} onOpenFood={onOpenFood} onNavigate={onNavigate} />}
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-3 pb-2" data-testid="result-list">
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
