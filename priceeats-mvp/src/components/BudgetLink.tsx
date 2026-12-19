'use client';

import { Flame } from 'lucide-react';
import type { SearchParams } from '@/types';

export function EnergyLimit({ params, onParams }: {
  params: SearchParams;
  onParams: (p: Partial<SearchParams>) => void;
}) {
  const choices = [400, 500, 600, 700, 800, 900, 1000, 1200];
  if (params.kcal && !choices.includes(params.kcal)) choices.push(params.kcal);
  return (
    <label className="mr-auto inline-flex min-h-[44px] items-center gap-1 text-[15px] font-semibold text-store">
      <Flame aria-hidden size={17} /> 熱量上限
      <select aria-label="熱量上限" value={params.kcal ?? 0} data-testid="energy-limit"
        className="min-h-[44px] rounded-xl border border-edge bg-white px-2 text-[16px] font-bold"
        onChange={e => onParams({ kcal: Number(e.target.value) || undefined })}>
        <option value={0}>不限</option>
        {choices.sort((a,b) => a-b).map(v => <option key={v} value={v}>{v} 大卡</option>)}
      </select>
    </label>
  );
}
