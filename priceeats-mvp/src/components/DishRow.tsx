'use client';

import {pendingReason,small} from '@/lib/search/menu-review';
import { updatedLabel } from '@/lib/pricing/freshness';
import type { FoodBase } from '@/lib/search/filter';
import { energyText } from '@/lib/search/meal-energy';
import { isMultiServing } from '@/lib/search/multi-serving';

/** 一道餐點列 (整列可點開餐點頁)：左名稱、右價格；large＝桌機右欄大字 */
export function DishRow({ view, onOpen, large = false }: { view: FoodBase; onOpen: (id: string) => void; large?: boolean }) {
  const { food, restaurant, verification, freshness } = view;
  const date = verification?.verified_at;
  const label = date && Number.isFinite(new Date(date).getTime())
    ? `菜單 ${updatedLabel(date, freshness)}`
    : '菜單年月不明';
  return (
    <button
      type="button"
      onClick={() => onOpen(food.id)}
      aria-label={`${food.name} ${food.price} 元 ${energyText(view)}，${restaurant.name}，${label}，查看詳情`}
      data-testid="food-card"
      data-price={food.price}
      className={`flex w-full items-baseline justify-between gap-3 border-b border-leader text-left ${large ? '' : 'last:border-b-0'} ${large ? 'min-h-[64px] items-center py-3 text-[22px]' : 'min-h-[56px] items-center py-3 text-[18px]'}`}
    >
      <span className="min-w-0 leading-snug">
        {food.name}
        {pendingReason(restaurant.name,food.name)&&<small className="block">櫃位品項與價格待核對</small>}
        {small(food.name)&&<small className="block">小份主餐</small>}
        {isMultiServing(view) && (
          <span className="tag ml-1.5 align-middle" data-testid="multi-tag">
            多人份
          </span>
        )}
        {energyText(view) && <span className="block text-[15px] font-normal text-carbon">{energyText(view)}</span>}
        <span className={energyText(view) && freshness !== 'old' ? 'sr-only' : 'block text-small font-normal text-carbon'} data-testid="menu-month">
          <span data-testid={freshness === 'old' ? 'old-tag' : undefined}>{label}</span>
        </span>
      </span>
      <span className="amount shrink-0 !font-medium" data-testid="card-price">
        <span>$</span>
        {food.price}
      </span>
    </button>
  );
}
