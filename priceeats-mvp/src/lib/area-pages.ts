import {pendingReason,review,small,shopTitle} from './search/menu-review';
import { AREAS, AREA_BUDGETS, AREA_DIST_M, type AreaBudget, type AreaInfo } from '@/data/areas';
import { walkMinutes } from './geo/walk';
import type { AreaEntry } from './area-listing';
import { ABOUT_PAGES, SITE_URL } from './site';

/** 預先產生的店數與餐點數 (scripts/gen-area-stats.mjs 寫入 src/data/area-stats.json) */
export interface AreaStats {
  /** 統計日期 YYYY-MM-DD；沒有資料時為 null */
  generatedAt: string | null;
  distM?: number;
  areas: Record<string, Record<string, AreaEntry | undefined> | undefined>;
}

export function areaPath(slug: string, budget: number): string {
  return `/area/${slug}/${budget}`;
}

/** 區域頁進 App 的來源標記：seo_area_{slug}{budget}，例如 seo_area_nangang100 (最長 24 字，低於 ref 上限 40) */
export function areaRef(slug: string, budget: number): string {
  return `seo_area_${slug}${budget}`;
}

/** 「開始搜尋」連到帶 lat、lng、budget 的結果頁，並帶 ref=seo_area_…；
 *  ref 只在工作階段第一次進站時生效 (sessionStorage 先到先贏)，所以從 Threads 等外部連結進區域頁的人仍算原來源 */
export function searchHref(area: Pick<AreaInfo, 'lat' | 'lng' | 'slug'>, budget: number): string {
  const sp = new URLSearchParams({ view: 'results', budget: String(budget), lat: area.lat.toFixed(5), lng: area.lng.toFixed(5), ref: areaRef(area.slug, budget) });
  return `/?${sp.toString()}`;
}

/** 查不到就回 null (頁面不顯示數字) */
export function lookupStat(stats: AreaStats, slug: string, budget: number): AreaEntry | null {
  const s = stats.areas[slug]?.[String(budget)];
  if(!s || !Number.isFinite(s.stores) || !Number.isFinite(s.dishes))return null;
  if(!s.list)return s;
  // This is a dated aggregate, not a complete dump. Only filter examples, never invent new totals.
  const list=s.list.map(store=>({...store,name:shopTitle(store.name),items:store.items.filter(it=>
    !pendingReason(store.name,it.name)&&!review(store.name,it.name)?.[0]&&!small(it.name))})).filter(store=>store.items.length);
  return {...s,list};
}

/** 2026-11-16 → 2026/11/16；格式不對回 null */
export function statDateLabel(iso: string | null): string | null {
  return iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.replaceAll('-', '/') : null;
}

export function areaTitle(center: string, budget: number): string {
  return `${center} ${budget} 元內吃什麼`;
}

export function areaDescription(center: string, budget: number): string {
  return `${center}走路約 ${Math.round(AREA_DIST_M / 70)} 分鐘內，${budget} 元以內買得起的餐點與店內價。價格來自店家菜單照片，每道標示更新年月。`;
}

/** 這一區有統計 (area-stats.json 有數字) 的預算；沒有統計的預算不發布頁面，避免空頁 */
export function publishedBudgets(stats: AreaStats, slug: string): AreaBudget[] {
  return AREA_BUDGETS.filter((b) => lookupStat(stats, slug, b) !== null);
}

/** 全部要發布的入口頁 (區 × 有統計的預算) */
export function publishedAreaPages(stats: AreaStats): { slug: string; budget: AreaBudget }[] {
  return AREAS.flatMap((a) => publishedBudgets(stats, a.slug).map((budget) => ({ slug: a.slug, budget })));
}

/** 預算頁由 public/budget/index.html 提供，保留尾斜線；估算誤差頁採 Cloudflare Pages 轉址後的無副檔名網址。 */
export function allPaths(stats: AreaStats): string[] {
  return ['/', '/budget/', '/budget/validation', ...ABOUT_PAGES.map((p) => p.path), ...publishedAreaPages(stats).map((p) => areaPath(p.slug, p.budget))];
}

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path}`;
}

/** 台北時間今天 YYYY-MM-DD (sitemap 的建置日期) */
export function taipeiToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** sitemap 的 lastmod (YYYY-MM-DD)：入口頁用統計日期 (沒有就用建置日期)，其餘用建置日期 */
export function lastmodFor(path: string, generatedAt: string | null, buildDate: string): string {
  const isArea = path.startsWith('/area/');
  return isArea && generatedAt && /^\d{4}-\d{2}-\d{2}$/.test(generatedAt) ? generatedAt : buildDate;
}

/** 「A、B和C」：最後一項用「和」連接 */
export function joinZh(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join('、')}和${items[items.length - 1]}`;
}

/** 入口頁最上面的導覽文字：寫給人看的簡短指南，數字全部來自 JSON；缺的欄位整句略過。沒有店數與餐點數時回 null。
 *  統計日期另外顯示在 area-stat。 */
export function areaSummary(centerName: string, budget: number, entry: AreaEntry | null): string | null {
  if (!entry) return null;
  const parts: string[] = [];
  parts.push(`從${centerName}走 ${walkMinutes(AREA_DIST_M)} 分鐘內，${budget} 元以內吃得到的有 ${entry.stores} 家店、共 ${entry.dishes} 道。`);
  const cats = entry.topCategories ?? [];
  const med = typeof entry.median === 'number' && Number.isFinite(entry.median) ? entry.median : null;
  if (cats.length && med !== null) parts.push(`這一帶最多的是${joinZh(cats)}，一半的餐點在 ${med} 元以內。`);
  else if (cats.length) parts.push(`這一帶最多的是${joinZh(cats)}。`);
  else if (med !== null) parts.push(`一半的餐點在 ${med} 元以內。`);
  if (entry.list?.length) {
    const intro = entry.list.length < entry.stores ? `下方先列 ${entry.list.length} 家，` : '';
    parts.push(`${intro}每家最多列兩道，按「開始搜尋」看所有符合預算的餐點。`);
  }
  return parts.join('');
}

/** JSON-LD (schema.org ItemList)：只有店名與頁內網址 (#store-N)，不含評分、營業時間等沒有的資料 */
export function areaItemListJsonLd(title: string, path: string, entry: AreaEntry | null): Record<string, unknown> | null {
  const list = entry?.list;
  if (!list || list.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: title,
    numberOfItems: list.length,
    itemListElement: list.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, url: `${absoluteUrl(path)}#store-${i + 1}` })),
  };
}
