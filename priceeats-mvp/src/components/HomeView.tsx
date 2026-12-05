'use client';

import { useState } from 'react';
import { ChevronDown, MapPin, Search } from 'lucide-react';
import { centerLabel } from '@/data/centers';
import { withinWords } from '@/lib/geo/format';
import { distLabel } from '@/lib/search/params';
import type { FoodView, SearchParams } from '@/types';
import { BudgetControl } from './BudgetControl';
import { CategoryChips, DistanceChips } from './Chips';
import { CenterSelect, GpsLink, LocationNote, type LocSource } from './LocationPanel';
import { LeaderRow } from './Receipt';
import { TestDataTag } from './Badges';

export interface LocProps {
  source: LocSource;
  note: string | null;
  locating: boolean;
  onUseGps: () => void;
  onPickPreset: (name: string) => void;
}

export function HomeView({
  params,
  onParams,
  onSearch,
  isMock,
  loc,
  results,
}: {
  params: SearchParams;
  onParams: (p: Partial<SearchParams>) => void;
  onSearch: () => void;
  isMock: boolean;
  loc: LocProps;
  /** 資料載入前為 null：範例清單不出現，也不擋操作 */
  results: FoodView[] | null;
}) {
  const [panel, setPanel] = useState(false);
  const where = loc.source === 'gps' ? '目前位置' : centerLabel(params);
  const sample = results ? results.slice(0, 3) : [];
  return (
    <div className="flex flex-col gap-4" data-testid="home-view">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-expanded={panel}
          aria-controls="home-location"
          data-testid="center-button"
          onClick={() => setPanel((o) => !o)}
          className="tap flex min-w-0 items-center gap-1.5 text-left"
        >
          <MapPin aria-hidden size={20} className="shrink-0" />
          <span className="min-w-0 truncate text-[17px] font-bold">
            {where} {distLabel(params.dist)}
          </span>
          <ChevronDown aria-hidden size={18} className="shrink-0" />
        </button>
        <span className="text-small font-semibold text-carbon">PriceEats</span>
      </div>
      {panel && (
        <div id="home-location" className="receipt" data-testid="location-panel">
          <p className="mb-2 text-[15px] font-bold">出發點</p>
          <CenterSelect lat={params.lat} lng={params.lng} source={loc.source} onPickPreset={loc.onPickPreset} />
          <p className="mb-2 mt-3 text-[15px] font-bold">走多遠</p>
          <DistanceChips value={params.dist} onChange={(dist) => onParams({ dist })} />
        </div>
      )}
      <h1 className="text-[clamp(26px,8vw,32px)] font-extrabold leading-[1.2]">
        今天這餐，
        <br />
        最多花多少？
      </h1>
      {isMock && (
        <p className="note-box" data-testid="mock-banner">
          目前使用測試資料：店家、價格與評分皆為模擬，並非真實店家資料。
        </p>
      )}
      <div className="receipt space-y-4 !p-4 ">
        <section aria-label="預算">
          <p className="mb-2 text-small font-semibold text-carbon">預算上限</p>
          <BudgetControl value={params.budget} onChange={(budget) => onParams({ budget })} />
        </section>
        <section aria-label="類型">
          <p className="mb-2 text-small font-semibold text-carbon">想吃什麼</p>
          <CategoryChips scroll bleed="-mx-4 px-4" value={params.cat} onChange={(cat) => onParams({ cat })} />
        </section>
        <button type="button" data-testid="search-button" onClick={onSearch} className="btn-ink h-14 w-full gap-2 text-[17px]">
          <Search aria-hidden size={20} />
          找 {params.budget} 元內的餐點
        </button>
        <div className="flex flex-col items-start">
          <GpsLink locating={loc.locating} onUseGps={loc.onUseGps} />
          <LocationNote note={loc.note} />
        </div>
      </div>
      {results && (
        <section className="receipt" data-testid="sample-receipt" aria-label="附近預算內的餐點">
          <h2 className="text-[16px] font-bold">{where}附近，今天查得到</h2>
          <div className="mt-1 flex flex-col">
            {sample.length === 0 && <p className="py-3 text-aux text-carbon">這個範圍內沒有 {params.budget} 元內的餐點。</p>}
            {sample.map((v) => (
              <div key={v.food.id} className="flex min-h-[48px] items-center border-b border-leader last:border-b-0">
                <LeaderRow left={v.food.name} right={v.food.price} />
              </div>
            ))}
          </div>
          <p className="mt-2 text-small text-carbon">
            {withinWords(params.dist)}共 <span className="amount" data-testid="sample-count">{results.length}</span> 道
            {isMock && (
              <>
                {' '}
                <TestDataTag />
              </>
            )}
          </p>
        </section>
      )}
    </div>
  );
}
