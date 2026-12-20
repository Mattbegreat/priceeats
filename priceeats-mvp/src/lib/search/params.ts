import { z } from 'zod';
import { CATEGORY_FILTERS } from '@/data/categories';
import { DEFAULT_CENTER, IS_REAL_DATA } from '@/data/centers';
import { findArea } from '@/data/areas';
import { REF_MAX_LEN } from '@/lib/analytics';
import type { CategoryFilter, SearchParams, SortKey, ViewKey } from '@/types';

export const DIST_OPTIONS = [500, 1000, 2000, 5000] as const;
export const RATING_OPTIONS = [0, 3.5, 4, 4.5] as const;
export const QUICK_BUDGETS = [50, 100, 150, 200] as const;
export const SLIDER_MIN = 30;
export const SLIDER_MAX = 500;
export const SLIDER_STEP = 10;
export const VIEWS: ViewKey[] = ['home', 'results', 'map', 'upload', 'favorites', 'store', 'diary', 'trip'];
export const SORTS: SortKey[] = ['budget', 'price', 'distance', 'rating'];
export const SORT_LABEL: Record<SortKey, string> = {
  budget: '最貼近預算',
  price: '價格最低',
  distance: '距離最近',
  rating: '評價最高',
};

/** 正式資料沒有評分：不提供「評價最高」排序與「最低評分」篩選 */
export function availableSorts(real: boolean = IS_REAL_DATA): SortKey[] {
  return real ? SORTS.filter((s) => s !== 'rating') : SORTS;
}

export const DEFAULT_PARAMS: SearchParams = {
  budget: 100,
  cat: '不限',
  dist: 500,
  sort: 'budget',
  minRating: 0,
  // 正式資料預設只看主餐；Mock 測試資料維持全部顯示
  sides: !IS_REAL_DATA,
  multi: false,
  lat: DEFAULT_CENTER.lat,
  lng: DEFAULT_CENTER.lng,
};

/** 預算驗證：1–2000 的整數 */
export const budgetSchema = z
  .number({ error: '請輸入數字' })
  .int({ error: '請輸入整數' })
  .min(1, { error: '預算最少 1 元' })
  .max(2000, { error: '預算最多 2000 元' });

/** 文字輸入 → 預算；失敗回傳錯誤訊息 */
export function parseBudgetInput(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  const t = raw.trim();
  if (t === '') return { ok: false, error: '請輸入預算' };
  const n = Number(t);
  const r = budgetSchema.safeParse(n);
  if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? '預算格式錯誤' };
  return { ok: true, value: r.data };
}

const numStr = (min: number, max: number) =>
  z
    .string()
    .transform((s) => Number(s))
    .pipe(z.number().min(min).max(max));

const querySchema = z.object({
  view: z.enum(['home', 'results', 'map', 'upload', 'favorites', 'store', 'diary', 'trip']).catch('home'),
  slot: z.enum(['breakfast','lunch','dinner']).optional().catch(undefined),
  mood: z.enum(['full','soup','light']).optional().catch(undefined),
  kcal: numStr(300, 1600).pipe(z.number().int().multipleOf(50)).optional().catch(undefined),
  budget: numStr(1, 2000).pipe(z.number().int()).catch(DEFAULT_PARAMS.budget),
  cat: z
    .string()
    .refine((s): s is CategoryFilter => (CATEGORY_FILTERS as string[]).includes(s))
    .catch('不限'),
  dist: numStr(100, 50000).catch(DEFAULT_PARAMS.dist),
  sort: z.enum(['budget', 'price', 'distance', 'rating']).catch(DEFAULT_PARAMS.sort),
  minRating: numStr(0, 5).catch(0),
  sides: z.enum(['0', '1']).transform((v) => v === '1').catch(DEFAULT_PARAMS.sides),
  multi: z.enum(['0', '1']).transform((v) => v === '1').catch(DEFAULT_PARAMS.multi),
  lat: numStr(-90, 90).catch(DEFAULT_PARAMS.lat),
  lng: numStr(-180, 180).catch(DEFAULT_PARAMS.lng),
  food: z.string().max(64).optional().catch(undefined),
  store: z.string().max(64).optional().catch(undefined),
  // 與 GA4 ref 上限一致 (analytics.ts REF_MAX_LEN)；過長才丟掉
  ref: z.string().max(REF_MAX_LEN).optional().catch(undefined),
});

export interface UrlState {
  view: ViewKey;
  params: SearchParams;
  food: string | null;
  /** 店家頁 (view=store) 或桌機結果頁選中的店 (restaurant id) */
  store?: string | null;
  /** 來源標記 (例 share)：只讀取、保留在網址，不影響搜尋 */
  ref?: string | null;
}

/** 從 URL query 還原狀態；任何非法值都退回預設。正式模式忽略 minRating 與 sort=rating。 */
export function parseQuery(search: string, real: boolean = IS_REAL_DATA): UrlState {
  const sp = new URLSearchParams(search);
  const raw: Record<string, string | undefined> = {};
  for (const k of ['view', 'slot', 'mood', 'budget', 'kcal', 'cat', 'dist', 'sort', 'minRating', 'sides', 'multi', 'lat', 'lng', 'food', 'store', 'ref']) {
    const v = sp.get(k);
    if (v !== null) raw[k] = v;
  }
  const q = querySchema.parse(raw);
  // 座標：lat、lng 都合法才用；只剩一個 (連結被截斷) 視同沒帶。
  // 沒有完整座標時，用 area= 地區代號 (例 neihu) 的中心；再沒有就用預設中心。
  const hasLat = raw.lat !== undefined && numStr(-90, 90).safeParse(raw.lat).success;
  const hasLng = raw.lng !== undefined && numStr(-180, 180).safeParse(raw.lng).success;
  const area = findArea(sp.get('area') ?? '');
  let center = { lat: DEFAULT_PARAMS.lat, lng: DEFAULT_PARAMS.lng };
  if (hasLat && hasLng) center = { lat: q.lat, lng: q.lng };
  else if (area) center = { lat: area.lat, lng: area.lng };
  return {
    view: q.view,
    params: {
      budget: q.budget,
      ...(q.slot && {slot:q.slot}), ...(q.mood && {mood:q.mood}),
      ...(q.kcal ? { kcal: q.kcal } : {}),
      cat: q.cat as CategoryFilter,
      dist: q.dist,
      sort: real && q.sort === 'rating' ? DEFAULT_PARAMS.sort : q.sort,
      minRating: real ? 0 : q.minRating,
      sides: q.sides,
      multi: q.multi,
      lat: center.lat,
      lng: center.lng,
    },
    food: q.food ?? null,
    ...(q.store && (q.view === 'store' || q.view === 'results') ? { store: q.store } : {}),
    ...(q.ref ? { ref: q.ref } : {}),
  };
}

/** 狀態 → query string (預設值省略，網址保持簡短) */
export function buildQuery(state: UrlState): string {
  const sp = new URLSearchParams();
  const p = state.params;
  const d = DEFAULT_PARAMS;
  if (state.view !== 'home') sp.set('view', state.view);
  if (p.budget !== d.budget) sp.set('budget', String(p.budget));
  if (p.slot) sp.set('slot',p.slot);
  if (p.mood) sp.set('mood',p.mood);
  if (p.kcal) sp.set('kcal', String(p.kcal));
  if (p.cat !== d.cat) sp.set('cat', p.cat);
  if (p.dist !== d.dist) sp.set('dist', String(p.dist));
  if (p.sort !== d.sort) sp.set('sort', p.sort);
  if (p.minRating !== d.minRating) sp.set('minRating', String(p.minRating));
  if (p.sides !== d.sides) sp.set('sides', p.sides ? '1' : '0');
  if (p.multi !== d.multi) sp.set('multi', p.multi ? '1' : '0');
  if (Math.abs(p.lat - d.lat) > 1e-6 || Math.abs(p.lng - d.lng) > 1e-6) {
    sp.set('lat', p.lat.toFixed(5));
    sp.set('lng', p.lng.toFixed(5));
  }
  if (state.food) sp.set('food', state.food);
  if (state.store && (state.view === 'store' || state.view === 'results')) sp.set('store', state.store);
  if (state.ref) sp.set('ref', state.ref);
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export function distLabel(m: number): string {
  return m < 1000 ? `${m}m` : `${m / 1000}km`;
}
