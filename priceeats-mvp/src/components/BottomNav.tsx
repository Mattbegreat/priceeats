'use client';

import { BookOpen, NotebookPen, Bookmark, MapPin, Utensils, type LucideIcon } from 'lucide-react';
import type { ViewKey } from '@/types';
import { FocusWordmark } from './FocusArtwork';

/** 導覽：找餐點／地圖／食物日誌／旅行誌／收藏；選中品牌綠。「找餐點」涵蓋首頁與結果頁。傳菜單入口在店家頁與空狀態。 */
const ITEMS: { testId: string; label: string; Icon: LucideIcon; target: ViewKey; match: ViewKey[] }[] = [
  { testId: 'nav-find', Icon: Utensils, label: '找餐點', target: 'home', match: ['home', 'results', 'store'] },
  { testId: 'nav-map', Icon: MapPin, label: '地圖', target: 'map', match: ['map'] },
  { testId: 'nav-diary', Icon: NotebookPen, label: '食物日誌', target: 'diary', match: ['diary'] },
  { testId: 'nav-trip', Icon: BookOpen, label: '旅行誌', target: 'trip', match: ['trip'] },
  { testId: 'nav-favorites', Icon: Bookmark, label: '收藏', target: 'favorites', match: ['favorites'] },
];

type Props = { view: ViewKey; onGo: (v: ViewKey) => void; favCount: number };

/** 手機：底部固定分頁列 */
export function BottomNav({ view, onGo, favCount }: Props) {
  return (
    <nav aria-label="主要導覽" className="fixed inset-x-0 bottom-0 z-30 border-t border-edge bg-white pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {ITEMS.map(({ testId, label, Icon, target, match }) => {
          const active = match.includes(view);
          return (
            <li key={testId}>
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                data-testid={testId}
                onClick={() => {
                  if (view !== target) onGo(target);
                }}
                className={`flex h-16 w-full flex-col items-center justify-center gap-1.5 text-[13px] font-semibold ${active ? 'text-brand' : 'text-carbon'}`}
              >
                <Icon aria-hidden size={21} strokeWidth={active ? 2.4 : 1.8} />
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

/** 桌機：頂部白色列，左字標、右文字分頁，選中下方品牌綠底線 */
export function TopBar({ view, onGo, favCount }: Props) {
  return (
    <header className="border-b border-edge bg-white">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-8">
        <FocusWordmark />
        <nav aria-label="主要導覽">
          <ul className="flex h-16 items-stretch gap-2">
            {ITEMS.map(({ testId, label, target, match }) => {
              const active = match.includes(view);
              return (
                <li key={testId} className="flex">
                  <button
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    data-testid={testId}
                    onClick={() => {
                      if (view !== target) onGo(target);
                    }}
                    className={`relative min-w-[64px] px-4 text-[17px] font-semibold ${active ? 'text-brand after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-full after:bg-brand' : 'text-ink'}`}
                  >
                    {label}
                    {target === 'favorites' && favCount > 0 && <span className="sr-only">，{favCount} 道</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}

