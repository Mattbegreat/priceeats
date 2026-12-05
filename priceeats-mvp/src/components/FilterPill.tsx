'use client';

import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/** 下拉膠囊 (v3)：顯示目前值＋小箭頭，點開出小型 popover；點外面或按 Esc 關閉。desktop＝白底灰框方角版。 */
export function FilterPill({
  label,
  ariaLabel,
  testId,
  desktop = false,
  children,
}: {
  label: string;
  ariaLabel: string;
  testId: string;
  desktop?: boolean;
  /** 傳入 close，讓選項點選後可關閉 */
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        data-testid={testId}
        aria-label={ariaLabel}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className={`pill-select ${desktop ? 'pill-select-desk' : ''}`}
      >
        {label}
        <ChevronDown aria-hidden size={desktop ? 18 : 16} strokeWidth={2.6} />
      </button>
      {open && (
        <div id={id} className="absolute left-0 top-[calc(100%+6px)] z-40 w-max max-w-[min(340px,calc(100vw-40px))] rounded-xl border border-edge bg-white p-3 shadow-lg">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
