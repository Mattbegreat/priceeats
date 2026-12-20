import { BudgetGain } from '@/components/BudgetGain';
import type { Metadata } from 'next';
import { InfoCard, StaticPage } from '@/components/StaticPage';
import stats from '@/data/area-stats.json';
import { AREAS, AREA_DIST_M, findArea, parseAreaBudget } from '@/data/areas';
import { areaDescription, areaItemListJsonLd, areaPath, areaSummary, areaTitle, lookupStat, publishedAreaPages, publishedBudgets, searchHref, statDateLabel, type AreaStats } from '@/lib/area-pages';
import { withinWords } from '@/lib/geo/format';
import { pageMetadata } from '@/lib/page-meta';
import { LeaderRow } from '@/components/Receipt';

type Params = { slug: string; budget: string };

/** 靜態匯出：只產生 area-stats.json 有統計的「區 × 預算」，其他路徑 404 */
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return publishedAreaPages(stats as AreaStats).map((p) => ({ slug: p.slug, budget: String(p.budget) }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, budget } = await params;
  const area = findArea(slug);
  const b = parseAreaBudget(budget);
  if (!area || !b) return {};
  return pageMetadata(areaTitle(area.name, b), areaDescription(area.name, b), areaPath(slug, b));
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { slug, budget } = await params;
  const area = findArea(slug);
  const b = parseAreaBudget(budget);
  if (!area || !b) return null;
  const st = stats as AreaStats;
  const stat = lookupStat(st, slug, b);
  const date = statDateLabel(st.generatedAt);
  const summary = areaSummary(area.name, b, stat);
  const jsonLd = areaItemListJsonLd(areaTitle(area.name, b), areaPath(slug, b), stat);
  const href = searchHref(area, b);
  return (
    <StaticPage title={areaTitle(area.name, b)}>
      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      )}
      {/* 最上面：寫給人看的導覽文字＋開始搜尋；資料來源說明在頁面最下面 */}
      <section aria-label="這一區怎麼吃" data-testid="area-top" className="receipt">
        <div className="space-y-2 text-pretty text-[15px] leading-relaxed">
          {summary ? (
            <p data-testid="area-summary">{summary}</p>
          ) : (
            <p>
              從{area.name}{withinWords(AREA_DIST_M)}，找 {b} 元以內吃得到的餐點。
            </p>
          )}
          {stat && date && (
            <p data-testid="area-stat" className="text-small text-carbon">
              店數與道數為歷史統計，範例已排除待核項目。價格整理到 {date}
            </p>
          )}
        </div>
        <a href={href} data-area-entry="start" data-testid="start-search" className="btn-ink mt-3 h-14 w-full text-[18px]">
          開始搜尋
        </a>
      </section>
      {b === 100 && <BudgetGain area={area} stats={st} />}
      {stat?.list && stat.list.length > 0 && (
        <section aria-label="預算內的店" data-testid="area-list" className="flex flex-col gap-5">
          <h2 className="text-[17px] font-bold">
            {b} 元內的店 <span className="amount text-small text-carbon">{stat.list.length < stat.stores ? `預覽 ${stat.list.length} 家，共 ${stat.stores} 家` : `共 ${stat.stores} 家`}</span>
          </h2>
          {stat.list.map((store, i) => (
            <div key={store.id} id={`store-${i + 1}`} className="receipt !pb-3 !pt-3.5" data-testid="area-store">
              <div className="receipt-head">
                <h3 className="min-w-0 flex-1 truncate text-store" title={store.name}>
                  {store.name}
                </h3>
                <span className="amount shrink-0 text-small text-carbon">走路約{store.walkMinutes}分</span>
              </div>
              <ul className="mt-1 flex flex-col">
                {store.items.map((it, j) => (
                  <li key={j}>
                    <a
                      href={href}
                      data-area-entry="dish" data-testid="area-dish"
                      aria-label={`${it.name} ${it.price} 元，${store.name}，到搜尋結果`}
                      className="flex min-h-[44px] w-full items-center !no-underline text-ink"
                    >
                      <LeaderRow
                        left={
                          <>
                            {it.name}
                            {it.updated && <span className="ml-1.5 text-small font-normal text-carbon">{it.updated}</span>}
                          </>
                        }
                        right={it.price}
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
      <InfoCard heading="其他預算">
        <ul className="flex flex-wrap gap-2">
          {publishedBudgets(st, slug).filter((x) => x !== b).map((x) => (
            <li key={x}>
              <a href={areaPath(slug, x)} className="btn-line px-4 text-[15px]">
                <span className="amount">${x}</span>
              </a>
            </li>
          ))}
        </ul>
      </InfoCard>
      <InfoCard heading="其他區域">
        <ul className="flex flex-wrap gap-2">
          {AREAS.filter((a) => a.slug !== slug && lookupStat(st, a.slug, b) !== null).map((a) => (
            <li key={a.slug}>
              <a href={areaPath(a.slug, b)} className="btn-line px-4 text-[15px]">
                {a.center}
              </a>
            </li>
          ))}
        </ul>
      </InfoCard>
      <InfoCard heading="價格怎麼來的">
        <p>價格是用 AI 讀店家的菜單照片整理出來的，每道菜旁邊的年月就是那張菜單的時間。店家可能已經調價，實際以店內價格為準。</p>
        <p>同店的同款餐點，若只差份量或麵包，統計時合併為一道。搜尋結果會分開列出各種價格。</p>
        <p>這裡算的是一個人點一份主餐的價錢，小菜和多人份套餐不算在內。</p>
        <p>
          看到價格不對，可以到
          <a href="/about/report" className="link-carbon">
            回報新價格
          </a>
          告訴我們。
        </p>
      </InfoCard>
    </StaticPage>
  );
}
