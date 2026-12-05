import { describe, expect, it } from 'vitest';
import { findArea } from '@/data/areas';
import { REF_MAX_LEN } from '@/lib/analytics';
import { DEFAULT_PARAMS, buildQuery, parseQuery } from '@/lib/search/params';

describe('深層連結：ref 與 area', () => {
  it('Threads ref (超過 16 字) 保留在狀態與網址', () => {
    const s = parseQuery('?view=results&budget=90&ref=threads_1201_short_neihu90');
    expect(s.ref).toBe('threads_1201_short_neihu90');
    expect(buildQuery({ ...s, params: { ...s.params, budget: 95 } })).toContain('ref=threads_1201_short_neihu90');
  });

  it('ref 超過上限才丟掉', () => {
    expect(parseQuery(`?ref=${'a'.repeat(REF_MAX_LEN)}`).ref).toBe('a'.repeat(REF_MAX_LEN));
    expect(parseQuery(`?ref=${'a'.repeat(REF_MAX_LEN + 1)}`).ref).toBeUndefined();
  });

  it('area= 用地區中心，標示與入口頁一致', () => {
    const neihu = findArea('neihu')!;
    const s = parseQuery('?view=results&budget=90&dist=500&area=neihu&ref=threads_1205_x');
    expect([s.params.lat, s.params.lng]).toEqual([neihu.lat, neihu.lng]);
    expect(s.params.budget).toBe(90);
    expect(s.ref).toBe('threads_1205_x');
  });

  it('完整 lat、lng 優先於 area', () => {
    const s = parseQuery('?area=neihu&lat=25.04120&lng=121.56530');
    expect([s.params.lat, s.params.lng]).toEqual([25.0412, 121.5653]);
  });

  it('連結被截斷只剩 lat：不再落到山區，改用 area 或預設中心', () => {
    const a = parseQuery('?view=results&budget=90&dist=500&lat=25&fbclid=abc');
    expect([a.params.lat, a.params.lng]).toEqual([DEFAULT_PARAMS.lat, DEFAULT_PARAMS.lng]);
    const b = parseQuery('?area=neihu&budget=90&lat=25');
    const neihu = findArea('neihu')!;
    expect([b.params.lat, b.params.lng]).toEqual([neihu.lat, neihu.lng]);
  });

  it('未知 area 忽略', () => {
    const s = parseQuery('?area=taichung');
    expect([s.params.lat, s.params.lng]).toEqual([DEFAULT_PARAMS.lat, DEFAULT_PARAMS.lng]);
  });
});
