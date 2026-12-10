import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AreaDirectory } from '@/components/AreaDirectory';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import stats from '@/data/area-stats.json';
import published from '@/data/area-published.json';
import { AREAS, findArea } from '@/data/areas';
import { areaPath, publishedAreaPages, publishedBudgets, type AreaStats } from '@/lib/area-pages';
import { SCROLL_MILESTONES, newScrollMilestones, scrollRatio } from '@/lib/analytics';

describe('結果頁捲動深度', () => {
  it('scrollRatio：(已捲 + 視窗高) ÷ 總高；不用捲的頁面為 1', () => {
    expect(scrollRatio(0, 800, 3200)).toBeCloseTo(0.25);
    expect(scrollRatio(1600, 800, 3200)).toBeCloseTo(0.75);
    expect(scrollRatio(5000, 800, 3200)).toBe(1);
    expect(scrollRatio(0, 800, 600)).toBe(1);
    expect(scrollRatio(0, 800, 0)).toBe(1);
  });
  it('newScrollMilestones：只回傳新達到、還沒送過的里程碑', () => {
    expect(SCROLL_MILESTONES).toEqual([25, 50, 75, 100]);
    expect(newScrollMilestones(0.1, new Set())).toEqual([]);
    expect(newScrollMilestones(0.25, new Set())).toEqual([25]);
    expect(newScrollMilestones(0.8, new Set([25]))).toEqual([50, 75]);
    expect(newScrollMilestones(1, new Set([25, 50, 75]))).toEqual([100]);
    expect(newScrollMilestones(1, new Set([25, 50, 75, 100]))).toEqual([]);
    expect(newScrollMilestones(Number.NaN, new Set())).toEqual([]);
  });
});

describe('首頁各區入口 (AreaDirectory)', () => {
  const out = renderToStaticMarkup(createElement(AreaDirectory));
  it('每個已發布的入口頁都有一個連結，8 區名稱都在', () => {
    const pub = publishedAreaPages(stats as AreaStats);
    expect((out.match(/data-testid="area-directory-link"/g) ?? []).length).toBe(pub.length);
    for (const p of pub) expect(out).toContain(`href="${areaPath(p.slug, p.budget)}"`);
    for (const a of AREAS) expect(out).toContain(findArea(a.slug)!.name);
  });
  it('area-published.json 與 area-stats.json 一致 (改統計後要重跑 gen:area-stats)', () => {
    for (const a of AREAS) expect((published as Record<string, number[]>)[a.slug]).toEqual(publishedBudgets(stats as AreaStats, a.slug));
  });
  it('首頁元件不直接 import area-stats.json (避免整包統計進首頁 JS)', () => {
    expect(readFileSync(resolve(__dirname, '../src/components/AreaDirectory.tsx'), 'utf8')).not.toContain("from '@/data/area-stats.json'");
  });
  it('不需要 JS：純連結，沒有按鈕或表單', () => {
    expect(out).not.toMatch(/<button|<form/);
  });
});
