'use client';

import { useSyncExternalStore } from 'react';

/** 桌機斷點：與 Tailwind lg: (1024px) 一致 */
export const DESKTOP_QUERY = '(min-width: 1024px)';

function subscribe(cb: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

/** 目前是否為桌機版面；伺服器端與第一次繪製前視為手機 */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}
