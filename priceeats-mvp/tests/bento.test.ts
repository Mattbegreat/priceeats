import { afterEach, describe, expect, it, vi } from 'vitest';
import { candidates, draw, hoursAt, isCompleteMeal, mealTime, remark, topPicks, type Candidate } from '@/lib/search/bento';
import { BENTO_KEY, loadBento, saveBento } from '@/lib/storage/bento-day';
import { drawBentoCard } from '@/lib/storage/bento-card';
import { giftUrl, readGift } from '@/lib/bento-gift';
import { CENTER_PRESETS, VISIBLE_PRESETS } from '@/data/centers';
import { DEFAULT_PARAMS } from '@/lib/search/params';
import type { Log } from '@/lib/storage/meal-book';
import type { FoodView } from '@/types';

type Opt = { id?: string; store?: string; price?: number; cat?: string; dist?: number; old?: boolean };
const mk = (name: string, o: Opt = {}): FoodView => {
  const store = o.store ?? 's1';
  return {
    food: { id: o.id ?? `${store}-${name}`, name, price: o.price ?? 100 },
    restaurant: { id: store, name: '店' + store, address: '址' + store, google_place_id: null, latitude: 25.0525, longitude: 121.6073, is_test_data: false },
    categoryName: o.cat ?? '飯類',
    tagNames: [],
    freshness: o.old ? 'old' : 'recent',
    distanceM: o.dist ?? 350,
  } as unknown as FoodView;
};
const cand = (name: string, o: Opt & { liked?: boolean; eaten?: boolean; rank?: 0 | 1 } = {}): Candidate => ({
  v: mk(name, o), hours: { rank: o.rank ?? 1, label: '' }, liked: !!o.liked, eatenRecently: !!o.eaten,
});
/** 固定種子亂數 */
const seeded = (s = 7) => () => (s = (s * 48271) % 2147483647) / 2147483647;
const fixed = (...xs: number[]) => () => xs.shift() ?? 0;
const ctx = { drawn: [] as string[], recent: [] as string[], firstToday: false };

describe('isCompleteMeal', () => {
  it.each([
    ['滷排骨飯', 100, '飯類'],
    ['起司泡菜鍋（豬肉）', 180, '小吃'],
    ['蘑菇鐵板麵套餐（附奶茶）', 120, '早餐'],
    ['沙茶豬肉飯', 100, '飯類'],
    ['鮭魚茶漬飯', 150, '飯類'],
    ['美式漢堡', 120, '小吃'],
    ['陽春麵＋紅茶套餐', 80, '麵食'],
    ['排骨飯+紅茶', 110, '飯類'],
    ['水餃（10顆）', 70, '小吃'],
    ['紅燒牛腩（燴飯）', 185, '飯類'],
    ['回鍋肉（附白飯）', 150, '肉類'],
    ['烤雞腿', 110, '便當'],
    ['薄片牛肉丼', 150, '飯類'],
    ['煮泡麵肉多多（豬）', 150, '麵食'],
  ])('保留 %s', (name, price, cat) => {
    expect(isCompleteMeal(mk(name, { price, cat }), 720)).toBe(true);
  });
  it.each([
    ['麵', 30, '麵食'],
    ['飯', 60, '飯類'],
    ['鹹豆漿', 35, '早餐'],
    ['冰奶茶', 60, '早餐'],
    ['鮮奶拿鐵（大）', 80, '早餐'],
    ['果醬厚片', 30, '早餐'],
    ['花生厚片', 55, '早餐'],
    ['巧克力蛋糕', 90, '小吃'],
    ['冰淇淋鬆餅', 90, '小吃'],
    ['回鍋肉', 150, '肉類'],
    ['回鍋肉', 150, '飯類'],
    ['炒三鮮', 180, '海鮮'],
    ['咖哩四寶', 150, '飯類'],
    ['綠咖哩雞', 200, '肉類'],
    ['綠咖哩雞', 200, '飯類'],
    ['香絲鍋巴鹹酥雞', 98, '小吃'],
    ['咖哩麵包', 60, '小吃'],
    ['油飯（斤）', 110, '小吃'],
    ['炒米粉（半斤）', 50, '麵食'],
    ['飯糰（1顆）', 50, '飯類'],
  ])('排除 %s', (name, price, cat) => {
    expect(isCompleteMeal(mk(name, { price, cat }), 720)).toBe(false);
  });
  it('早餐單點只在 10:30 以前算一餐', () => {
    const v = mk('藍帶起司豬蛋漢堡', { price: 75, cat: '早餐' });
    expect(isCompleteMeal(v, 720)).toBe(false);
    expect(isCompleteMeal(v, 480)).toBe(true);
    expect(isCompleteMeal(v, 630)).toBe(true);
  });
});

describe('candidates / hoursAt / topPicks / remark', () => {
  const log = (o: Partial<Log>): Log => ({ id: Math.random().toString(), day: '2026-12-23', n: 'x', p: 100, slot: '午餐', ...o });
  it('回饋以最近一筆為準，3 天內同店算吃過', () => {
    const rows = [mk('雞腿飯', { id: 'a' }), mk('排骨飯', { id: 'b', store: 's2' }), mk('魚排飯', { id: 'c', store: 's3' })];
    const pool = candidates(rows, [
      log({ day: '2026-12-10', foodId: 'a', wouldEatAgain: true }),
      log({ day: '2026-12-20', foodId: 'a', wouldEatAgain: false }),
      log({ day: '2026-12-10', foodId: 'b', wouldEatAgain: false }),
      log({ day: '2026-12-22', foodId: 'b', wouldEatAgain: true, storeId: 's2' }),
      log({ day: '2026-12-01', foodId: 'c', storeId: 's3' }),
    ], '2026-12-24', 720);
    expect(pool.map((c) => [c.v.food.id, c.liked, c.eatenRecently])).toEqual([['b', true, true], ['c', false, false]]);
  });
  it('已核對的店：時段內 0、時段外排除', () => {
    const v = mk('雞腿飯');
    v.restaurant = { ...v.restaurant, id: 'c9333d2d-ab76-4f0c-9541-a6e420c434a8', name: '泰美利' };
    expect(hoursAt(v, '2026-12-24', 720)).toEqual({ rank: 0, label: '參考時段 11:30–20:30' });
    expect(hoursAt(v, '2026-12-24', 480).rank).toBe(2);
    expect(hoursAt(v, '2026-12-25', 720).rank).toBe(1);
    expect(candidates([v], [], '2026-12-24', 480)).toEqual([]);
  });
  it('每店一道：liked、營業狀態、步行、價格', () => {
    const picks = topPicks([
      cand('遠', { store: 'a', dist: 700 }),
      cand('近便宜', { store: 'b', price: 80 }),
      cand('近貴', { store: 'b', price: 120 }),
      cand('核對', { store: 'c', dist: 900, rank: 0 }),
      cand('愛', { store: 'd', dist: 900, liked: true }),
    ]);
    expect(picks.map((c) => c.v.food.name)).toEqual(['愛', '核對', '近貴', '遠']);
    expect(topPicks(picks, 2)).toHaveLength(2);
  });
  it('評語', () => {
    expect(remark(cand('a', { liked: true }), 100)).toBe('你說過會再吃，這盒免查。');
    expect(remark(cand('a', { dist: 140 }), 100)).toBe('走 2 分就到。');
    expect(remark(cand('a', { price: 80 }), 100)).toBe('比預算省 20 元。');
    expect(remark(cand('a'), 100)).toBe('一塊錢都沒浪費。');
    expect(remark(cand('a', { price: 90 }), 100)).toBe('在預算內，走 5 分。');
  });
});

describe('draw', () => {
  const pool = [
    cand('雞腿飯', { store: 'a' }), cand('排骨飯', { store: 'a' }),
    cand('牛肉麵', { store: 'b' }), cand('雞腿飯', { store: 'c' }), cand('咖哩飯', { store: 'c' }),
  ];
  const storeOf = (id: string) => pool.find((c) => c.v.food.id === id)!.v.restaurant.id;
  it('空名單回 null；只有一道時回那一道', () => {
    expect(draw([], ctx, seeded())).toBeNull();
    expect(draw([pool[0]], { ...ctx, current: pool[0].v.food.id, drawn: [pool[0].v.food.id] }, seeded())).toBe(pool[0]);
  });
  it('2000 次：不連抽同名、換店、抽完重來', () => {
    const rnd = seeded();
    let drawn: string[] = [], current: string | undefined;
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const c = draw(pool, { ...ctx, drawn, current }, rnd)!;
      const id = c.v.food.id;
      if (current) {
        expect(id).not.toBe(current);
        expect(c.v.food.name).not.toBe(pool.find((x) => x.v.food.id === current)!.v.food.name);
        // 沒抽過的只剩同一家時，寧可同店也不重複
        const name = pool.find((x) => x.v.food.id === current)!.v.food.name;
        const left = pool.filter((x) => !drawn.includes(x.v.food.id) && x.v.food.name !== name);
        if (!left.length || left.some((x) => x.v.restaurant.id !== storeOf(current!))) expect(storeOf(id)).not.toBe(storeOf(current));
      }
      if (drawn.length < 3) expect(drawn.map(storeOf)).not.toContain(storeOf(id));
      seen.add(id);
      current = id;
      drawn = drawn.includes(id) ? drawn : [...drawn, id];
    }
    expect(seen.size).toBe(pool.length);
  });
  it('還有沒抽過的就不重抽', () => {
    const ids = pool.map((c) => c.v.food.id);
    const rnd = seeded();
    for (let i = 0; i < 50; i++) expect(draw(pool, { ...ctx, drawn: ids.slice(0, 4) }, rnd)!.v.food.id).toBe(ids[4]);
  });
  it('「不會再吃」進不了名單，所以抽不到', () => {
    const rows = [mk('雞腿飯', { id: 'no' }), mk('排骨飯', { id: 'ok', store: 's2' })];
    const p = candidates(rows, [{ id: '1', day: '2026-12-23', n: '', p: 1, slot: '', foodId: 'no', wouldEatAgain: false }], '2026-12-24', 720);
    const rnd = seeded();
    for (let i = 0; i < 200; i++) expect(draw(p, ctx, rnd)!.v.food.id).toBe('ok');
  });
  it('每天首抽 60% 只抽「會再吃」，近日吃過的不算', () => {
    const p = [cand('雞腿飯', { store: 'a', dist: 70 }), cand('牛肉麵', { store: 'b', dist: 5000, liked: true })];
    const first = { ...ctx, firstToday: true };
    expect(draw(p, first, fixed(0.59, 0.01))!.liked).toBe(true);
    expect(draw(p, first, fixed(0.6, 0.01))!.liked).toBe(false);
    const eaten = [p[0], { ...p[1], eatenRecently: true }];
    expect(draw(eaten, first, fixed(0, 0))!.liked).toBe(false);
    const rnd = seeded();
    let n = 0;
    for (let i = 0; i < 2000; i++) if (draw(p, first, rnd)!.liked) n++;
    expect(n / 2000).toBeGreaterThan(0.6);
  });
  it('菜單 50 道的店不會比 1 道的店多很多', () => {
    const p = [...Array.from({ length: 50 }, (_, i) => cand(`飯${i}`, { store: 'big' })), cand('麵', { store: 'one' })];
    const rnd = seeded();
    let big = 0;
    for (let i = 0; i < 2000; i++) if (draw(p, ctx, rnd)!.v.restaurant.id === 'big') big++;
    expect(big).toBeGreaterThan(850);
    expect(big).toBeLessThan(1150);
  });
  it('最近抽過的店機率較低', () => {
    const p = [cand('雞腿飯', { store: 'a' }), cand('牛肉麵', { store: 'b' })];
    const rnd = seeded();
    let a = 0;
    for (let i = 0; i < 2000; i++) if (draw(p, { ...ctx, recent: [p[0].v.food.id] }, rnd)!.v.restaurant.id === 'a') a++;
    expect(a / 2000).toBeLessThan(0.3);
  });
});

describe('mealTime', () => {
  const at = (iso: string) => mealTime(Date.parse(iso));
  it('台北時區與跨日', () => {
    expect(at('2026-12-23T22:00:00Z')).toEqual({ day: '2026-12-24', minutes: 360, noon: false });
    expect(at('2026-12-23T21:59:00Z')).toEqual({ day: '2026-12-24', minutes: 720, noon: true });
    expect(at('2026-12-24T12:30:00Z')).toEqual({ day: '2026-12-24', minutes: 1230, noon: false });
    expect(at('2026-12-24T12:31:00Z')).toEqual({ day: '2026-12-24', minutes: 720, noon: true });
    expect(at('2026-12-24T16:00:00Z').day).toBe('2026-12-25');
  });
});

describe('bento-day', () => {
  const store = new Map<string, string>();
  const stub = () => vi.stubGlobal('window', {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
  });
  afterEach(() => { vi.unstubAllGlobals(); store.clear(); });
  const empty = { day: '2026-12-24', drawn: [], recent: [], seenFull: false };

  it('同日原樣讀回', () => {
    stub();
    const b = { day: '2026-12-24', drawn: ['a'], recent: [], seenFull: true, chosen: { id: 'a', name: '飯', day: '2026-12-24', logged: true } };
    saveBento(b);
    expect(loadBento('2026-12-24')).toEqual(b);
  });
  it('換日搬到 recent、chosen 留到隔天', () => {
    stub();
    saveBento({ day: '2026-12-23', drawn: ['a', 'b'], recent: [{ day: '2026-12-20', id: 'old' }], seenFull: true, chosen: { id: 'b', name: '麵', day: '2026-12-23' } });
    const next = loadBento('2026-12-24');
    expect(next.drawn).toEqual([]);
    expect(next.recent).toEqual([{ day: '2026-12-23', id: 'b' }, { day: '2026-12-23', id: 'a' }]);
    expect(next.chosen?.id).toBe('b');
    expect(next.seenFull).toBe(true);
    expect(loadBento('2026-12-25').chosen).toBeUndefined();
    expect(loadBento('2026-12-27').recent).toEqual([]);
  });
  it('recent 最多 30 筆', () => {
    stub();
    saveBento({ day: '2026-12-23', drawn: Array.from({ length: 40 }, (_, i) => String(i)), recent: [], seenFull: false });
    expect(loadBento('2026-12-24').recent).toHaveLength(30);
  });
  it('壞掉或不可用時回空值、不丟錯', () => {
    stub();
    for (const raw of ['{', 'null', '3', '"x"', '{"day":"亂","drawn":[1],"recent":[null],"chosen":{}}']) {
      store.set(BENTO_KEY, raw);
      expect(loadBento('2026-12-24'), raw).toEqual(empty);
    }
    vi.stubGlobal('window', { get localStorage(): Storage { throw new Error('denied'); } });
    expect(loadBento('2026-12-24')).toEqual(empty);
    expect(() => saveBento(empty)).not.toThrow();
  });
});

describe('送朋友一盒', () => {
  const v = mk('雞腿飯', { id: 'f-1', price: 120 });
  const gps = { ...DEFAULT_PARAMS, budget: 150, dist: 500, lat: 25.061234, lng: 121.612345 };
  const q = (preset: boolean, params = gps) => new URL(giftUrl({ origin: 'https://x.test', v, params, preset })).searchParams;

  it('非預設地點不帶使用者座標', () => {
    for (const preset of [false, true]) {
      const url = giftUrl({ origin: 'https://x.test', v, params: gps, preset });
      expect(url).not.toContain('25.06123');
      expect(url).not.toContain('121.61234');
    }
    const s = q(false);
    expect(VISIBLE_PRESETS.some((c) => c.lat.toFixed(5) === s.get('lat') && c.lng.toFixed(5) === s.get('lng'))).toBe(true);
    expect([s.get('budget'), s.get('gift'), s.get('ref')]).toEqual(['150', 'f-1', 'share']);
    expect(Number(s.get('dist'))).toBeGreaterThanOrEqual(500);
  });
  it('預設地點沿用座標與距離', () => {
    const c = CENTER_PRESETS[5];
    const s = q(true, { ...gps, lat: c.lat, lng: c.lng, dist: 1000 });
    expect([s.get('lat'), s.get('lng'), s.get('dist')]).toEqual([c.lat.toFixed(5), c.lng.toFixed(5), '1000']);
  });
  it('readGift', () => {
    expect(readGift('?gift=f-1&ref=share')).toBe('f-1');
    expect(readGift('?budget=100')).toBeNull();
    expect(readGift('?gift=<script>')).toBeNull();
    expect(readGift('?gift=' + 'a'.repeat(65))).toBeNull();
  });
});

describe('分享圖', () => {
  it('超長字串每一行都不超出寬度', () => {
    let size = 0;
    const over: string[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get(t, k: string) {
        if (k === 'measureText') return (s: string) => ({ width: Array.from(s).length * size });
        if (k === 'fillText') return (s: string, _x: number, _y: number, max: number) => {
          if (Array.from(s).length * size > max) over.push(s);
        };
        return k in t ? t[k] : () => {};
      },
      set(t, k: string, val) {
        if (k === 'font') size = Number(/(\d+)px/.exec(val)![1]);
        t[k] = val;
        return true;
      },
    });
    const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
    drawBentoCard(canvas, { name: '超'.repeat(80), price: 2000, shop: 'A'.repeat(90), walk: 999, from: '內湖科技園區', budget: 2000 });
    expect([canvas.width, canvas.height, over]).toEqual([1080, 1350, []]);
  });
});
