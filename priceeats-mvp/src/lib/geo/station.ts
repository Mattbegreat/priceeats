import { STATIONS, type LineCode, type Station } from '@/data/stations';
import { haversineM } from '@/lib/geo/haversine';
import type { LatLng } from '@/types';

/** 路線定義：色塊只用在路線標籤與選中卡的左邊線，不套在按鈕 */
export const LINES: Record<LineCode, { name: string; color: string }> = {
  BR: { name: '文湖線', color: '#C48C31' },
  BL: { name: '板南線', color: '#0070BD' },
};

/** 沒有明確站點時的選中卡線色：品牌綠 (v3) */
export const NO_LINE_COLOR = 'rgb(var(--brand))';

/** 離搜尋中心最近的捷運站；超過 maxM 公尺 (預設 400) 回 null */
export function nearestStation(center: LatLng, maxM = 400): Station | null {
  let best: Station | null = null;
  let bestD = Infinity;
  for (const s of STATIONS) {
    const d = haversineM(center, s);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best && bestD <= maxM ? best : null;
}

/** 搜尋中心對應的路線 (轉乘站兩條)；沒有站點回空陣列 */
export function linesAt(center: LatLng): LineCode[] {
  return nearestStation(center)?.lines ?? [];
}

/** 選中卡的左邊線色：第一條路線的顏色，無站點用 ink */
export function accentColor(lines: LineCode[]): string {
  return lines.length > 0 ? LINES[lines[0]].color : NO_LINE_COLOR;
}
