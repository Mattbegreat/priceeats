import { IS_REAL_DATA } from '@/data/centers';
import { haversineM } from '@/lib/geo/haversine';
import { walkMinutes } from '@/lib/geo/walk';
import { isMultiServing } from './multi-serving';
import { small } from './menu-review';
import { isSideDish } from './side-dish';
import { freshnessOf } from '@/lib/pricing/freshness';
import { groupByFood, latestVerification } from '@/lib/pricing/verification';
import type { CategoryName, Dataset, FoodView, SearchParams } from '@/types';

/** 與搜尋中心無關的預先計算結果 (距離之外的欄位) */
import { withinEnergy } from './meal-energy';

export type FoodBase = Omit<FoodView, 'distanceM'>;

/** 把資料集攤平成可搜尋的清單；today 由呼叫端注入 */
export function buildIndex(data: Dataset, today: Date, real: boolean = IS_REAL_DATA): FoodBase[] {
  const catName = new Map(data.categories.map((c) => [c.id, c.name as CategoryName]));
  const rest = new Map(data.restaurants.map((r) => [r.id, r]));
  const tags = new Map<string, CategoryName[]>();
  for (const t of data.foodTags) {
    const n = catName.get(t.category_id);
    if (!n) continue;
    const arr = tags.get(t.food_id);
    if (arr) arr.push(n);
    else tags.set(t.food_id, [n]);
  }
  const vers = groupByFood(data.verifications);
  const out: FoodBase[] = [];
  for (const food of data.foods) {
    const restaurant = rest.get(food.restaurant_id);
    const cn = catName.get(food.category_id);
    if (!restaurant || !cn) continue;
    const verification = latestVerification(vers.get(food.id) ?? []);
    out.push({
      food,
      restaurant,
      categoryName: cn,
      tagNames: tags.get(food.id) ?? [],
      verification,
      freshness: verification ? freshnessOf(verification.verified_at, today, real) : null,
      rating: restaurant.google_rating,
    });
  }
  return out;
}

const cmp = (a: number, b: number) => a - b;

/** FNV-1a 32 位元雜湊：同一字串永遠得到同一個數，用來做「可重現的洗牌」 */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 同分輪替的種子：台北日期 YYYY-MM-DD (同一天固定、隔天換；分享連結同一天看到同順序) */
export function dailySeed(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/**
 * 排序規則：最貼近預算＝價格高到低→距離；價格最低＝價格→距離→評分；距離→價格；評分(高到低)→價格。
 * 沒給 seed：距離用公尺精確比，最後以 id 保持穩定 (SEO 區域頁、測試用這個，結果固定)。
 * 給了 seed (每日輪替)：距離改用畫面顯示的「步行分鐘」比，畫面上看起來同分的店 (同價、同步行分鐘、同評分)
 * 依 hash(seed＋店 id) 輪替；同店餐點仍相鄰，再以 id 穩定。主排序不受影響。
 */
export function compareBy(sort: SearchParams['sort'], seed?: string): (a: FoodView, b: FoodView) => number {
  const r = (v: FoodView) => v.rating ?? -1;
  const d = seed === undefined ? (v: FoodView) => v.distanceM : (v: FoodView) => walkMinutes(v.distanceM);
  const memo = new Map<string, number>();
  const rot = (v: FoodView) => {
    const id = v.restaurant.id;
    let h = memo.get(id);
    if (h === undefined) {
      h = hash32(`${seed}|${id}`);
      memo.set(id, h);
    }
    return h;
  };
  return (a, b) => {
    let c = 0;
    if (sort === 'budget') {
      c = cmp(b.food.price, a.food.price) || cmp(d(a), d(b));
    } else if (sort === 'price') {
      c = cmp(a.food.price, b.food.price) || cmp(d(a), d(b)) || cmp(r(b), r(a));
    } else if (sort === 'distance') {
      c = cmp(d(a), d(b)) || cmp(a.food.price, b.food.price);
    } else {
      c = cmp(r(b), r(a)) || cmp(a.food.price, b.food.price);
    }
    if (c) return c;
    if (seed !== undefined && a.restaurant.id !== b.restaurant.id) {
      c = cmp(rot(a), rot(b)) || a.restaurant.id.localeCompare(b.restaurant.id);
      if (c) return c;
    }
    return a.food.id.localeCompare(b.food.id);
  };
}

/**
 * 搜尋：預算為硬上限 (price <= budget)，半徑含邊界 (<= dist)。
 * seed 給了就啟用「同分每日輪替」(見 compareBy)；App 傳 dailySeed()，區域頁與測試不傳。
 */
export function search(index: FoodBase[], p: SearchParams, seed?: string): FoodView[] {
  const center = { lat: p.lat, lng: p.lng };
  const out: FoodView[] = [];
  for (const b of index) {
    if (!b.food.is_available) continue;
    if (b.food.price > p.budget) continue;
    if (p.cat !== '不限' && b.categoryName !== p.cat && !b.tagNames.includes(p.cat)) continue;
    if (p.sides === false && (isSideDish(b) || (!b.restaurant.is_test_data && small(b.food.name)))) continue;
    if (p.multi === false && isMultiServing(b)) continue;
    if (p.minRating > 0 && (b.rating === null || b.rating < p.minRating)) continue;
    const distanceM = haversineM(center, { lat: b.restaurant.latitude, lng: b.restaurant.longitude });
    if (distanceM > p.dist) continue;
    if (p.kcal && !withinEnergy(b, p.kcal)) continue;
    out.push({ ...b, distanceM });
  }
  return out.sort(compareBy(p.sort, seed));
}

/** 某間店在條件下的最低價 (地圖標記用) */
export function groupByRestaurant(results: FoodView[]): Map<string, FoodView[]> {
  const m = new Map<string, FoodView[]>();
  for (const v of results) {
    const arr = m.get(v.restaurant.id);
    if (arr) arr.push(v);
    else m.set(v.restaurant.id, [v]);
  }
  return m;
}

/** 單一餐點在指定中心下的完整檢視 (詳情面板用) */
export function toView(base: FoodBase, center: { lat: number; lng: number }): FoodView {
  return {
    ...base,
    distanceM: haversineM(center, { lat: base.restaurant.latitude, lng: base.restaurant.longitude }),
  };
}
