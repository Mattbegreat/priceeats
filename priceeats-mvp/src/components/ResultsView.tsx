'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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
      <header className="space-y-2 pb-2.5">
        <div className="flex items-center justify-between text-small font-bold">
          <span>PriceEats</span>
          <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
            <span className="amount text-carbon" data-testid="center-text">
              {where} {distLabel(params.dist)}
            </span>
            <RouteTags lines={lines} />
          </span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
          <h1 className="text-title">
            今天的{params.cat === '不限' ? '餐點' : params.cat}
            <br />
            不超過
          </h1>
          <span className="amount text-[clamp(48px,17vw,64px)] leading-[0.95] tracking-[-2px]" data-testid="budget-value">
            ${params.budget}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <p className="flex-1 text-aux" data-testid="result-summary" aria-live="polite">
            <span data-testid="result-count">
              <span className="amount">{results.length}</span>
            </span>{' '}
            道{results.length > 0 && `，先列${SORT_PHRASE[params.sort]}的`}
            {results.length > 0 && <span className="sr-only" data-testid="store-count">{` · ${groups.length} 家店`}</span>}
          </p>
          <button type="button" data-testid="open-filter" onClick={() => setDrawer(true)} className="btn-ink h-11 shrink-0 px-4 text-[15px] font-bold">
            改條件
          </button>
          <ShareButton
            getText={() => resultsShareText(where, params.budget, results.length)}
            className="btn-line h-11 shrink-0 px-4 text-[15px] font-bold"
            location="results"
            testId="share-results"
          />
        </div>
      </header>
      {desktop && (
        <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3" data-testid="desktop-filters">
          <BudgetControl compact value={params.budget} onChange={(budget) => onParams({ budget })} />
          <DistanceChips value={params.dist} onChange={(dist) => onParams({ dist })} />
        </div>
      )}
      <div className="mb-3">
        <LocationNote note={loc.note} />
      </div>
      {results.length === 0 ? (
        <EmptyState index={index} params={params} onParams={onParams} onPickArea={loc.onPickPreset} onUpload={onUpload} />
      ) : desktop ? (
        <div className="grid grid-cols-[minmax(340px,420px)_minmax(0,1fr)] items-start gap-8" data-testid="desktop-split">
          <ul
            ref={listRef}
            className="flex flex-col gap-6 overflow-y-auto pb-4 pr-2"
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
        <ul className="flex flex-col gap-6 pb-2" data-testid="result-list">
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
