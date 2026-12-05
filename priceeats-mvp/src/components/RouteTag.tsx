import type { LineCode } from '@/data/stations';
import { LINES } from '@/lib/geo/station';

/** 路線標籤：左側色塊＋路線名稱 (文字維持 ink 色，色塊只做辨識) */
export function RouteTag({ line }: { line: LineCode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-small font-medium leading-none text-carbon" data-testid="route-tag" data-line={line}>
      <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: LINES[line].color }} />
      {LINES[line].name}
    </span>
  );
}

/** 搜尋中心對應的路線標籤 (轉乘站並列)；沒有則不顯示 */
export function RouteTags({ lines }: { lines: LineCode[] }) {
  if (lines.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {lines.map((l) => (
        <RouteTag key={l} line={l} />
      ))}
    </span>
  );
}
