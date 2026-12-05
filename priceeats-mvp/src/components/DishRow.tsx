'use client';

import type { FoodBase } from '@/lib/search/filter';
import { isMultiServing } from '@/lib/search/multi-serving';
import { LeaderRow } from './Receipt';

/** 一道餐點列 (整列可點開餐點頁)：左名稱、右價格 */
export function DishRow({ view, onOpen }: { view: FoodBase; onOpen: (id: string) => void }) {
  const { food, restaurant, freshness } = view;
  return (
    <button
      type="button"
      onClick={() => onOpen(food.id)}
      aria-label={`${food.name} ${food.price} 元，${restaurant.name}，查看詳情`}
      data-testid="food-card"
      data-price={food.price}
      className="flex min-h-[52px] w-full items-center border-b border-leader py-1 text-left last:border-b-0"
    >
      <LeaderRow
        priceTestId="card-price"
        left={
          <>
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
          </>
        }
        right={food.price}
      />
    </button>
  );
}
