import type { FoodView } from '@/types';
import type { Log } from '../storage/meal-book';
import { walkMinutes } from '../geo/walk';
import { checked, mainDish, offsetDay, schedule, storeKey } from './meal-picks';
import { plainName } from './side-dish';

/** 開便當盒：午餐推薦的純函式 (時間與亂數都由呼叫端傳入) */

export type Hours = { rank: 0 | 1 | 2; label: string };
export interface Candidate { v: FoodView; hours: Hours; liked: boolean; eatenRecently: boolean }

const clock = (n: number) => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');

/** 抵達時的營業狀態：0 已核對時段內、1 待確認、2 已核對但抵達時不在時段 */
export function hoursAt(v: FoodView, day: string, minutes: number): Hours {
  const h = schedule(v.restaurant), arrival = minutes + walkMinutes(v.distanceM);
  if (!h || day < checked || day >= offsetDay(checked, 45) || ['2026-12-25', '2027-01-01'].includes(day) || arrival >= 1440)
    return { rank: 1, label: '營業時間待確認' };
  const d = new Date(day + 'T00:00:00Z').getUTCDay();
  const windows = (d === 0 ? h.sun : d === 6 ? h.sat : undefined) ?? h.regular;
  const span = windows.find(([a, b]) => a <= arrival && arrival + 20 <= b);
  if (h.closed?.includes(day) || !span) return { rank: 2, label: '抵達後可用餐時間待確認' };
  return { rank: 0, label: '參考時段 ' + clock(span[0]) + '–' + clock(span[1]) };
}

/** 台北時間；06:00–20:30 用現在，其餘以中午 12:00 試算 */
export function mealTime(now: number): { day: string; minutes: number; noon: boolean } {
  const t = new Date(now + 8 * 3600000);
  const day = t.toISOString().slice(0, 10);
  const minutes = t.getUTCHours() * 60 + t.getUTCMinutes();
  const noon = minutes < 360 || minutes > 1230;
  return { day, minutes: noon ? 720 : minutes, noon };
}

const MIN_PRICE = 45;
const BREAKFAST_END = 630; // 10:30
const BY_WEIGHT = /[（(]\s*(?:半?台?斤|兩|100\s*[gG克])\s*[）)]|[/／每]\s*(?:台)?(?:斤|兩|100\s*[gG克])|^(?:一|半)斤|(?:一|半)斤$|秤重|稱重/;

/** 主食字：有這些字代表吃得飽 (回鍋肉、鍋巴、麵包、漢堡排不算)；括號備註「（湯麵）」「（附白飯）」也算 */
const STAPLE = /飯|麵(?!包|茶|筋|腸)|面(?!包)|便當(?!菜)|弁當|餐盒|套餐|定食|丼|粥|堡(?!菜|排)|三明治|吐司|蛋餅|潤餅|捲餅|披薩|比薩|(?<!回)鍋(?!巴|料)|餃|餛飩|抄手|扁食|烏龍(?!茶|奶|綠|青)|米粉|冬粉|細粉|檬粉|湯粉|粉絲|粄條|板條|粿仔?條|河粉|米線|米苔目|年糕|疙瘩|小籠|湯包|壽司|通心粉|刀削|刈包|割包|肉圓|碗粿|米糕|雙主|[肉豬牛雞腿].*法國麵包|法國麵包.*[肉豬牛雞腿]|[Pp]asta|[Rr]ice/;
const NO_STAPLE = /無飯|不含飯|不附飯|去飯/;
/** 早餐時段過後，早餐分類只留吃得飽的 */
const LUNCH_FROM_BREAKFAST = /飯|麵(?!包|茶|筋|腸)|粥|套餐|總匯|定食|便當|丼/;

/** 去掉括號後以飲料字結尾 */
const DRINK = /(?:豆漿|米漿|奶茶|紅茶|綠茶|青茶|清茶|麥茶|奶綠|冬瓜茶|烏龍茶|花茶|果茶|檸檬茶|蜜茶|梅子?茶|普洱茶?|鮮茶|冰茶|熱茶|拿鐵|鮮奶|牛奶|咖啡|美式|卡布奇諾|摩卡|果汁|[橙蘋芒]果?汁|柳丁汁|檸檬汁|甘蔗汁|酸梅湯|奶昔|冰沙|可可|啤酒|可樂|雪碧|汽水|沙士|氣泡水|礦泉水|優酪乳|養樂多|多多綠)(?:\s*[（(]?[大中小冰熱溫]杯?[）)]?)?$/;
/** 「飯＋紅茶」這類附飲料的組合仍是一餐 */
const WITH_DRINK = /(?:飯|麵|餐|堡|餅|吐司|三明治|便當|丼|粥|餃).*(?:[+＋&＆加附配送]|套餐)/;
/** 點心；名稱另有主食字 (薄片牛肉飯、附布丁套餐) 就不算 */
const DESSERT = /蛋糕|布丁|冰淇淋|果醬|抹醬|奶酥|厚片|薄片|雪花冰|剉冰|刨冰|豆花|甜甜圈|蛋塔|蛋撻|泡芙|奶酪|聖代/;
const DESSERT_KEEP = /飯|麵(?!包)|便當|定食|丼|套餐|(?<!回)鍋|餐|粥|米線|米粉|河粉|疙瘩/;
const SWEET_WAFFLE = /鬆餅/;
const SAVORY = /堡|套餐|餐|蛋|肉|雞|豬|牛|培根|火腿|鮪|燻|起司|香腸|熱狗|蝦|魚/;
/** 單點合菜：沒有主食字就不算一餐 */
const SHARED_DISH = /回鍋|炒三鮮|[三四五]寶$|(?:紅|綠|黃)咖[哩喱](?:椰汁)?(?:嫩)?(?:雞|牛|豬|蝦|海鮮)(?:肉|腿)?$|三杯|宮保|糖醋|(?:椒鹽|鹽酥|清蒸|紅燒|蔥爆|清炒|乾煸|塔香|鐵板)[^飯麵]{0,5}$/;
/** 配料、小點：沒有主食字就不算正餐 */
const SNACK = /^(?:加|追加|升級|加購)|白飯$|薯條|雞塊|雞米花|洋蔥圈|熱狗|蘿蔔糕|油條|饅頭|[肉菜]包$|水煎包|^.{0,4}春捲$|(?:香|越光|糙|紫)米$|花枝丸|貢丸$|(?:滷味|小菜)$|(?:單點|單片|單顆|一份料)/;
/** 一顆、一片、一兩貫：單件 */
const ONE_PIECE = /[（(]\s*(?:[1一]\s*[顆個片]|[12一二兩]?\s*貫)\s*[）)]/;
const SOUP_END = /(?:湯|羹)$/;
/** 需要主食字才算正餐的分類 */
const NEED_STAPLE = new Set(['小吃', '海鮮', '肉類']);

/** 可以單獨當一餐的主食 (預算內「開便當盒」只抽這些) */
export function isCompleteMeal(v: FoodView, minutes: number): boolean {
  const { name, price } = v.food;
  if (!mainDish(v) || price < MIN_PRICE || BY_WEIGHT.test(name) || ONE_PIECE.test(name)) return false;
  const full = name.normalize('NFKC');
  const n = plainName(full);
  if (Array.from(n).length < 2) return false;
  if (DRINK.test(n) && !WITH_DRINK.test(n)) return false;
  if (DESSERT.test(n) && !DESSERT_KEEP.test(full)) return false;
  if (SWEET_WAFFLE.test(n) && !SAVORY.test(full)) return false;
  // 便當分類本身就是一個便當 (「烤雞腿」即雞腿便當)
  const staple = v.categoryName === '便當' || (!NO_STAPLE.test(full) && STAPLE.test(full));
  if (!staple && (NEED_STAPLE.has(v.categoryName) || NO_STAPLE.test(full) || SHARED_DISH.test(n) || SNACK.test(n) || SOUP_END.test(n))) return false;
  if (v.categoryName === '早餐' && minutes > BREAKFAST_END && !LUNCH_FROM_BREAKFAST.test(full)) return false;
  return true;
}

/** 抽籤名單：完整主餐、抵達時沒有確定打烊、沒標「不會再吃」 */
export function candidates(rows: FoodView[], logs: Log[], day: string, minutes: number): Candidate[] {
  const feedback = new Map<string, boolean>();
  for (const x of [...logs].sort((a, b) => b.day.localeCompare(a.day))) {
    if (x.foodId && typeof x.wouldEatAgain === 'boolean' && !feedback.has(x.foodId)) feedback.set(x.foodId, x.wouldEatAgain);
  }
  const from = offsetDay(day, -3);
  const recent = logs.filter((x) => x.day >= from && x.day <= day);
  const out: Candidate[] = [];
  for (const v of rows) {
    const pref = feedback.get(v.food.id);
    if (pref === false || !isCompleteMeal(v, minutes)) continue;
    const hours = hoursAt(v, day, minutes);
    if (hours.rank === 2) continue;
    const r = v.restaurant;
    const eatenRecently = recent.some((x) => x.storeId === r.id || (x.shop === r.name && x.address === r.address));
    out.push({ v, hours, liked: pref === true, eatenRecently });
  }
  return out;
}

const dishName = (s: string) => s.normalize('NFKC').replace(/\s/g, '');

function weighted<T>(items: T[], weight: (x: T) => number, rnd: () => number): T {
  const w = items.map(weight);
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) {
    r -= w[i];
    if (r < 0) return items[i];
  }
  return items[items.length - 1];
}

/** 抽一道：不連抽、優先換店、先抽店再抽菜 */
export function draw(
  pool: Candidate[],
  ctx: { drawn: string[]; recent: string[]; current?: string; firstToday: boolean },
  rnd: () => number,
): Candidate | null {
  if (!pool.length) return null;
  const drawn = new Set(ctx.drawn), recent = new Set(ctx.recent);
  const current = pool.find((c) => c.v.food.id === ctx.current);
  const curName = current && dishName(current.v.food.name);
  const curStore = current && storeKey(current.v.restaurant);
  const other = pool.filter((c) => c.v.food.id !== ctx.current && dishName(c.v.food.name) !== curName);
  let set = other.filter((c) => !drawn.has(c.v.food.id));
  // 全部抽完才重來；仍避開目前這道
  if (!set.length) set = other.length ? other : pool.filter((c) => c.v.food.id !== ctx.current);
  if (!set.length) set = pool;

  const seenStores = new Set(pool.filter((c) => drawn.has(c.v.food.id)).map((c) => storeKey(c.v.restaurant)));
  if (curStore) seenStores.add(curStore);
  const fresh = set.filter((c) => !seenStores.has(storeKey(c.v.restaurant)));
  const notCurrent = set.filter((c) => storeKey(c.v.restaurant) !== curStore);
  set = fresh.length ? fresh : notCurrent.length ? notCurrent : set;

  if (ctx.firstToday) {
    const liked = set.filter((c) => c.liked && !c.eatenRecently);
    if (liked.length && rnd() < 0.6) set = liked;
  }

  const stores = new Map<string, Candidate[]>();
  for (const c of set) {
    const k = storeKey(c.v.restaurant);
    const list = stores.get(k);
    if (list) list.push(c);
    else stores.set(k, [c]);
  }
  // 「最近抽過、有會再吃」看整家店，不只剩下的餐點
  const recentStores = new Set(pool.filter((c) => recent.has(c.v.food.id)).map((c) => storeKey(c.v.restaurant)));
  const likedStores = new Set(pool.filter((c) => c.liked).map((c) => storeKey(c.v.restaurant)));
  const [, dishes] = weighted([...stores], ([k, list]) =>
    (1 / (1 + Math.min(...list.map((c) => walkMinutes(c.v.distanceM))) / 5)) *
    (list.some((c) => c.hours.rank === 0) ? 2 : 1) *
    (likedStores.has(k) ? 3 : 1) *
    (recentStores.has(k) ? 0.3 : 1) *
    (list.some((c) => c.eatenRecently) ? 0.4 : 1), rnd);
  return weighted(dishes, (c) =>
    (c.liked ? 4 : 1) *
    (c.v.freshness === 'old' ? 0.5 : 1) *
    (c.v.categoryName === current?.v.categoryName ? 0.5 : 1), rnd);
}

/** 直接看推薦：每店 1 道 */
export function topPicks(pool: Candidate[], n = 5): Candidate[] {
  const seen = new Set<string>();
  return [...pool]
    .sort((a, b) =>
      Number(b.liked) - Number(a.liked) || a.hours.rank - b.hours.rank ||
      walkMinutes(a.v.distanceM) - walkMinutes(b.v.distanceM) || b.v.food.price - a.v.food.price)
    .filter((c) => {
      const k = storeKey(c.v.restaurant);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, n);
}

/** 稽查員評語：只講算得出來的事 */
export function remark(c: Candidate, budget: number): string {
  const walk = walkMinutes(c.v.distanceM), left = budget - c.v.food.price;
  if (c.liked) return '你說過會再吃，這盒免查。';
  if (walk <= 3) return `走 ${walk} 分就到。`;
  if (left >= 20) return `比預算省 ${left} 元。`;
  if (left === 0) return '一塊錢都沒浪費。';
  return `在預算內，走 ${walk} 分。`;
}
