'use client';

import { Camera, Heart, Map as MapIcon, Search, type LucideIcon } from 'lucide-react';
import type { ViewKey } from '@/types';

/** 四項文字導覽：找餐點／地圖／傳菜單／收藏；目前頁黑色、其餘灰色。「找餐點」涵蓋首頁與結果頁。 */
const ITEMS: { testId: string; label: string; Icon: LucideIcon; target: ViewKey; match: ViewKey[] }[] = [
  { testId: 'nav-find', Icon: Search, label: '找餐點', target: 'results', match: ['home', 'results', 'store'] },
  { testId: 'nav-map', Icon: MapIcon, label: '地圖', target: 'map', match: ['map'] },
  { testId: 'nav-upload', Icon: Camera, label: '傳菜單', target: 'upload', match: ['upload'] },
  { testId: 'nav-favorites', Icon: Heart, label: '收藏', target: 'favorites', match: ['favorites'] },
];

export function BottomNav({ view, onGo, favCount }: { view: ViewKey; onGo: (v: ViewKey) => void; favCount: number }) {
  return (
    <nav aria-label="主要導覽" className="fixed inset-x-0 bottom-0 z-30 border-t border-leader bg-white">
      <ul className="mx-auto grid max-w-xl grid-cols-4">
        {ITEMS.map(({ testId, label, Icon, target, match }) => {
          const active = match.includes(view);
          return (
            <li key={testId}>
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                data-testid={testId}
                onClick={() => {
                  if (!active) onGo(target);
                }}
                className={`flex h-16 w-full flex-col items-center justify-center gap-0.5 text-[12px] font-semibold ${active ? 'text-ink' : 'text-carbon'}`}
              >
                <Icon aria-hidden size={22} strokeWidth={active ? 2.5 : 2} />
                {label}
                {target === 'favorites' && favCount > 0 && <span className="sr-only">，{favCount} 道</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
