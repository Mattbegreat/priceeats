import { offsetDay } from '../search/meal-picks';

/** 開便當盒的本機紀錄；壞掉或不可用時回傳空值、不丟錯 */
export const BENTO_KEY = 'pe-bento-v1';
const RECENT_DAYS = 3;
const RECENT_MAX = 30;

export type BentoDay = {
  day: string;
  drawn: string[];
  recent: { day: string; id: string }[];
  seenFull: boolean;
  chosen?: { id: string; name: string; day: string; logged?: boolean };
};

const isDay = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));

export function loadBento(day: string): BentoDay {
  const empty: BentoDay = { day, drawn: [], recent: [], seenFull: false };
  try {
    const b = JSON.parse(window.localStorage.getItem(BENTO_KEY) ?? 'null');
    if (!b || typeof b !== 'object') return empty;
    const drawn: string[] = Array.isArray(b.drawn) ? b.drawn.filter((x: unknown) => typeof x === 'string') : [];
    let recent: BentoDay['recent'] = Array.isArray(b.recent)
      ? b.recent.filter((x: BentoDay['recent'][number]) => x && isDay(x.day) && typeof x.id === 'string')
      : [];
    const sameDay = b.day === day;
    // 換日：昨天抽過的移到 recent (新的在前)
    if (!sameDay && isDay(b.day)) recent = [...drawn.map((id) => ({ day: b.day as string, id })).reverse(), ...recent];
    const from = offsetDay(day, -RECENT_DAYS);
    const out: BentoDay = {
      day,
      drawn: sameDay ? drawn : [],
      recent: recent.filter((x) => x.day >= from).slice(0, RECENT_MAX),
      seenFull: b.seenFull === true,
    };
    const c = b.chosen;
    if (c && typeof c.id === 'string' && typeof c.name === 'string' && isDay(c.day) && c.day >= offsetDay(day, -1))
      out.chosen = { id: c.id, name: c.name, day: c.day, ...(c.logged === true && { logged: true }) };
    return out;
  } catch {
    return empty;
  }
}

export function saveBento(b: BentoDay): void {
  try {
    window.localStorage.setItem(BENTO_KEY, JSON.stringify(b));
  } catch {
    // 無痕模式或容量已滿：不影響開盒
  }
}
