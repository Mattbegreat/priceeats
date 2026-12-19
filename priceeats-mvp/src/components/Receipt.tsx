import { FocusWordmark } from './FocusArtwork';
import type { ReactNode } from 'react';

/** 「預算內」小標籤 (灰底圓角，不是印章) */
export function Stamp({ children = '預算內' }: { children?: ReactNode }) {
  return <span className="tag">{children}</span>;
}

/** 餐點列：左名稱、右金額 (粗體數字，靠右對齊)。不放餐點示意圖。 */
export function LeaderRow({ left, right, size = 'list', priceTestId }: { left: ReactNode; right: ReactNode; size?: 'list' | 'big'; priceTestId?: string }) {
  return (
    <span className="flex w-full items-baseline justify-between gap-3">
      <span className={`min-w-0 font-medium leading-snug ${size === 'big' ? 'text-dish' : 'text-[16px]'}`}>{left}</span>
      <span className={`amount shrink-0 ${size === 'big' ? 'text-amount' : 'text-[17px]'}`} data-testid={priceTestId}>
        <span>$</span>
        {right}
      </span>
    </span>
  );
}

/** 頁面標題：第一行 PriceEats，第二行標題 */
export function PageTitle({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="space-y-2 pb-4">
      <div className="flex items-center justify-between text-small font-semibold text-carbon">
        <span className="lg:hidden"><FocusWordmark /></span>
        {aside}
      </div>
      <h1 className="text-title">{title}</h1>
    </div>
  );
}
