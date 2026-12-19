'use client';

import { ChevronRight, Flame } from 'lucide-react';
import { AREAS } from '@/data/areas';
import { track } from '@/lib/analytics';

type Props = { where: string; budget: number; source: 'home' | 'results' };

export function BudgetLink({ where, budget, source }: Props) {
  const area = AREAS.find(a => a.center === where)?.slug;
  if (source === 'results' && !area) return null;
  const query = new URLSearchParams({ budget: String(budget), kcal: '600' });
  if (area) query.set('area', area);
  return (
    <a href={`/budget/?${query}`} data-testid="meal-budget"
      onClick={() => track('budget_tool_open', { source })}
      className="mt-2 flex min-h-[46px] items-center gap-2 rounded-xl border border-[#c8e2d7] bg-[#f0f9f4] px-3 py-2 text-[#075b47] hover:bg-[#e2f3ea]">
      <Flame size={19} aria-hidden className="shrink-0" />
      <span className="flex flex-1 flex-wrap items-center justify-between gap-x-2">
        <strong className="text-base">熱量預算制</strong>
        <span className="text-sm">{source === 'home' ? '八區找餐與記錄' : '用熱量篩選・試算半飯'}</span>
      </span>
      <ChevronRight size={17} aria-hidden className="shrink-0" />
    </a>
  );
}
