import { describe, expect, it } from 'vitest';
import { buildSeed, seedToDataset } from '@/data/seed';
import { walkMinutes } from '@/lib/geo/walk';
import { buildIndex, compareBy, dailySeed, search } from '@/lib/search/filter';
import { groupByStore } from '@/lib/search/group';
import { DEFAULT_PARAMS } from '@/lib/search/params';
import type { FoodView, SearchParams } from '@/types';

const TODAY = new Date('2026-10-30T00:00:00.000Z');
const index = buildIndex(seedToDataset(buildSeed(), TODAY), TODAY);
const base: SearchParams = { ...DEFAULT_PARAMS, dist: 5000, budget: 300 };

/** 假資料：n 家店，同價、同步行分鐘 (全部同分) */
function tied(n: number, price = 120, distanceM = 400): FoodView[] {
  return Array.from({ length: n }, (_, i) => {
    const id = `r${String(i).padStart(2, '0')}`;
    return {
      food: { id: `f-${id}`, name: `餐點${i}`, price },
      restaurant: { id, name: `店${i}` },
      rating: 4.2,
      distanceM: distanceM + i, // 公尺不同、步行分鐘相同
    } as unknown as FoodView;
  });
}
const ids = (vs: FoodView[]) => vs.map((v) => v.restaurant.id).join(',');

describe('同分店家每日輪替', () => {
  it('台北日期當種子：UTC 16:00 已是台北隔天', () => {
    expect(dailySeed(new Date('2026-12-05T15:59:00Z'))).toBe('2026-12-05');
    expect(dailySeed(new Date('2026-12-05T16:00:00Z'))).toBe('2026-12-06');
  });

  it('同一天順序固定 (同種子重算、輸入順序打亂都一樣)', () => {
    const list = tied(12);
    const a = list.slice().sort(compareBy('budget', '2026-12-05'));
    const b = list.slice().reverse().sort(compareBy('budget', '2026-12-05'));
    expect(ids(a)).toBe(ids(b));
  });

  it('隔天順序會換', () => {
    const list = tied(12);
    const days = ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08'].map((s) => ids(list.slice().sort(compareBy('budget', s))));
    expect(new Set(days).size).toBeGreaterThan(1);
  });

  it('不給種子＝原本規則 (公尺精確、id 穩定)，結果不變', () => {
    const list = tied(12);
    expect(ids(list.slice().reverse().sort(compareBy('budget')))).toBe(ids(list));
  });

  it('主排序不動：價格不同時永遠價格優先', () => {
    const list = [...tied(6, 150), ...tied(6, 100).map((v) => ({ ...v, restaurant: { ...v.restaurant, id: `x${v.restaurant.id}` } }))];
    for (const s of ['2026-12-05', '2026-12-06', '2026-12-07']) {
      const prices = list.slice().sort(compareBy('budget', s)).map((v) => v.food.price);
      expect(prices).toEqual([...prices].sort((x, y) => y - x));
    }
  });

  it('種子資料：四種排序下，畫面看得到的欄位仍單調；結果集合與不輪替相同', () => {
    for (const sort of ['budget', 'price', 'distance', 'rating'] as const) {
      const p = { ...base, sort };
      const plain = search(index, p);
      for (const s of ['2026-12-05', '2026-12-06']) {
        const rot = search(index, p, s);
        expect(rot.map((v) => v.food.id).sort()).toEqual(plain.map((v) => v.food.id).sort());
        for (let i = 1; i < rot.length; i++) {
          const a = rot[i - 1]!;
          const b = rot[i]!;
          if (sort === 'budget') expect(a.food.price).toBeGreaterThanOrEqual(b.food.price);
          if (sort === 'price') expect(a.food.price).toBeLessThanOrEqual(b.food.price);
          if (sort === 'distance') expect(walkMinutes(a.distanceM)).toBeLessThanOrEqual(walkMinutes(b.distanceM));
          if (sort === 'rating') expect(a.rating ?? -1).toBeGreaterThanOrEqual(b.rating ?? -1);
        }
      }
    }
  });

  it('店分組後：同一天兩次搜尋的店家順序一致', () => {
    const p = { ...base, sort: 'budget' as const };
    expect(groupByStore(search(index, p, '2026-12-05')).map((g) => g.restaurantId)).toEqual(
      groupByStore(search(index, p, '2026-12-05')).map((g) => g.restaurantId),
    );
  });
});
