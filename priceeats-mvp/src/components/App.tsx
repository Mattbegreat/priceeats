'use client';

import { useMeals } from './MealFlow';
import { eligible, matchesMood, storeKey } from '@/lib/search/meal-picks';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CENTER_PRESETS, DEFAULT_CENTER } from '@/data/centers';
import { analyticsOn, areaName, newScrollMilestones, scrollRatio, track, trackFoundMeal, trackPageView, trackReport, trackSearch, viewPagePath } from '@/lib/analytics';
import { AreaDirectory } from './AreaDirectory';
import { LOCATE_MESSAGE, locate } from '@/lib/geo/location';
import { linesAt } from '@/lib/geo/station';
import { buildIndex, search, toView, type FoodBase } from '@/lib/search/filter';
import { DEFAULT_PARAMS, buildQuery, parseQuery, type UrlState } from '@/lib/search/params';
import { storeMenu } from '@/lib/search/store-menu';
import { KEYS, readJson, writeJson } from '@/lib/storage/safe';
import { useIsDesktop } from '@/lib/use-desktop';
import { createRepository } from '@/repositories';
import type { Dataset, SearchParams, ViewKey } from '@/types';
import { BottomNav, TopBar } from './BottomNav';
import { FavoritesView } from './FavoritesView';
import { FoodDetailSheet } from './FoodDetailSheet';
import { DiaryView } from './DiaryView';
import {trackWeeklyReturn} from '@/lib/weekly-metrics';
import { WeeklyGuide } from './WeeklyGuide';
import { currentPlan,endOf } from '@/lib/search/weekly';
import { BentoPicker } from './BentoPicker';
import { HomeView } from './HomeView';
import type { LocSource } from './LocationPanel';
import { ResultsView } from './ResultsView';
import { SiteFooter } from './SiteFooter';
import { StateMessage } from './StateMessage';
import { StorePanel } from './StorePanel';
import { UploadView } from './UploadView';

const MapView = dynamic(() => import('./MapView').then((m) => m.MapView), {
  ssr: false,
  loading: () => <StateMessage kind="loading" text="地圖載入中…" />,
});

export function App() {
  const repo = useMemo(() => createRepository(), []);
  const meals = useMeals();
  const [comparing,setComparing] = useState(false);
  const activeSearch = useRef(false);
  const [today] = useState(() => new Date());
  const [recent,setRecent]=useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<ViewKey>('home');
  const [params, setParams] = useState<SearchParams>(DEFAULT_PARAMS);
  const [foodId, setFoodId] = useState<string | null>(null);
  const [storeId, setStoreId] = useState<string | null>(null);
  const desktop = useIsDesktop();
  const [data, setData] = useState<Dataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [favs, setFavs] = useState<string[]>([]);
  const [locSource, setLocSource] = useState<LocSource>('default');
  const [locNote, setLocNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [uploadTarget, setUploadTarget] = useState<string | null>(null);
  const [revealed, setRevealed] = useState({ query: '', count: 3 });
  const cur = useRef<UrlState>({ view: 'home', params: DEFAULT_PARAMS, food: null, store: null });
  const openedByPush = useRef(false);
  const storeByPush = useRef(false);
  /** 進店家頁前的結果頁捲動位置，返回時還原 */
  const resultsScroll = useRef<number | null>(null);
  const loadSeq = useRef(0);
  const [refreshing, setRefreshing] = useState(false);

  /** 更新狀態並同步到網址 (push 會多一筆歷史、replace 不會) */

  const commit = useCallback((next: Partial<UrlState>, mode: 'push' | 'replace' = 'replace') => {
    const merged: UrlState = { ...cur.current, ...next };
    const previousFood=cur.current.food;
    setComparing(!!merged.food && !!previousFood);
    cur.current = merged;
    setView(merged.view);
    setParams(merged.params);
    setFoodId(merged.food);
    setStoreId(merged.store ?? null);
    try {
      let query = buildQuery(merged);
      if(merged.view==='home'&&merged.params.budget===DEFAULT_PARAMS.budget)query+=(query?'&':'?')+'budget='+merged.params.budget;
      const url = window.location.pathname + query;
      if (mode === 'push') window.history.pushState(merged.food?{peDetail:true,peCompare:!!next.food&&!!previousFood}:null, '', url);
      else window.history.replaceState(null, '', url);
    } catch {
      /* 網址不可寫入時仍可使用 */
    }
  }, []);

  /** keepOld：重新載入時保留舊資料 (例如送出回報後更新價格歷史，不要讓詳情面板消失) */
  const fetchData = useCallback((keepOld = false) => {
    const { lat, lng, dist } = cur.current.params;
    const seq = ++loadSeq.current;
    setLoadError(null);
    if (!keepOld) setData(null);
    setRefreshing(true);
    repo
      .load(new Date(), { center: { lat, lng }, radiusM: dist })
      .then((d) => seq === loadSeq.current && setData(d))
      .catch((e: unknown) => seq === loadSeq.current && setLoadError(e instanceof Error ? e.message : '資料載入失敗'))
      .finally(() => seq === loadSeq.current && setRefreshing(false));
  }, [repo]);

  useEffect(() => {
    const s = parseQuery(window.location.search);
    if(s.view==='home'&&!new URLSearchParams(window.location.search).has('budget'))s.params={...s.params,budget:120};
    cur.current = s;
    setView(s.view);
    setParams(s.params);
    setFoodId(s.food);
    setStoreId(s.store ?? null);
    setFavs(readJson<string[]>(KEYS.favorites, []));
    setReady(true);
    const onPop = () => {
      const p = parseQuery(window.location.search);
      if(p.view==='home'&&!new URLSearchParams(window.location.search).has('budget'))p.params={...p.params,budget:120};
      setComparing(!!window.history.state?.peCompare);
      openedByPush.current = !!window.history.state?.peDetail;
      cur.current = p;
      setView(p.view);
      setParams(p.params);
      setFoodId(p.food);
      setStoreId(p.store ?? null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  /** 搜尋中心或距離改變時載入對應範圍：Mock 一次載完不重載；Supabase 由 repo 快取判斷是否真的要下載 (縮小距離不會) */
  useEffect(() => {
    if (!ready) return;
    if (repo.kind === 'mock' && loadSeq.current > 0) return;
    fetchData(true);
  }, [ready, repo, params.lat, params.lng, params.dist, fetchData]);

  const index = useMemo(() => (data ? buildIndex(data, today) : null), [data, today]);
  /** 同分店家每日輪替，跨日及回到前景時更新。 */
  const seed = meals.day;
  useEffect(()=>{trackWeeklyReturn(seed)},[seed]);
  const skips = meals.book.skips;
  const results = useMemo(() => (index ? search(index, params, seed).filter(v=>
    matchesMood(v,params.mood) && (skips?.[storeKey(v.restaurant)]?.until??'') <= seed) : []), [index, params, seed, skips]);
  const pool = useMemo(()=>eligible(results,params,seed,skips??{}),[results,params,seed,skips]);

  const setSearchParams = useCallback((p: Partial<SearchParams>) => {
    activeSearch.current=['map','results'].includes(cur.current.view);
    commit({ params: { ...cur.current.params, ...p } });
  }, [commit]);
  const go = useCallback((v: ViewKey) => commit({ view: v, food: null, store: null }, 'push'), [commit]);
  const openFood = useCallback(
    (id: string) => {
      // 找到一餐：有搜尋條件 (結果或地圖畫面) 時點開餐點算一次
      if (cur.current.view === 'results' || cur.current.view === 'store' || cur.current.view === 'map') trackFoundMeal(cur.current.params, 'open_food');
      openedByPush.current = true;
      commit({ food: id }, 'push');
    },
    [commit],
  );
  const closeFood = useCallback(() => {
    if (openedByPush.current) {
      openedByPush.current = false;
      window.history.back();
    } else commit({ food: null }, 'replace');
  }, [commit]);

  /** 手機：結果頁點店家 → 店家頁 (push，記下捲動位置) */
  const openStore = useCallback(
    (id: string) => {
      // 手機點店家卡片：獨立事件 open_store (不算 found_meal，W1–4 基準不變)
      const p = cur.current.params;
      track('open_store', { budget: p.budget, area: areaName(p) });
      resultsScroll.current = window.scrollY;
      storeByPush.current = true;
      commit({ view: 'store', store: id, food: null }, 'push');
    },
    [commit],
  );
  const closeStore = useCallback(() => {
    if (storeByPush.current) {
      storeByPush.current = false;
      window.history.back();
    } else commit({ view: 'results', store: null, food: null }, 'replace');
  }, [commit]);
  /** 桌機：選店只更新右欄 (replace)，送 select_store (不是 found_meal) */
  const selectStore = useCallback(
    (id: string) => {
      const p = cur.current.params;
      track('select_store', { budget: p.budget, area: areaName(p) });
      commit({ store: id }, 'replace');
    },
    [commit],
  );
  const navigateTracked = useCallback(() => {
    const v = cur.current.view;
    if (v === 'results' || v === 'store' || v === 'map') trackFoundMeal(cur.current.params, 'navigate');
  }, []);

  const toggleFav = useCallback((id: string) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      writeJson(KEYS.favorites, next);
      return next;
    });
  }, []);

  const useGps = useCallback(async () => {
    setLocating(true);
    const r = await locate();
    setLocating(false);
    if (r.ok) {
      setLocSource('gps');
      setLocNote(null);
      setSearchParams({ lat: r.pos.lat, lng: r.pos.lng });
    } else {
      setLocSource('default');
      setLocNote(LOCATE_MESSAGE[r.reason]);
      setSearchParams({ lat: DEFAULT_CENTER.lat, lng: DEFAULT_CENTER.lng });
    }
  }, [setSearchParams]);

  const pickPreset = useCallback(
    (name: string) => {
      const c = CENTER_PRESETS.find((x) => x.name === name);
      if (!c) return;
      setLocSource(c.name === DEFAULT_CENTER.name ? 'default' : 'preset');
      setLocNote(null);
      setSearchParams({ lat: c.lat, lng: c.lng });
    },
    [setSearchParams],
  );

  const pickOnMap = useCallback(
    (lat: number, lng: number) => {
      setLocSource('map');
      setLocNote(null);
      setSearchParams({ lat, lng });
    },
    [setSearchParams],
  );

  /** 單頁 App 的 view 切換送 page_view (page_path 只含 view，不含座標與餐點 id) */
  useEffect(() => {
    if (ready) trackPageView(viewPagePath(view));
  }, [ready, view]);

  /** search：按搜尋或條件變更後，結果實際出現時送一次 (等資料載入完、停 300ms 再送，避免拖曳預算時連發) */
  const searchedKey = useRef<string | null>(null);
  useEffect(() => {
    if (view === 'store') return; // 店家頁是結果頁的下一層：返回時不重送 search
    if (view !== 'results' && view !== 'map') {
      searchedKey.current = null;
      return;
    }
    if (!activeSearch.current || !analyticsOn() || !data || loadError || refreshing) return;
    const key = [params.slot, params.mood, params.budget, params.kcal, params.cat, params.dist, params.lat, params.lng, params.sort, params.minRating, params.sides, params.multi].join('|');
    if (searchedKey.current === key) {activeSearch.current=false;return;}
    const t = setTimeout(() => {
      activeSearch.current=false;
      searchedKey.current = key;
      trackSearch(params, results.length);
      if (results.length === 0) track('zero_results', { budget: params.budget, area: areaName(params), cat: params.cat, dist: params.dist });
      scrollSent.current = new Set();
    }, 300);
    return () => clearTimeout(t);
  }, [view, data, loadError, refreshing, params, results]);

  /** 結果頁捲動深度：25/50/75/100% 各送一次 results_scroll；換搜尋條件後重新計 */
  const scrollSent = useRef<Set<number>>(new Set());
  useEffect(() => {
    if (view !== 'results' || desktop || !analyticsOn()) return;
    let raf = 0;
    const check = () => {
      raf = 0;
      const d = document.documentElement;
      const hit = newScrollMilestones(scrollRatio(window.scrollY, window.innerHeight, d.scrollHeight), scrollSent.current);
      for (const m of hit) {
        scrollSent.current.add(m);
        const p = cur.current.params;
        track('results_scroll', { percent: m, budget: p.budget, area: areaName(p) });
      }
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(check);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [view, desktop]);

  /** 進店家頁捲到頂；返回結果頁還原捲動位置 */
  useLayoutEffect(() => {
    if (!ready) return;
    if (view === 'store' || view === 'home' || view === 'diary' || view === 'trip') window.scrollTo(0, 0);
    else if (view === 'results' && resultsScroll.current !== null) {
      window.scrollTo(0, resultsScroll.current);
      resultsScroll.current = null;
    } else if (view === 'results') window.scrollTo(0, 0);
  }, [ready, view]);

  const storeData = useMemo(
    () => (view === 'store' && storeId && index ? storeMenu(index, results, params, storeId) : null),
    [view, storeId, index, results, params],
  );
  /** 店家頁的店不存在 (沒帶 store 或未知 id)：資料載入後退回結果頁 */
  useEffect(() => {
    if (view === 'store' && index && !storeData) commit({ view: 'results', store: null }, 'replace');
  }, [view, index, storeData, commit]);

  const detail = useMemo(() => {
    if (!foodId || !index) return null;
    const base = index.find((b) => b.food.id === foodId);
    return base ? toView(base, params) : null;
  }, [foodId, index, params]);

  useEffect(()=>{
    if(detail)setRecent(old=>old[0]===detail.food.id?old:[detail.food.id,...old.filter(x=>x!==detail.food.id)].slice(0,8));
  },[detail]);
  const loc = { source: locSource, note: locNote, locating, onUseGps: useGps, onPickPreset: pickPreset };
  const resultKey = buildQuery({ view: 'results', params, food: null });
  const shownCount = revealed.query === resultKey ? revealed.count : 3;
  const showMore = (after: number) => setRevealed({ query: resultKey, count: after + 3 });
  const startSearch = () => {
    activeSearch.current=true;
    setRevealed({ query: '', count: 3 });
    go('results');
  };
  const findMeal = (next: SearchParams) => {
    activeSearch.current=true;
    setRevealed({ query: '', count: 3 });
    commit({view:'results', params:next, food:null, store:null},'push');
  };
  const reading=view==='trip';
  const focusFlow = reading || view === 'home' || view === 'results' || (desktop && view === 'store');

  let body: React.ReactNode;
  if (!ready)
    // 預先產生的 HTML：載入訊息下方放各區入口連結，讓搜尋引擎與還沒跑 JS 的人也看得到內容
    body = (
      <>
        <StateMessage kind="loading" text="載入中…" />
        <AreaDirectory />
      </>
    );
  else if (reading)
    body = <WeeklyGuide favs={favs} meals={meals} params={params} repo={repo} onDiary={()=>go('diary')} onFind={findMeal}
      onPlan={()=>{if(view!=='trip')commit({view:'trip',food:null,store:null})}}
      onHome={()=>{
        if(!currentPlan(meals.book.plan,meals.day))meals.save(b=>{b.quizUntil=endOf(meals.day)});
        go('home');
      }} />;
  else if (view === 'home')
    // 首頁不等資料：先選出發點和預算，結果在下一步再載入畫面
    body = (
      <>
        {loadError && (
          <div className="mb-4">
            <StateMessage kind="error" text={`資料載入失敗：${loadError}`} actionLabel="重試" onAction={() => fetchData()} />
          </div>
        )}
        <BentoPicker probe={p=>index?search(index,{...params,...p},seed).filter(v=>matchesMood(v,params.mood)&&(skips?.[storeKey(v.restaurant)]?.until??'')<=seed):[]}
          rows={results} loading={!loadError&&(!index||refreshing)} params={params} loc={loc} meals={meals}
          onOpen={openFood} onRead={go} onParams={setSearchParams} favorites={favs} toggle={toggleFav}>
        <HomeView
          params={params}
          onParams={setSearchParams}
          onSearch={startSearch} onRead={go}
          storeCount={index && !loadError && !refreshing ? new Set(results.map(r => r.restaurant.id)).size : null}
          isMock={repo.kind === 'mock'}
          loc={loc}
        />
        </BentoPicker>
        <AreaDirectory />
        <SiteFooter />
      </>
    );
  else if (view === 'diary')
    body = <DiaryView recent={recent} favs={favs} repo={repo} meals={meals} params={params} onFind={findMeal} />;
  else if (loadError)
    body = <StateMessage kind="error" text={`資料載入失敗：${loadError}`} actionLabel="重試" onAction={() => fetchData()} />;
  else if (!data || !index) body = <StateMessage kind="loading" text="載入餐點資料中…" />;
  else if (view === 'results')
    body = (
      <ResultsView meals={meals} pool={pool} seed={seed+resultKey}
        index={index}
        params={params}
        results={results}
        desktop={desktop}
        selectedStore={storeId}
        shownCount={shownCount}
        onShowMore={showMore}
        onEditSearch={() => go('home')}
        onParams={setSearchParams}
        onOpenStore={openStore}
        onSelectStore={selectStore}
        onOpenFood={openFood}
        onNavigate={navigateTracked}
        onUpload={() => go('upload')}
        loc={loc}
      />
    );
  else if (view === 'store')
    body = desktop ? (
      <ResultsView meals={meals} pool={pool} seed={seed+resultKey}
        index={index}
        params={params}
        results={results}
        desktop
        selectedStore={storeId}
        shownCount={shownCount}
        onShowMore={showMore}
        onEditSearch={() => go('home')}
        onParams={setSearchParams}
        onOpenStore={openStore}
        onSelectStore={selectStore}
        onOpenFood={openFood}
        onNavigate={navigateTracked}
        onUpload={() => go('upload')}
        loc={loc}
      />
    ) : storeData ? (
      <StorePanel
        menu={storeData}
        lines={linesAt({ lat: params.lat, lng: params.lng })}
        budget={params.budget} kcal={params.kcal}
        onBack={closeStore}
        onOpenFood={openFood}
        onNavigate={navigateTracked}
        onUpload={() => go('upload')}
      />
    ) : (
      <StateMessage kind="loading" text="載入中…" />
    );
  else if (view === 'map')
    body = (
      <MapView
        index={index}
        params={params}
        results={results}
        today={today}
        onParams={setSearchParams}
        onPickCenter={pickOnMap}
        onOpen={openFood}
        loc={loc}
      />
    );
  else if (view === 'upload')
    body = <UploadView repo={repo} data={data} today={today} presetRestaurantId={uploadTarget} />;
  else
    body = (
      <FavoritesView index={index} favs={favs} params={params} today={today} onOpen={openFood} onToggleFav={toggleFav} />
    );

  return (
    <div className={`min-h-screen ${desktop ? 'pb-6' : 'pb-24'}${focusFlow ? ' focus-flow' : ''}`} data-focus-line={focusFlow ? linesAt(params)[0] ?? 'default' : undefined}>
      {desktop && <TopBar view={reading?'trip':view} onGo={go} favCount={favs.length} />}
      {refreshing && data && !loadError && (
        <div role="status" className="bg-white px-5 py-1 text-center text-small font-bold">
          更新附近餐點中…
        </div>
      )}
      <main className={`mx-auto w-full px-5 pb-6 pt-4 ${desktop && (view === 'results' || view === 'store') ? 'max-w-[1440px] !px-8' : 'max-w-xl'}`}>{body}</main>
      {detail && (
        <FoodDetailSheet onDiary={()=>commit({view:'diary',food:null,store:null})} meals={meals} pool={pool}
          view={detail}
          data={data as Dataset}
          index={index as FoodBase[]}
          params={params}
          today={today}
          repo={repo}
          isFav={favs.includes(detail.food.id)}
          backLabel={comparing?'回原餐點':view === 'results' || view === 'home' ? '回結果' : view === 'store' ? '回店家' : '返回'}
          onToggleFav={() => toggleFav(detail.food.id)}
          onClose={closeFood}
          onSwitch={openFood}
          onReported={() => {
            fetchData(true);
            trackReport(cur.current.params);
          }}
          onNavigate={navigateTracked}
          onUploadMenu={() => {
            setUploadTarget(detail.restaurant.id);
            openedByPush.current = false;
            commit({ view: 'upload', food: null }, 'push');
          }}
        />
      )}
      {!desktop && view !== 'store' && <BottomNav view={reading?'trip':view} onGo={go} favCount={favs.length} />}
    </div>
  );
}

