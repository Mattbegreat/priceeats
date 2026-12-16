import { AREA_DIST_M } from '@/data/areas';
import { walkMinutes } from '@/lib/geo/walk';
import { updatedLabel } from '@/lib/pricing/freshness';
import { search, type FoodBase } from '@/lib/search/filter';
import { groupByStore } from '@/lib/search/group';
import { DEFAULT_PARAMS } from '@/lib/search/params';
import { CATEGORY_NAMES } from '@/types';

/** 入口頁清單：最多幾家店、每家最多幾道 */
export const LIST_STORES = 40;
export const LIST_ITEMS_PER_STORE = 2;
/** 「最便宜主餐」取幾道、「最常見分類」取幾個 */
export const CHEAPEST_COUNT = 3;
export const TOP_CATEGORY_COUNT = 3;

/** 同一道只差麵包或大小份時的共同名稱，例「火腿蛋（吐司）」「火腿蛋漢堡」「米苔目（大）」→「火腿蛋」「火腿蛋」「米苔目」。
 *  只用在入口頁「共幾道」的計數；搜尋結果照舊每個組合各一筆 (價錢不同) */
const BREAD_SUFFIX = /(?:脆皮蛋餅|蛋餅|乳酪餅|乳酪|吐司|厚片|漢堡|丹麥堡|潛艇堡|可頌|燒餅|貝果|饅頭|飯糰|捲餅|三明治|帕尼尼)$/;
export function dishKey(name: string): string {
  const base = name
    .replace(/[（(][^）)]*[）)]/g, '')
    .trim()
    .replace(BREAD_SUFFIX, '')
    .replace(/(?:大|中|小)(?:份|碗)?$/, '');
  return base || name.trim();
}

/** 以店為單位，同店同 dishKey 算 1 道 */
export function countDistinctDishes(items: { restaurantId: string; name: string }[]): number {
  return new Set(items.map((v) => `${v.restaurantId}\u0000${dishKey(v.name)}`)).size;
}

export interface AreaListItem {
  name: string;
  price: number;
  /** 更新年月，例 2026/03；超過 18 個月加「（舊資料）」；沒有驗證紀錄為 null */
  updated: string | null;
}

export interface AreaListStore {
  id: string;
  name: string;
  /** 步行分鐘 (直線距離 ÷ 70m，至少 1) */
  walkMinutes: number;
  items: AreaListItem[];
}

export interface AreaEntry {
  stores: number;
  /** 不同餐點數：同店同一道只差麵包或大小份算 1 道 (dishKey)；搜尋結果筆數不變 */
  dishes: number;
  /** 最便宜的 3 道主餐價格區間；沒有餐點為 null */
  cheapest?: { min: number; max: number } | null;
  /** 符合條件的餐點價格中位數 (偶數筆取中間兩筆平均、四捨五入)；沒有餐點為 null。
   *  頁面文字用這個，不用 cheapest：最便宜幾道常是熱狗、加點白飯這類小東西，不代表一餐 */
  median?: number | null;
  /** 最常見的 3 個分類 (依餐點數，同數依固定分類順序) */
  topCategories?: string[];
  /** 前 LIST_STORES 家店、每家最多 2 道 */
  list?: AreaListStore[];
}

/**
 * 入口頁用的資料：套用與前端相同的預設 (500m、排除單點小菜與多人份、排序「最貼近預算」、以店分組)，
 * 直接呼叫 search／groupByStore，不重寫規則。純函式，日期由 index 內的 freshness 決定。
 */
function areaResults(index: FoodBase[], center: { lat: number; lng: number }, budget: number, distM: number) {
  return search(index, {
    ...DEFAULT_PARAMS,
    budget,
    cat: '不限',
    dist: distM,
    sort: 'budget',
    sides: false,
    multi: false,
    minRating: 0,
    lat: center.lat,
    lng: center.lng,
  });
}

/** Compare the full restaurant sets before any display limit. */
export function budgetGain(index: FoodBase[], center: { lat: number; lng: number }) {
  const lo = areaResults(index, center, 100, AREA_DIST_M);
  const hi = areaResults(index, center, 120, AREA_DIST_M);
  const existing = new Set(lo.map(v => v.restaurant.id));
  const groups = groupByStore(hi);
  const added = groups.filter(g => !existing.has(g.restaurantId)).map(g => {
    const first = g.items[g.items.length - 1]!;
    return {
      id: g.restaurantId, name: first.restaurant.name, walk: walkMinutes(first.distanceM),
      dish: first.food.name, price: first.food.price,
      month: first.verification ? updatedLabel(first.verification.verified_at, first.freshness) : null,
    };
  }).sort((a, b) => a.walk - b.walk || a.price - b.price || a.id.localeCompare(b.id));
  const distinct = (rows: typeof hi) => countDistinctDishes(rows.map(v => ({ restaurantId: v.restaurant.id, name: v.food.name })));
  const fromDishes = distinct(lo);
  const toDishes = distinct(hi);
  const moreAtExisting = distinct(hi.filter(v => existing.has(v.restaurant.id))) - fromDishes;
  return { from: existing.size, to: groups.length, fromDishes, toDishes, moreAtExisting, added };
}

export function buildAreaEntry(index: FoodBase[], center: { lat: number; lng: number }, budget: number, distM: number = AREA_DIST_M): AreaEntry {
  const results = areaResults(index, center, budget, distM);
  const groups = groupByStore(results);
  const list: AreaListStore[] = groups.slice(0, LIST_STORES).map((g) => ({
    id: g.restaurantId,
    name: g.head.restaurant.name,
    walkMinutes: walkMinutes(g.head.distanceM),
    items: g.items.slice(0, LIST_ITEMS_PER_STORE).map((v) => ({
      name: v.food.name,
      price: v.food.price,
      updated: v.verification ? updatedLabel(v.verification.verified_at, v.freshness) : null,
    })),
  }));
  const cheapest = results
    .map((v) => v.food.price)
    .sort((a, b) => a - b)
    .slice(0, CHEAPEST_COUNT);
  const sorted = results.map((v) => v.food.price).sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length === 0 ? null : sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
  const counts = new Map<string, number>();
  for (const v of results) counts.set(v.categoryName, (counts.get(v.categoryName) ?? 0) + 1);
  const order = (n: string) => (CATEGORY_NAMES as readonly string[]).indexOf(n);
  const topCategories = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || order(a[0]) - order(b[0]))
    .slice(0, TOP_CATEGORY_COUNT)
    .map(([n]) => n);
  return {
    stores: groups.length,
    dishes: countDistinctDishes(results.map((v) => ({ restaurantId: v.food.restaurant_id, name: v.food.name }))),
    cheapest: cheapest.length ? { min: cheapest[0]!, max: cheapest[cheapest.length - 1]! } : null,
    median,
    topCategories,
    list,
  };
}
