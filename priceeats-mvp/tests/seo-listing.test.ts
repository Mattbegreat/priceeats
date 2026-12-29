import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import AreaPage from '@/app/area/[slug]/[budget]/page';
import sitemap from '@/app/sitemap';
import gains from '@/data/budget-gains.json';
import stats from '@/data/area-stats.json';
import { AREAS, AREA_BUDGETS, AREA_DIST_M, findArea } from '@/data/areas';
import { buildSeed, seedToDataset } from '@/data/seed';
import { areaItemListJsonLd, areaSummary, joinZh, lastmodFor, lookupStat, publishedAreaPages, statDateLabel, taipeiToday, type AreaStats } from '@/lib/area-pages';
import { LIST_ITEMS_PER_STORE, LIST_STORES, budgetGain, buildAreaEntry, countDistinctDishes, dishKey } from '@/lib/area-listing';
import { walkMinutes } from '@/lib/geo/walk';
import { buildIndex, search } from '@/lib/search/filter';
import { groupByStore } from '@/lib/search/group';
import { DEFAULT_PARAMS } from '@/lib/search/params';
import { metadata as layoutMeta } from '@/app/layout';
import { SITE_URL } from '@/lib/site';

const TODAY = new Date('2026-11-18T00:00:00Z');
const render = async (slug: string, budget: string) => renderToStaticMarkup((await AreaPage({ params: Promise.resolve({ slug, budget }) })) as ReactElement);
const st = stats as AreaStats;

describe('SEO 清單產生 (buildAreaEntry)', () => {
  const data = seedToDataset(buildSeed(), TODAY);
  const index = buildIndex(data, TODAY, false);
  const center = { lat: 25.0478, lng: 121.517 };
  const frontend = (budget: number) =>
    groupByStore(search(index, { ...DEFAULT_PARAMS, budget, cat: '不限', dist: AREA_DIST_M, sort: 'budget', sides: false, multi: false, minRating: 0, lat: center.lat, lng: center.lng }));

  it('價差以完整店家 ID 比對，既有店多出餐點不算新店', () => {
    const sample = frontend(150)[0]!.head;
    const row = (id: number, price: number) => ({
      ...sample,
      restaurant: { ...sample.restaurant, id: String(id), ...{ latitude: center.lat, longitude: center.lng } },
      food: { ...sample.food, id: id + '-' + price, name: '便當' + price, restaurant_id: String(id), price },
    });
    const rows = Array.from({ length: 48 }, (_, i) => row(i, 100));
    const g = budgetGain([...rows, row(46, 110), row(48, 120), row(48, 105), row(49, 121)], center);
    expect(g.from).toBe(48);
    expect(g.to).toBe(49);
    expect(g.moreAtExisting).toBe(1);
    expect(g.added).toMatchObject([{ id: '48', price: 105 }]);
  });

  it('前 40 家店、順序、每家 2 道，與前端 search＋groupByStore 完全一致', () => {
    const e = buildAreaEntry(index, center, 150);
    const g = frontend(150);
    expect(g.length).toBeGreaterThan(0);
    expect(e.stores).toBe(g.length);
    expect(e.list!.length).toBe(Math.min(LIST_STORES, g.length));
    e.list!.forEach((s, i) => {
      expect(s.id).toBe(g[i]!.restaurantId);
      expect(s.name).toBe(g[i]!.head.restaurant.name);
      expect(s.walkMinutes).toBe(walkMinutes(g[i]!.head.distanceM));
      expect(s.items.length).toBe(Math.min(LIST_ITEMS_PER_STORE, g[i]!.items.length));
      s.items.forEach((it, j) => {
        expect(it.name).toBe(g[i]!.items[j]!.food.name);
        expect(it.price).toBe(g[i]!.items[j]!.food.price);
        expect(it.price).toBeLessThanOrEqual(150);
      });
    });
  });
  it('餐點數、最便宜 3 道價格區間、最常見 3 個分類都由程式算出', () => {
    const e = buildAreaEntry(index, center, 150);
    const all = search(index, { ...DEFAULT_PARAMS, budget: 150, cat: '不限', dist: AREA_DIST_M, sort: 'price', sides: false, multi: false, minRating: 0, lat: center.lat, lng: center.lng });
    expect(e.dishes).toBe(countDistinctDishes(all.map((v) => ({ restaurantId: v.food.restaurant_id, name: v.food.name }))));
    expect(e.dishes).toBeLessThanOrEqual(all.length);
    const prices = all.map((v) => v.food.price).sort((a, b) => a - b);
    expect(e.cheapest).toEqual({ min: prices[0], max: prices[2] });
    const m = prices.length >> 1;
    expect(e.median).toBe(prices.length % 2 ? prices[m] : Math.round((prices[m - 1]! + prices[m]!) / 2));
    expect(e.topCategories!.length).toBeLessThanOrEqual(3);
    const cnt = (n: string) => all.filter((v) => v.categoryName === n).length;
    const c = e.topCategories!.map(cnt);
    expect(c).toEqual([...c].sort((a, b) => b - a));
  });
  it('沒有符合的餐點：空清單、cheapest 為 null', () => {
    const e = buildAreaEntry(index, { lat: 0, lng: 0 }, 50);
    expect(e).toMatchObject({ stores: 0, dishes: 0, cheapest: null, median: null, topCategories: [], list: [] });
  });
});

describe('已提交的 area-stats.json', () => {
  it('已發布的每組都有清單：1–LIST_STORES 家且不超過店數、每家 ≤2 道、價格 ≤ 預算、步行分鐘 ≥1、有店名與餐點名', () => {
    expect(statDateLabel(st.generatedAt)).not.toBeNull();
    for (const { slug, budget: b } of publishedAreaPages(st)) {
      const a = { slug };
      const e = lookupStat(st, a.slug, b)!;
      expect(e.list!.length, `${a.slug}/${b}`).toBeGreaterThanOrEqual(1);
      expect(e.list!.length, `${a.slug}/${b}`).toBeLessThanOrEqual(Math.min(LIST_STORES, e.stores));
      expect(e.cheapest!.min).toBeLessThanOrEqual(e.cheapest!.max);
      expect(e.median!, `${a.slug}/${b}`).toBeGreaterThanOrEqual(e.cheapest!.min);
      expect(e.median!, `${a.slug}/${b}`).toBeLessThanOrEqual(b);
      expect(e.topCategories!.length).toBeGreaterThan(0);
      for (const s of e.list!) {
        expect(s.name.length).toBeGreaterThan(0);
        expect(s.walkMinutes).toBeGreaterThanOrEqual(1);
        expect(s.items.length).toBeGreaterThanOrEqual(1);
        expect(s.items.length).toBeLessThanOrEqual(LIST_ITEMS_PER_STORE);
        for (const it of s.items) {
          expect(it.name.length).toBeGreaterThan(0);
          expect(it.price).toBeLessThanOrEqual(b);
        }
      }
    }
  });
});

describe('入口頁說明文字與清單', () => {
  it('說明文字的數字全部來自 JSON', async () => {
    const e = lookupStat(st, 'nangang', 100)!;
    const text = areaSummary('南港車站', 100, e)!;
    expect(text).toContain(`${e.stores} 家店、共 ${e.dishes} 道`);
    expect(text).toContain(e.topCategories!.slice(-1)[0]!);
    expect(text).toContain(`一半的餐點在 ${e.median} 元以內`);
    expect(text).not.toContain('最便宜的主餐');
    expect(text).toContain('從南港車站走 7 分鐘內');
    const out = await render('nangang', '100');
    expect(out).toContain(text);
  });
  it('改 JSON 數字，文字跟著變 (沒有寫死)', () => {
    const t = areaSummary('X站', 50, { stores: 3, dishes: 12, cheapest: { min: 31, max: 35 }, median: 45, topCategories: ['麵食', '便當', '小吃'] })!;
    expect(t).toBe('從X站走 7 分鐘內，50 元以內吃得到的有 3 家店、共 12 道。這一帶最多的是麵食、便當和小吃，一半的餐點在 45 元以內。');
    const withList = areaSummary('X站', 50, { stores: 1, dishes: 1, list: [{ id: 'a', name: 'A', walkMinutes: 1, items: [] }] })!;
    expect(withList).toBe('從X站走 7 分鐘內，50 元以內吃得到的有 1 家店、共 1 道。每家最多列兩道，按「開始搜尋」看所有符合預算的餐點。');
    expect(areaSummary('X站', 50, null)).toBeNull();
    expect(joinZh([])).toBe('');
    expect(joinZh(['麵食'])).toBe('麵食');
    expect(joinZh(['麵食', '便當'])).toBe('麵食和便當');
  });
  it('原始 HTML 就有清單的店名與對應價格，連結帶 lat、lng、budget；已發布的頁都有清單', async () => {
    for (const { slug, budget: b } of publishedAreaPages(st)) {
      const a = { slug };
      const e = lookupStat(st, a.slug, b)!;
      const out = await render(a.slug, String(b));
      expect((out.match(/data-testid="area-store"/g) ?? []).length).toBe(e.list!.length);
      const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
      for (const s of e.list!) {
        expect(out, `${a.slug}/${b} ${s.name}`).toContain(esc(s.name));
        for (const it of s.items) expect(out).toContain(`>${it.price}</span>`);
      }
      expect(out).toContain(`budget=${b}&amp;lat=`);
    }
    const area = findArea('nangang')!;
    const out = await render('nangang', '100');
    expect(out).toContain(`lat=${area.lat.toFixed(5)}`);
  });
  it('JSON-LD 可解析：ItemList、店名與網址，不含評分或營業時間', async () => {
    const out = await render('nangang', '100');
    const m = out.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(m).not.toBeNull();
    const j = JSON.parse(m![1]!.replace(/\\u003c/g, '<'));
    const e = lookupStat(st, 'nangang', 100)!;
    expect(j['@context']).toBe('https://schema.org');
    expect(j['@type']).toBe('ItemList');
    expect(j.numberOfItems).toBe(e.list!.length);
    expect(j.itemListElement).toHaveLength(e.list!.length);
    j.itemListElement.forEach((x: { '@type': string; position: number; name: string; url: string }, i: number) => {
      expect(x['@type']).toBe('ListItem');
      expect(x.position).toBe(i + 1);
      expect(x.name).toBe(e.list![i]!.name);
      expect(x.url).toBe(`${SITE_URL}/area/nangang/100#store-${i + 1}`);
    });
    expect(JSON.stringify(j)).not.toMatch(/rating|openingHours|aggregateRating|review/i);
    expect(areaItemListJsonLd('t', '/p', { stores: 0, dishes: 0, list: [] })).toBeNull();
    expect(areaItemListJsonLd('t', '/p', null)).toBeNull();
  });
  it('沒有清單時不輸出 JSON-LD (只有 stores／dishes 的舊格式)', () => {
    expect(areaItemListJsonLd('t', '/p', { stores: 3, dishes: 9 })).toBeNull();
  });
});

describe('sitemap lastmod', () => {
  it('每個網址都有 YYYY-MM-DD 的 lastmod；入口頁採模板與統計的較新日期，其餘用建置日期', () => {
    const items = sitemap();
    const build = taipeiToday();
    expect(items.find((item) => item.url === `${SITE_URL}/budget/`)?.lastModified).toBe(build);
    expect(build).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const it of items) {
      expect(String(it.lastModified)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(it.lastModified).toBe(it.url.includes('/area/') ? [st.generatedAt!, '2026-12-16'].sort()[1] : build);
    }
  });
  it('lastmodFor：入口頁沒有統計日期就退回建置日期；格式不對也退回', () => {
    expect(lastmodFor('/area/a/50', '2026-11-18', '2026-12-01')).toBe('2026-11-18');
    expect(lastmodFor('/area/a/50', null, '2026-12-01')).toBe('2026-12-01');
    expect(lastmodFor('/area/a/50', '11/18', '2026-12-01')).toBe('2026-12-01');
    expect(lastmodFor('/', '2026-11-18', '2026-12-01')).toBe('2026-12-01');
    expect(lastmodFor('/about/source', '2026-11-18', '2026-12-01')).toBe('2026-12-01');
  });
});

describe('Search Console 驗證', () => {
  it('layout metadata 帶 google-site-verification', () => {
    expect(layoutMeta.verification).toEqual({ google: 'AlBF-8ICckImbt6pAuA62T4qmFs8SKW14jCUa05HtQk' });
  });
});

describe('入口頁道數：同一道只差麵包或大小份算 1 道 (12/12 汐止查核)', () => {
  it('dishKey 去掉麵包與份量', () => {
    expect(dishKey('火腿蛋（吐司）')).toBe('火腿蛋');
    expect(dishKey('火腿蛋（潛艇堡）')).toBe('火腿蛋');
    expect(dishKey('火腿吐司')).toBe('火腿');
    expect(dishKey('火腿漢堡')).toBe('火腿');
    expect(dishKey('火腿脆皮蛋餅')).toBe('火腿');
    expect(dishKey('米苔目（乾、大）')).toBe('米苔目');
    expect(dishKey('牛肉麵大碗')).toBe('牛肉麵');
    expect(dishKey('牛肉麵')).toBe('牛肉麵');
    expect(dishKey('吐司')).toBe('吐司');
  });
  it('同店合併、不同店分開', () => {
    const rows = [
      { restaurantId: 'a', name: '火腿蛋（吐司）' },
      { restaurantId: 'a', name: '火腿蛋（漢堡）' },
      { restaurantId: 'a', name: '培根蛋（吐司）' },
      { restaurantId: 'b', name: '火腿蛋（吐司）' },
    ];
    expect(countDistinctDishes(rows)).toBe(3);
  });
});


describe('百元比較實驗', () => {
  it('只有兩個試驗頁提供完整新增名單與 120 元入口', async () => {
    for (const [slug, g] of Object.entries(gains.areas)) {
      const page = await render(slug, '100');
      expect(page).toContain('data-testid="budget-gain"');
      expect(new Set(g.added.map(x => x.id)).size).toBe(g.to - g.from);
      expect(page.match(/data-budget-entry="shop"/g)).toHaveLength(g.added.length);
      for (const shop of g.added) {
        expect(shop.price).toBeGreaterThan(100);
        expect(shop.price).toBeLessThanOrEqual(120);
        expect(page).toContain('store=' + shop.id);
      }
      expect(page).toContain('view=results&amp;budget=120');
      expect(await render(slug, '120')).not.toContain('data-testid="budget-gain"');
    }
    for (const slug of ['xinyi', 'songshan']) expect(await render(slug, '100')).not.toContain('data-testid="budget-gain"');
  });
});
