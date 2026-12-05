'use client';

import type { FoodBase } from '@/lib/search/filter';
import { isMultiServing } from '@/lib/search/multi-serving';

/** 一道餐點列 (整列可點開餐點頁)：左名稱、右價格；large＝桌機右欄大字 */
export function DishRow({ view, onOpen, large = false }: { view: FoodBase; onOpen: (id: string) => void; large?: boolean }) {
  const { food, restaurant, freshness } = view;
  return (
    <button
      type="button"
      onClick={() => onOpen(food.id)}
      aria-label={`${food.name} ${food.price} 元，${restaurant.name}，查看詳情`}
      data-testid="food-card"
      data-price={food.price}
      className={`flex w-full items-baseline justify-between gap-3 border-b border-leader text-left ${large ? '' : 'last:border-b-0'} ${large ? 'min-h-[64px] items-center py-3 text-[22px]' : 'min-h-[56px] items-center py-3 text-[18px]'}`}
    >
      <span className="min-w-0 leading-snug">
        {food.name}
        {isMultiServing(view) && (
          <span className="tag ml-1.5 align-middle" data-testid="multi-tag">
            多人份
          </span>
        )}
        {freshness === 'old' && (
          <span className="ml-1.5 text-small font-normal text-carbon" data-testid="old-tag">
            舊資料
          </span>
        )}
      </span>
      <span className="amount shrink-0 !font-medium" data-testid="card-price">
        <span>$</span>
        {food.price}
      </span>
    </button>
  );
}
