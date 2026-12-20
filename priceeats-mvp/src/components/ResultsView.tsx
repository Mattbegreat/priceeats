'use client';

import { MealPicks, type Meals } from './MealFlow';
import { mainDish,storeKey,matchesMood } from '@/lib/search/meal-picks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, MapPin, SlidersHorizontal, Utensils } from 'lucide-react';
import { centerLabel } from '@/data/centers';
import { accentColor, linesAt, nearestStation } from '@/lib/geo/station';
import { withinWords } from '@/lib/geo/format';
import { storeMenu } from '@/lib/search/store-menu';
import { search, type FoodBase } from '@/lib/search/filter';
import { groupByStore } from '@/lib/search/group';
import type { FoodView, SearchParams, SortKey } from '@/types';
import { EmptyState } from './EmptyState';
import { FilterDrawer } from './FilterDrawer';
import { FocusWordmark } from './FocusArtwork';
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

const distPillLabel = (d: number) => (d >= 1000 ? `${d / 1000} 公里` : `${d} 公尺`);
const SORT_PHRASE: Record<SortKey, string> = {
  budget: '最貼近預算',
  price: '最便宜',
  distance: '最近',
  rating: '評價最高',
};

export function ResultsView({ meals,pool,seed,
  index, params, results, desktop, selectedStore, shownCount, onShowMore, onEditSearch,
  onParams, onOpenStore, onSelectStore, onOpenFood, onNavigate, onUpload, loc,
}: {
  meals:Meals;
  pool:FoodView[];
  seed:string;
  index: FoodBase[];
  params: SearchParams;
  results: FoodView[];
  desktop: boolean;
  selectedStore: string | null;
  shownCount: number;
  onShowMore: (after: number) => void;
  onEditSearch: () => void;
  onParams: (p: Partial<SearchParams>) => void;
  onOpenStore: (id: string) => void;
  onSelectStore: (id: string) => void;
  onOpenFood: (id: string) => void;
  onNavigate: () => void;
  onUpload: () => void;
  loc: LocProps;
}) {
  const groups = useMemo(() => groupByStore(results), [results]);
  const [drawer, setDrawer] = useState(false);
  const lines = useMemo(() => linesAt({ lat: params.lat, lng: params.lng }), [params.lat, params.lng]);
  const gain = useMemo(() => {
    if (params.mood || Object.keys(meals.book.skips??{}).length || params.budget !== 100 || !results.length) return null;
    const next = search(index, { ...params, budget: 150 });
    const stores = new Set(next.map(r => r.restaurant.id)).size - groups.length;
    return stores > 0 ? { stores, dishes: next.length - results.length } : null;
  }, [index, params, results, groups.length, meals.book.skips]);
  const selIndex = desktop && selectedStore ? groups.findIndex((g) => g.restaurantId === selectedStore) : -1;
  // Deep links retain their selected store even if it sits past the initial three.
  const selId = selIndex >= 0 ? groups[selIndex].restaurantId : null;
  const menu = useMemo(() => (selId ? storeMenu(index, results, params, selId) : null), [index, results, params, selId]);
  const limit = Math.min(groups.length, Math.max(shownCount, selIndex + 1));
  const listRef = useRef<HTMLUListElement>(null);
  const [listH, setListH] = useState<number | null>(null);
  const revealIndex = useRef<number | null>(null);
  useEffect(() => {
    if (!desktop || results.length === 0) return;
    const fit = () => {
      const top = listRef.current?.getBoundingClientRect().top;
      if (top !== undefined) setListH(Math.max(360, Math.round(window.innerHeight - top - 52)));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [desktop, results.length]);
  useEffect(() => {
    const index = revealIndex.current;
    if (index === null || index >= limit) return;
    listRef.current?.children[index]?.querySelector<HTMLButtonElement>('[data-testid="store-open"]')?.focus();
    revealIndex.current = null;
  }, [limit]);

  const where = loc.source === 'gps' ? '目前位置' : centerLabel(params);
  const station = loc.source === 'gps' ? null : nearestStation({ lat: params.lat, lng: params.lng });
  const place = where === '自訂位置' && station ? station.name : where;
  const placeText = place + '附近';
  const openMore = () => {
    revealIndex.current = limit;
    onShowMore(limit);
  };
  return (
    <div data-testid="focus-results">
      <div inert={drawer || undefined}>
        <div className="focus-results-top">
          <button className="focus-quiet" type="button" onClick={onEditSearch} data-testid="edit-search">
            <ArrowLeft aria-hidden size={18} /> 改搜尋
          </button>
          <span className="lg:hidden"><FocusWordmark /></span>
          <ShareButton icon getText={() => resultsShareText(where, params.budget, results.length)}
            className="focus-icon-button !bg-transparent" location="results" testId="share-results" />
        </div>
        <header className="focus-results-header">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <MapPin aria-hidden size={22} className="shrink-0" style={{ color: accentColor(lines) }} />
            <h1 data-testid="results-heading"><span data-testid="center-text">{placeText}</span></h1>
            <RouteTags lines={lines} />
          </div>
          <div className="focus-result-brief">
            <div className="focus-result-context">
              <span><strong data-testid="budget-value">${params.budget}</strong> 元內</span>
              {params.kcal && <span className="font-bold text-store">{params.kcal} 大卡內</span>}
              <span>{withinWords(params.dist)}{params.cat !== '不限' && ` · ${params.cat}`}</span>
            </div>
            <button type="button" className="focus-quiet" data-testid="open-filter" onClick={() => setDrawer(true)}>
              <SlidersHorizontal aria-hidden size={17} /> 更多條件
            </button>
          </div>
        </header>
        {desktop && (
          <div data-testid="desktop-filters" className="focus-desktop-quick">
            <FilterPill label={`${params.budget} 元內`} ariaLabel={`預算：${params.budget} 元內`} testId="budget-pill" desktop>
              {() => <BudgetControl compact value={params.budget} onChange={(budget) => onParams({ budget })} />}
            </FilterPill>
            <FilterPill label={distPillLabel(params.dist)} ariaLabel={`距離：${distPillLabel(params.dist)}`} testId="dist-pill" desktop>
              {(close) => <DistanceChips value={params.dist} onChange={(dist) => { onParams({ dist }); close(); }} />}
            </FilterPill>
          </div>
        )}
        {loc.note && <div className="mt-2"><LocationNote note={loc.note} /></div>}
        <p className="sr-only" data-testid="result-summary" aria-live="polite">
          <span data-testid="result-count">{results.length}</span> 道{results.length > 0 && (
            <>，先列{SORT_PHRASE[params.sort]}的<span data-testid="store-count"> · {groups.length} 家店</span></>
          )}
        </p>
        {index.some(x=>!x.restaurant.is_test_data)&&<MealPicks pool={pool} seed={seed} meals={meals} params={params} onParams={onParams}
          count={results.filter(mainDish).length} onOpen={onOpenFood} accent={accentColor(lines)} />}
        {groups.length === 0 ? (
          <EmptyState index={index.filter(x=>!((meals.book.skips?.[storeKey(x.restaurant)]?.until??'')>meals.day)&&matchesMood({...x,distanceM:0},params.mood))} params={params} onParams={onParams} onPickArea={loc.onPickPreset} onUpload={onUpload} />
        ) : (
          <div className={desktop ? 'focus-desktop-grid' : undefined} data-testid={desktop ? 'desktop-split' : undefined}>
            <ul ref={listRef} className={desktop ? 'focus-list focus-desktop-list mt-3' : 'focus-list mt-3'}
              style={desktop ? { height: listH ?? 460 } : undefined} data-testid="result-list"
              aria-label="附近符合預算的店家">
              {groups.slice(0, limit).map((group) => (
                <li key={group.restaurantId}>
                  <StoreCard day={meals.day} slot={params.slot} group={group} lines={lines} selected={desktop ? group.restaurantId === selId : undefined}
                    onSelect={desktop ? onSelectStore : onOpenStore} onOpenFood={onOpenFood} />
                </li>
              ))}
              {gain && (
                <li>
                  <button type="button" className="focus-quiet w-full" data-testid="raise-budget"
                    onClick={() => onParams({ budget: 150 })}>
                    改看 150 元內
                  </button>
                </li>
              )}
              {limit < groups.length && (
                <li key="show-more">
                  <button type="button" className="focus-load-more" data-testid="show-more-stores" onClick={openMore}>
                    再看 {Math.min(3, groups.length - limit)} 家店 <ChevronDown aria-hidden size={18} />
                  </button>
                </li>
              )}
            </ul>
            {desktop && (
              <div className="focus-store-pane" style={listH ? { maxHeight: listH } : undefined} data-testid="store-pane">
                {menu ? (
                  <StorePanel key={menu.restaurant.id} menu={menu} lines={lines} budget={params.budget} kcal={params.kcal}
                    onOpenFood={onOpenFood} onNavigate={onNavigate} onUpload={onUpload} />
                ) : (
                  <div className="focus-pane-hint"><Utensils aria-hidden size={22} /> 選一家店看菜單</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      {drawer && (
        <FilterDrawer params={params} onParams={onParams} count={results.length}
          loc={{ source: loc.source, locating: loc.locating, onUseGps: loc.onUseGps, onPickPreset: loc.onPickPreset }}
          onClose={() => setDrawer(false)} />
      )}
    </div>
  );
}
