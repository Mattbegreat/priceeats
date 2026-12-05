import { describe, expect, it } from 'vitest';
import { STATIONS } from '@/data/stations';
import { seedToDataset, buildSeed } from '@/data/seed';
import { googleMapsDirectionsUrl } from '@/lib/geo/maps-url';
import { LINES, accentColor, linesAt, nearestStation } from '@/lib/geo/station';
import { buildIndex, search } from '@/lib/search/filter';
import { DEFAULT_PARAMS, buildQuery, parseQuery } from '@/lib/search/params';
import { storeMenu } from '@/lib/search/store-menu';
import { groupByStore } from '@/lib/search/group';

const TODAY = new Date('2026-11-16T00:00:00.000Z');
const index = buildIndex(seedToDataset(buildSeed(), TODAY), TODAY, false);

describe('車站資料', () => {
  it('45 站、47 個站碼：BR01–BR24、BL01–BL23；兩個轉乘站同時有兩條線', () => {
    expect(STATIONS).toHaveLength(45);
    const codes = STATIONS.flatMap((s) => s.codes).sort();
    expect(codes).toHaveLength(47);
    for (let i = 1; i <= 24; i++) expect(codes).toContain(`BR${String(i).padStart(2, '0')}`);
    for (let i = 1; i <= 23; i++) expect(codes).toContain(`BL${String(i).padStart(2, '0')}`);
    const transfer = STATIONS.filter((s) => s.lines.length === 2).map((s) => s.name).sort();
    expect(transfer).toEqual(['南港展覽館站', '忠孝復興站']);
    expect(STATIONS.find((s) => s.name === '忠孝復興站')?.codes).toEqual(['BL15', 'BR10']);
    expect(STATIONS.find((s) => s.name === '南港展覽館站')?.codes).toEqual(['BL23', 'BR24']);
  });
  it('路線定義與顏色', () => {
    expect(LINES.BR).toEqual({ name: '文湖線', color: '#C48C31' });
    expect(LINES.BL).toEqual({ name: '板南線', color: '#0070BD' });
  });
});

describe('nearestStation', () => {
  it('港墘座標 (25.0800, 121.5750) → 港墘站、文湖線', () => {
    const s = nearestStation({ lat: 25.08, lng: 121.575 });
    expect(s?.name).toBe('港墘站');
    expect(s?.lines).toEqual(['BR']);
    expect(linesAt({ lat: 25.08, lng: 121.575 }).map((l) => LINES[l].name)).toEqual(['文湖線']);
  });
  it('忠孝復興站 → 兩條線 (板南線、文湖線)', () => {
    const s = nearestStation({ lat: 25.0416, lng: 121.5437 });
    expect(s?.name).toBe('忠孝復興站');
    expect(s?.lines.slice().sort()).toEqual(['BL', 'BR']);
  });
  it('汐止車站 → null；超過 400m 也是 null；maxM 可調', () => {
    expect(nearestStation({ lat: 25.063, lng: 121.661 })).toBeNull();
    expect(linesAt({ lat: 25.063, lng: 121.661 })).toEqual([]);
    expect(nearestStation({ lat: 25.08, lng: 121.58 })).toBeNull();
    expect(nearestStation({ lat: 25.08, lng: 121.58 }, 1000)?.name).toBe('港墘站');
  });
  it('沒有站點時邊線色用品牌綠 (v3)，有站點用路線色', () => {
    expect(accentColor([])).toBe('rgb(var(--brand))');
    expect(accentColor(['BR'])).toBe('#C48C31');
  });
});

describe('導航連結', () => {
  it('dir API 連結帶目的地座標', () => {
    expect(googleMapsDirectionsUrl(25.0478, 121.517)).toBe('https://www.google.com/maps/dir/?api=1&destination=25.0478,121.517');
  });
});

describe('store= 網址參數', () => {
  it('view=store&store=id 可解析；建回網址保留', () => {
    const s = parseQuery('?view=store&store=abc&budget=90&dist=500');
    expect(s.view).toBe('store');
    expect(s.store).toBe('abc');
    expect(buildQuery(s)).toBe('?view=store&budget=90&store=abc');
  });
  it('桌機結果頁的 store= 保留；其他頁不帶 store', () => {
    const r = parseQuery('?view=results&store=abc');
    expect(r.store).toBe('abc');
    expect(buildQuery(r)).toContain('store=abc');
    expect(parseQuery('?view=map&store=abc').store).toBeUndefined();
    expect(buildQuery({ view: 'map', params: DEFAULT_PARAMS, food: null, store: 'abc' })).toBe('?view=map');
  });
  it('既有深層連結：還原預算、距離、座標與 ref (預設值省略，其餘原樣)', () => {
    const st = parseQuery('?view=results&budget=90&dist=1000&lat=25.08000&lng=121.57500&ref=threads_1205_x');
    expect(st.params).toMatchObject({ budget: 90, dist: 1000, lat: 25.08, lng: 121.575 });
    expect(st.ref).toBe('threads_1205_x');
    expect(buildQuery(st)).toBe('?view=results&budget=90&dist=1000&lat=25.08000&lng=121.57500&ref=threads_1205_x');
  });
});

describe('storeMenu (店家頁內容)', () => {
  const params = { ...DEFAULT_PARAMS, budget: 100, dist: 5000 };
  const results = search(index, params);
  const groups = groupByStore(results);
  it('預算內＝groupByStore 的 items；其他餐點不重複、價格低到高', () => {
    const g = groups.find((x) => x.items.length >= 1);
    expect(g).toBeTruthy();
    const m = storeMenu(index, results, params, g!.restaurantId);
    expect(m).not.toBeNull();
    expect(m!.within.map((v) => v.food.id)).toEqual(g!.items.map((v) => v.food.id));
    const withinIds = new Set(m!.within.map((v) => v.food.id));
    for (const o of m!.others) {
      expect(withinIds.has(o.food.id)).toBe(false);
      expect(o.food.restaurant_id).toBe(g!.restaurantId);
    }
    const prices = m!.others.map((o) => o.food.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });
  it('未知的店回 null', () => {
    expect(storeMenu(index, results, params, 'no-such-store')).toBeNull();
  });
  it('店不在結果中：within 為空，其餘餐點全列', () => {
    const inResults = new Set(groups.map((g) => g.restaurantId));
    const other = index.find((b) => !inResults.has(b.food.restaurant_id));
    if (!other) return;
    const m = storeMenu(index, results, params, other.food.restaurant_id);
    expect(m?.within).toEqual([]);
    expect(m!.others.length).toBeGreaterThan(0);
  });
});
