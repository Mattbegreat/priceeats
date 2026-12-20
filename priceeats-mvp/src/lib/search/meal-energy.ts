import { pendingReason, unreliable } from './menu-review';
import type { FoodBase } from './filter';
import { energy } from '../energy';
import { isSideDish } from './side-dish';
import { isMultiServing } from './multi-serving';

const cache = new WeakMap<FoodBase['food'], ReturnType<typeof energy>>();
export function mealEnergy(v: FoodBase) {
  const found = cache.get(v.food);
  if (found) return found;
  const value = energy(v.restaurant.name, v.food.name, v.categoryName, isSideDish(v), isMultiServing(v));
  cache.set(v.food, value);
  return value;
}

// Missing and category-only estimates cannot establish a calorie match.
function usable(v: FoodBase) {
  if (v.restaurant.is_test_data || pendingReason(v.restaurant.name,v.food.name)) return;
  const e = mealEnergy(v);
  if (!unreliable(v.food.name,e) && !e.rough && e.low >= 0 && e.low <= e.mid && e.mid <= e.high && e.high > 0 && Number.isFinite(e.high)) return e;
}
export function energyText(v: FoodBase) {
  const e = usable(v);
  return !e ? '' : e.brand ? e.mid + ' 大卡' : '約 ' + e.low + '–' + e.high + ' 大卡';
}
export function withinEnergy(v: FoodBase, kcal?: number) {
  return !kcal || (usable(v)?.high ?? Infinity) <= kcal;
}
