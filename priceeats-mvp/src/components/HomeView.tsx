'use client';

import { useRef, useState } from 'react';
import { Check, ChevronDown, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { centerLabel, VISIBLE_PRESETS } from '@/data/centers';
import { linesAt } from '@/lib/geo/station';
import { withinWords } from '@/lib/geo/format';
import type { SearchParams } from '@/types';
import { AREAS } from '@/data/areas';
import { EnergyLimit } from './BudgetLink';
import { BudgetControl } from './BudgetControl';
import { CategoryChips, DistanceChips } from './Chips';
import { GpsLink, LocationNote, type LocSource } from './LocationPanel';
import { FocusSkyline, FocusWordmark } from './FocusArtwork';
import { RouteTags } from './RouteTag';

export interface LocProps {
  source: LocSource;
  note: string | null;
  locating: boolean;
  onUseGps: () => void;
  onPickPreset: (name: string) => void;
}

export function HomeView({
  params, onParams, onSearch, isMock, loc, storeCount,
}: {
  params: SearchParams;
  onParams: (p: Partial<SearchParams>) => void;
  onSearch: () => void;
  isMock: boolean;
  storeCount: number | null;
  loc: LocProps;
}) {
  const [filters, setFilters] = useState(false);
  const picker = useRef<HTMLDialogElement>(null);
  const where = loc.source === 'gps' ? '目前位置' : centerLabel(params);
  const lines = linesAt(params);
  const meal = new URLSearchParams({budget: String(params.budget), kcal: String(params.kcal ?? 0)});
  const area = AREAS.find(a => a.center === where)?.slug;
  if (area) meal.set('area', area);

  return (
    <div data-testid="home-view">
      <div className="focus-brand-row lg:hidden"><FocusWordmark /></div>
      <section className="focus-surface" aria-labelledby="finder-title">
        <div className="focus-sky">
          <div className="inspector-title">
            <span>食價稽查員</span>
            <h1 id="finder-title">附近吃什麼？</h1>
          </div>
          <FocusSkyline />
          <span className="inspector-portrait" aria-hidden="true" />
        </div>
        <form className="focus-finder" onSubmit={(event) => { event.preventDefault(); onSearch(); }}>
          <div className="focus-location">
            <p id="finder-from" className="focus-label">從哪裡出發？</p>
            <button type="button" data-testid="center-button" aria-haspopup="dialog" aria-labelledby="finder-from finder-where"
              className="focus-place" onClick={() => picker.current?.showModal()}>
              <MapPin aria-hidden size={22} />
              <span id="finder-where" className="min-w-0 flex-1">{where}</span>
              <span className="hidden min-[390px]:inline-flex"><RouteTags lines={lines} /></span>
              <ChevronDown aria-hidden size={19} />
            </button>
          </div>
          <fieldset className="focus-budget">
            <legend className="focus-label">一餐多少錢以內？</legend>
            <BudgetControl focus storeCount={storeCount} value={params.budget} onChange={(budget) => onParams({ budget })}>
              <EnergyLimit params={params} onParams={onParams} />
            </BudgetControl>
          </fieldset>
          <button type="submit" data-testid="search-button" className="focus-cta">
            <Search aria-hidden size={22} /> 看附近餐點
          </button>
          <div className="focus-extras">
            <GpsLink locating={loc.locating} onUseGps={loc.onUseGps} />
            <button className="focus-quiet" type="button" aria-expanded={filters} aria-controls="finder-filters"
              data-testid="home-more" onClick={() => setFilters((value) => !value)}>
              <SlidersHorizontal aria-hidden size={16} /> 更多條件
            </button>
          </div>
          <LocationNote note={loc.note} />
          {filters && (
            <div id="finder-filters" className="focus-reveal">
              <section aria-label="走多遠" className="min-w-0 space-y-2">
                <p className="focus-label">走多遠</p>
                <DistanceChips value={params.dist} onChange={(dist) => onParams({ dist })} />
              </section>
              <section aria-label="想吃什麼" className="min-w-0 space-y-2">
                <p className="focus-label">想吃什麼</p>
                <CategoryChips scroll value={params.cat} onChange={(cat) => onParams({ cat })} />
              </section>
              <a className="focus-quiet" data-testid="meal-budget" href={`/budget/?${meal}`}>依餐名找餐、試算半飯 ›</a>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-1">
          <p className="focus-helper">搜尋範圍：{withinWords(params.dist)}{params.cat !== '不限' && ` · ${params.cat}`}</p>
          <a className="focus-quiet !text-sm" href={`/budget/?${meal}&tab=log`}>用餐紀錄 ›</a>
          </div>
        </form>
      </section>
      {isMock && (
        <p className="note-box mt-4" data-testid="mock-banner">
          目前使用測試資料：店家、價格與評分皆為模擬，並非真實店家資料。
        </p>
      )}
      <dialog className="focus-dialog" aria-labelledby="finder-dialog-title" ref={picker}>
        <div className="focus-dialog-body" data-testid="location-panel">
          <div className="flex items-center justify-between gap-2">
            <h2 id="finder-dialog-title" className="text-xl font-bold">選擇出發點</h2>
            <button type="button" className="focus-icon-button" aria-label="關閉出發點" onClick={() => picker.current?.close()}>
              <X aria-hidden size={20}/>
            </button>
          </div>
          <ul className="mt-2">
            {VISIBLE_PRESETS.map((center) => (
              <li key={center.name}>
                <button type="button" aria-pressed={center.name === where} className="focus-area-option" onClick={() => {
                  loc.onPickPreset(center.name);
                  picker.current?.close();
                }}>
                  <span className="min-w-0 flex-1">{center.name}</span>
                  <RouteTags lines={linesAt(center)} />
                  {center.name === where && <Check aria-hidden size={18} />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </div>
  );
}
