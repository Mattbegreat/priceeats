'use client';

import {mealStatus} from './MealFlow';
import {shopTitle} from '@/lib/search/menu-review';
import type {Slot} from '@/lib/search/meal-picks';
import { ChevronRight, Footprints } from 'lucide-react';
import type { LineCode } from '@/data/stations';
import { accentColor } from '@/lib/geo/station';
import { walkLabel } from '@/lib/geo/walk';
import type { StoreGroup } from '@/lib/search/group';
import { energyText } from '@/lib/search/meal-energy';
import { isMultiServing } from '@/lib/search/multi-serving';
import { RatingText } from './Badges';

/** 卡上最多列幾道餐點 (v3：預算內最貼近預算的 2 道) */
export const CARD_DISHES = 2;

/**
 * 一家店一張卡片：店名、步行時間、預算內最貼近預算的 2 道餐點 (左名稱右價格)、品牌綠連結。
 * 整張卡可點 (店名按鈕以 ::after 撐滿卡片；鍵盤 Tab 到店名即可)。
 * 手機點餐名進詳情，店名與查看菜單仍進店家頁。桌機 (selected 有值)：只更新右欄，選中時左邊線與細框用路線色。
 */
export function StoreCard({ day, slot,
  group,
  lines,
  selected,
  onSelect,
  onOpenFood,
}: {
  day?:string; slot?:Slot;
  group: StoreGroup;
  /** 搜尋中心對應的路線 (不是店家各自的站) */
  lines: LineCode[];
  /** 桌機清單才傳：是否為選中的店 */
  selected?: boolean;
  onSelect: (id: string) => void;
  onOpenFood?: (id: string) => void;
}) {
  const { restaurant, distanceM, rating } = group.head;
  const shown = group.items.slice(0, selected === undefined ? 1 : CARD_DISHES);
  const total = group.items.length;
  const inList = selected !== undefined;
  const accent = accentColor(lines);
  return (
    <div
      className="focus-store-card"
      data-testid="store-card"
      data-selected={inList ? String(selected) : undefined}
      style={
        inList && selected
          ? { borderColor: accent, backgroundColor: `color-mix(in srgb, ${accent} 8%, white)`, boxShadow: `inset 5px 0 0 ${accent}` }
          : undefined
      }
    >
      <h2 className="min-w-0 text-lg font-extrabold leading-tight" title={restaurant.name}>
        <button
          type="button"
          onClick={() => onSelect(restaurant.id)}
          aria-label={`${restaurant.name}，查看菜單`}
          aria-current={selected ? 'true' : undefined}
          data-testid="store-open"
          className="block min-h-[44px] w-full truncate text-left leading-[44px] font-[inherit] after:absolute after:inset-0 after:z-[1] after:content-['']"
        >
          {shopTitle(restaurant.name)}
        </button>
      </h2>
      <p className="focus-walk" data-testid="store-walk">
        <Footprints aria-hidden size={15} />{walkLabel(distanceM)}
      </p>
      {day&&!restaurant.is_test_data&&<p className="text-small text-carbon">{mealStatus(group.head,day,slot??'lunch')}</p>}
      {restaurant.is_test_data && (
        <p className="mt-0.5 text-[12px] leading-snug text-carbon/80">
          測試資料 · <RatingText rating={rating} isTest />
        </p>
      )}
      <ul className="mt-1" data-testid="store-rep">
        {shown.map((v, i) => (
          <li
            key={v.food.id}
            className={`relative flex min-h-[44px] items-baseline justify-between gap-3 py-1.5 ${i < shown.length - 1 ? 'border-b border-leader' : ''}`}
          >
            <span className={`min-w-0 leading-snug ${inList ? 'text-[16px]' : 'text-[18px]'}`}>
              {!inList && onOpenFood ? (
                <button type="button" className="text-left font-semibold after:absolute after:inset-0 after:z-[2] after:content-['']"
                  aria-label={`${v.food.name} ${v.food.price} 元，${energyText(v) ? energyText(v) + '，' : ''}查看詳情`}
                  onClick={() => onOpenFood(v.food.id)}>
                  {v.food.name}
                </button>
              ) : v.food.name}
              {energyText(v) && <span className="mt-0.5 block text-[15px] font-normal text-carbon">{energyText(v)}</span>}
              {isMultiServing(v) && (
                <span className="tag ml-1.5 align-middle" data-testid="multi-tag">
                  多人份
                </span>
              )}
              {v.freshness === 'old' && (
                <span className="ml-1.5 text-small font-normal text-carbon" data-testid="old-tag">
                  舊資料
                </span>
              )}
            </span>
            <span className="amount focus-card-price" data-testid="card-price">
              <span>$</span>
              {v.food.price}
              {!inList && onOpenFood && <ChevronRight className="inline align-middle" size={16} aria-hidden />}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-1 border-t border-leader">
        <button
          type="button"
          onClick={() => onSelect(restaurant.id)}
          data-testid="store-menu-btn"
          className={`link-brand relative z-10 pr-3 ${inList ? 'text-[16px]' : 'text-[17px]'}`}
        >
          {inList && total > CARD_DISHES ? `看這家全部 ${total} 道餐點` : '查看菜單'}
          <ChevronRight aria-hidden size={18} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}
