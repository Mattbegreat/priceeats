import { haversineM } from '@/lib/geo/haversine';
import type { FoodBase } from './filter';
import { groupByStore } from './group';
import type { FoodView, Restaurant, SearchParams } from '@/types';

export interface StoreMenu {
  restaurant: Restaurant;
  distanceM: number;
  /** 符合目前條件的餐點，依最貼近預算排序 (沿用 groupByStore)；該店不在結果中則為空 */
  within: FoodView[];
  /** 同店其餘上架餐點 (不在 within)，價格低到高 */
  others: FoodBase[];
}

/** 店家頁內容；index 裡沒有這家店回 null (呼叫端退回結果頁) */
export function storeMenu(index: FoodBase[], results: FoodView[], params: Pick<SearchParams, 'lat' | 'lng'>, restaurantId: string): StoreMenu | null {
  const mine = index.filter((b) => b.food.restaurant_id === restaurantId);
  if (mine.length === 0) return null;
  const restaurant = mine[0].restaurant;
  const within = groupByStore(results.filter((v) => v.restaurant.id === restaurantId))[0]?.items ?? [];
  const taken = new Set(within.map((v) => v.food.id));
  const others = mine
    .filter((b) => b.food.is_available && !taken.has(b.food.id))
    .sort((a, b) => a.food.price - b.food.price || a.food.name.localeCompare(b.food.name, 'zh-Hant') || a.food.id.localeCompare(b.food.id));
  const distanceM = haversineM({ lat: params.lat, lng: params.lng }, { lat: restaurant.latitude, lng: restaurant.longitude });
  return { restaurant, distanceM, within, others };
}
