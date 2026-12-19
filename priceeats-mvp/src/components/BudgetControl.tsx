'use client';

import { useEffect, useState } from 'react';
import { QUICK_BUDGETS, parseBudgetInput } from '@/lib/search/params';

/** 預算：$50／$100／$150／$200 快捷鍵＋自訂 (輸入 1–2000)；選中＝黑底 */
const FOCUS_QUICK = [80, 100, 150] as const;

export function BudgetControl({ value, onChange, compact = false, row = false, focus = false, storeCount, children }: { children?: React.ReactNode;  value: number; onChange: (v: number) => void; compact?: boolean; /** 橫向捲動列：不換行，自訂輸入框接在同一列 */ row?: boolean; focus?: boolean; storeCount?: number | null }) {
  const isQuick = (QUICK_BUDGETS as readonly number[]).includes(value);
  const [customOpen, setCustomOpen] = useState(false);
  const [text, setText] = useState(String(value));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!error) setText(String(value));
  }, [value, error]);

  const showCustom = customOpen || (!focus && !isQuick);
  const pick = (budget: number) => {
    setError(null);
    setCustomOpen(false);
    onChange(budget);
  };

  return (
    <div className={row ? 'contents' : undefined}>
      {focus && (
        <div className="focus-budget-grid" role="group" aria-label="常用預算">
          {FOCUS_QUICK.map((budget) => (
            <button type="button" key={budget} className="focus-budget-choice" aria-pressed={value === budget} onClick={() => pick(budget)}>
              {budget}<span> 元</span>
            </button>
          ))}
        </div>
      )}
      {focus && (
        <div className="flex items-center gap-3 mt-1">
          <input type="range" min={1} max={Math.max(300, value)} step={1} value={value}
            aria-label="快速調整預算" aria-valuetext={value + ' 元'}
            className="focus-budget-range min-w-0 flex-1"
            onChange={(e) => {
              const next = Number(e.target.value);
              setError(null);
              setText(String(next));
              onChange(next);
            }} />
          <span aria-hidden="true" className="text-right font-bold tabular-nums whitespace-nowrap"
            style={{ color: 'var(--focus-accent)', minWidth: '4.5em' }}>{value} 元</span>
        </div>
      )}
      <div className={focus ? 'focus-budget-more' : row ? 'contents' : 'flex flex-wrap gap-2'} role="group" aria-label="預算上限">
        {focus && (
          <span className="sr-only" role="status" data-testid="budget-count">
            {error ? '請確認預算' : storeCount == null ? '' : storeCount === 0 ? '目前沒有符合的店家' : <>附近有 <strong>{storeCount}</strong> 家店符合條件</>}
          </span>
        )}
        {children}
        {(focus ? (showCustom ? [50, 120, 200] : []) : QUICK_BUDGETS).map((b) => (
          <button
            key={b}
            type="button"
            aria-pressed={value === b && !customOpen}
            onClick={() => pick(b)}
            className={`opt opt-mono${compact ? ' opt-compact' : ''}`}
          >
            ${b}
          </button>
        ))}
        <button type="button" aria-expanded={focus ? showCustom : undefined} aria-pressed={focus ? undefined : showCustom} onClick={() => { setError(null); setCustomOpen((o) => !o); }} className={focus ? 'focus-quiet' : `opt opt-mono${compact ? ' opt-compact' : ''}`}>
          自訂金額
        </button>
      </div>
      {showCustom && (
        <div className={row ? 'shrink-0' : 'mt-3'}>
          <label className="flex items-center gap-2 text-aux font-semibold">
            輸入預算 (1–2000 元)
            <input
              type="text"
              inputMode="numeric"
              aria-label="自訂預算金額"
              aria-invalid={error ? true : undefined}
              value={text}
              onChange={(e) => {
                const t = e.target.value;
                setText(t);
                const r = parseBudgetInput(t);
                if (r.ok) {
                  setError(null);
                  onChange(r.value);
                } else {
                  setError(r.error);
                }
              }}
              className={`field amount ${row ? '!w-24' : '!w-28'} text-[18px]`}
            />
          </label>
          {error && (
            <p role="alert" className="mt-1 text-aux font-bold text-stamp">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
