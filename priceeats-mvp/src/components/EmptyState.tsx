'use client';

import { dailySeed } from '@/lib/search/filter';
import {eligible} from '@/lib/search/meal-picks';
import { IS_REAL_DATA, VISIBLE_PRESETS, type CenterPreset } from '@/data/centers';
import { outsideCoverage } from '@/lib/geo/nearest';
import { relaxSuggestions } from '@/lib/search/relax';
import { search, type FoodBase } from '@/lib/search/filter';
import type { SearchParams } from '@/types';

/** 空狀態：收據上印「查無資料」＋下一步按鈕。正式資料中心離 8 區都超過 3 公里時，改引導到最近一區或上傳菜單。 */
export function EmptyState({
  index,
  params,
  onParams,
  onPickArea,
  onUpload,
  real = IS_REAL_DATA,
  areas = VISIBLE_PRESETS,
}: {
  index: FoodBase[];
  params: SearchParams;
  onParams: (p: Partial<SearchParams>) => void;
  onPickArea: (name: string) => void;
  onUpload: () => void;
  real?: boolean;
  areas?: readonly CenterPreset[];
}) {
  const far = real ? outsideCoverage(params, areas) : null;
  const suggestions = far ? [] : relaxSuggestions(index, params);
  const wider = suggestions.find((s) => s.kind === 'dist' && s.count > 0);
  const firstChecked=(q:SearchParams)=>eligible(search(index,q),q,dailySeed(),{})[0];
  const byType = real && !far && params.cat !== '不限' && !/素|蔬食|無肉|vegan/i.test(params.cat)
    ? firstChecked({ ...params, cat: '不限' }) : undefined;
  const pick = byType ?? (real && wider ? firstChecked(wider.params) : undefined);
  const cheapest = real && !far && !pick
    ? search(index, { ...params, budget: Infinity, sort: 'price' })[0] : undefined;
  return (
    <div className="receipt" data-testid="empty-state">
      <div className="inspector-hint">
        <span className="inspector-portrait" aria-hidden="true" />
        <span className="text-store">食價稽查員的找餐建議</span>
      </div>
      {far ? (
        <div data-testid="no-coverage">
          <p className="mt-3 text-[16px] font-bold">附近還沒有收錄店家</p>
          <p className="mt-1 text-aux">你選的位置附近還沒有菜單資料。</p>
          <div className="mt-3 flex flex-col gap-2">
            <button type="button" data-testid="nearest-area" onClick={() => {
                onPickArea(far.area.name);
                onParams({ dist: 1000 });
              }} className="btn-ink min-h-[48px] justify-between px-5 text-[15px]">
              <span>看最近的「{far.area.name}」</span>
              <span className="amount text-small">{(far.distanceM / 1000).toFixed(1)}km</span>
            </button>
            <button type="button" data-testid="empty-upload" onClick={onUpload} className="btn-line min-h-[48px] px-5 text-[15px]">
              傳菜單
            </button>
          </div>
        </div>
      ) : params.kcal && search(index, { ...params, kcal: undefined }).length > 0 ? (
        <div className="mt-3">
          <p>附近沒有能確認在 {params.kcal} 大卡內的餐點。</p>
          <button className="btn-line mt-3 min-h-[48px] w-full" type="button" onClick={() => onParams({ kcal: undefined })}>
            不限熱量，保留 {params.budget} 元預算
          </button>
        </div>
      ) : real ? (
        <div className="mt-3">
          {pick ? (
            <>
              <p className="text-aux">保留 {params.budget} 元預算，{byType ? '換個類型' : '多走一點'}就有選擇。</p>
              <button type="button" data-testid="inspector-more"
                onClick={() => onParams(byType ? { cat: '不限' } : { dist: wider!.params.dist })}
                className="btn-line mt-2 min-h-[48px] w-full px-3 py-2 text-left text-[15px]">
                <span>{pick.restaurant.name} · {pick.food.name}　${pick.food.price}<br />
                {byType ? '看所有類型' : '搜尋 ' + wider?.params.dist + ' 公尺內'} ›</span>
              </button>
            </>
          ) : (
            <p className="text-aux">{cheapest && cheapest.food.price > params.budget
              ? `附近符合其他條件的餐點從 ${cheapest.food.price} 元起，還差 ${cheapest.food.price - params.budget} 元。`
              : '附近暫時沒有符合條件的餐點，可以試試其他類型或地點。'}</p>
          )}
        </div>
      ) : (
        <>
          <p className="mt-3 text-[16px] font-bold">查無資料，找不到符合條件的餐點</p>
          <p className="mt-1 text-aux">試著放寬條件：</p>
          <div className="mt-3 flex flex-col gap-2">
            {suggestions.map((s) => (
              <button
                key={s.kind}
                type="button"
                data-testid={`relax-${s.kind}`}
                onClick={() => onParams(s.kind === 'budget' ? { budget: s.params.budget } : { dist: s.params.dist })}
                className="btn-line min-h-[48px] justify-between px-5 text-[15px]"
              >
                <span>{s.label}</span>
                <span className="amount text-small">放寬後有 {s.count} 筆</span>
              </button>
            ))}
            {suggestions.length === 0 && <p className="text-aux">已是最寬鬆的預算與距離，請調整類型或最低評分。</p>}
          </div>
        </>
      )}
    </div>
  );
}
