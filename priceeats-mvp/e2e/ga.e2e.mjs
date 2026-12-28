// GA4 事件驗證 (正式資料模式)：需先用假的 Supabase 變數建置並放到 out-real/
//   NEXT_PUBLIC_SUPABASE_URL=https://pe-fixture.supabase.test NEXT_PUBLIC_SUPABASE_ANON_KEY=fixture npm run build:demo && mv out out-real
// 以 --host-resolver-rules 把 priceeats.pages.dev 對映到本機靜態伺服器 (真的用「正式主機名」載入)，
// Supabase 與 Google 的請求全部攔截：Supabase 回固定資料，gtag.js 以替身腳本取代，collect 請求只記錄後中止，不會真的送出。
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { chromium } from 'playwright';
import { openSearchForm } from './entry.mjs';
import { startServer } from './server.mjs';

const OUT = resolve(import.meta.dirname, '../out-real');
const HOST = 'priceeats.pages.dev';
const CATS = ['便當', '飯類', '麵食', '肉類', '海鮮', '早餐', '小吃', '自助餐'];
const catId = (i) => `00000000-0000-4000-8000-00000000c00${i + 1}`;
const NOW = new Date().toISOString();
const NANGANG = { lat: 25.0525, lng: 121.6073 };

const restaurants = [0, 1, 2].map((i) => ({
  id: `00000000-0000-4000-8000-0000000000a${i}`,
  name: `測試店${i}`,
  address: `南港路 ${i} 號`,
  latitude: NANGANG.lat + 0.001 * (i + 1),
  longitude: NANGANG.lng,
  google_place_id: null,
  google_rating: null,
  google_review_count: null,
  phone: null,
  is_test_data: false,
  created_at: NOW,
  updated_at: NOW,
}));
const foods = restaurants.flatMap((r, i) =>
  [0, 1].map((j) => ({
    id: `00000000-0000-4000-8000-0000000001${i}${j}`,
    restaurant_id: r.id,
    name: `餐點${i}${j}`,
    description: '',
    category_id: catId(2),
    price: 70 + i * 10 + j * 5,
    image_url: null,
    is_available: true,
    created_at: NOW,
    updated_at: NOW,
    food_tags: [{ food_id: `00000000-0000-4000-8000-0000000001${i}${j}`, category_id: catId(2) }],
    price_verifications: [],
  })),
);

// 替身 gtag.js：把 dataLayer 裡的 event 轉成對 google-analytics.com/g/collect 的請求 (由測試攔截後中止)
const GTAG_STUB = `(function(){
  var seen=0;
  function flush(){
    var dl=window.dataLayer||[];
    for(;seen<dl.length;seen++){
      var a=Array.prototype.slice.call(dl[seen]);
      if(a[0]==='event'){ new Image().src='https://www.google-analytics.com/g/collect?v=2&en='+encodeURIComponent(a[1])+'&p='+encodeURIComponent(JSON.stringify(a[2]||{})); }
    }
  }
  var orig=window.dataLayer.push.bind(window.dataLayer);
  window.dataLayer.push=function(){ var r=orig.apply(null,arguments); flush(); return r; };
  flush();
})();`;

let server;
let browser;
before(async () => {
  if (!existsSync(resolve(OUT, 'index.html'))) {
    console.error('找不到 out-real/index.html，請先用假 Supabase 變數建置 (見檔頭說明)');
    process.exit(2);
  }
  server = await startServer(OUT);
  const port = new URL(server.url).port;
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', `--host-resolver-rules=MAP ${HOST} 127.0.0.1:${port},MAP localhost-gtag 127.0.0.1`],
  });
  server.port = port;
});
after(async () => {
  await browser?.close();
  await server?.close();
});

/** 開頁；回傳攔截到的 GA 事件 (name＋params)、gtag 載入網址、所有送往 Google 的請求 */
async function openReal(path, { host = HOST, session, viewport = { width: 375, height: 812 } } = {}) {
  const context = await browser.newContext({ viewport, locale: 'zh-TW', permissions: [] });
  // Serve our local build even on hosts with a system proxy. Never contact production.
  await context.route(`http://${host}:${server.port}/**`, async route => {
    const url = new URL(route.request().url());
    const response = await fetch(server.url + url.pathname.slice(1), { redirect: 'error' });
    return route.fulfill({ status: response.status, contentType: response.headers.get('content-type'), body: Buffer.from(await response.arrayBuffer()) });
  });
  const cap = { events: [], gtagScripts: [], googleRequests: [], reportPosts: 0 };
  await context.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await context.route(/pe-fixture\.supabase\.test/, async (r) => {
    const u = new URL(r.request().url());
    const table = u.pathname.split('/').pop();
    if (r.request().method() === 'POST') {
      cap.reportPosts += 1;
      return r.fulfill({ status: 201, body: '' });
    }
    const rows = { categories: CATS.map((name, i) => ({ id: catId(i), name, parent_category_id: null })), restaurants, foods, menu_images: [] }[table] ?? [];
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${Math.max(rows.length - 1, 0)}/${rows.length}`, 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range' }, body: JSON.stringify(rows) });
  });
  await context.route(/googletagmanager\.com/, (r) => {
    cap.googleRequests.push(r.request().url());
    cap.gtagScripts.push(r.request().url());
    return r.fulfill({ status: 200, contentType: 'text/javascript', body: GTAG_STUB });
  });
  await context.route(/google-analytics\.com/, (r) => {
    const u = new URL(r.request().url());
    cap.googleRequests.push(r.request().url());
    if (u.pathname.endsWith('/collect')) cap.events.push({ name: u.searchParams.get('en'), params: JSON.parse(u.searchParams.get('p')) });
    return r.abort(); // 不真的送出
  });
  if (session) await context.addInitScript((s) => { for (const [k, v] of Object.entries(s)) sessionStorage.setItem(k, v); }, session);
  const page = await context.newPage();
  await page.goto(`http://${host}:${server.port}/${path}`);
  return { context, page, cap };
}
const named = (cap, n) => cap.events.filter((e) => e.name === n);
const settle = (page) => page.waitForTimeout(700);

describe('GA4 事件 (out-real，主機名 priceeats.pages.dev)', () => {
  it('正式主機名：載入 gtag (async)，進站 ref 記下並帶在所有事件；search / found_meal(open_food、navigate) / share_click 參數正確', async () => {
    const { context, page, cap } = await openReal('?budget=100&ref=fb-%E5%8D%97%E6%B8%AF');
    await openSearchForm(page);
    assert.equal(await page.locator('script[src*="googletagmanager.com/gtag/js?id=G-NNCJKE0X94"][async]').count(), 1);
    await page.getByTestId('search-button').click();
    await page.getByTestId('store-card').first().waitFor();
    await settle(page);
    // 改版：結果 → 店家頁 (查看菜單，不送 found_meal) → 點餐點 (open_food)
    await page.getByTestId('store-menu-btn').first().click();
    await page.getByTestId('store-within').getByTestId('food-card').first().click();
    await page.getByRole('dialog').waitFor();
    await page.getByRole('link', { name: /導航過去/ }).evaluate((a) => a.addEventListener('click', (e) => e.preventDefault()));
    await page.getByRole('link', { name: /導航過去/ }).click();
    await page.getByRole('dialog').getByTestId('share-button').click();
    await settle(page);
    await page.getByRole('button', { name: '回店家' }).click();
    await page.getByTestId('store-back').click();
    await page.getByTestId('share-results').click();
    await settle(page);

    const search = named(cap, 'search');
    assert.equal(search.length, 1, '按搜尋只算一次');
    assert.deepEqual(search[0].params, { ref: 'fb-南港', budget: 100, area: '南港車站', cat: '不限', dist: 500, results: 6 });
    const meals = named(cap, 'found_meal');
    assert.deepEqual(meals.map((e) => e.params), [
      { ref: 'fb-南港', budget: 100, area: '南港車站', method: 'open_food', fm_seq: 1 },
      { ref: 'fb-南港', budget: 100, area: '南港車站', method: 'navigate', fm_seq: 2 },
    ]);
    assert.deepEqual(named(cap, 'share_click').map((e) => e.params), [
      { ref: 'fb-南港', location: 'food' },
      { ref: 'fb-南港', location: 'results' },
    ]);
    const pv = named(cap, 'page_view').map((e) => e.params.page_path);
    assert.deepEqual(pv.slice(0, 2), ['/?view=home', '/?view=results']);
    const dump = JSON.stringify(cap.events);
    assert.ok(!/lat|lng|25\.05|121\.60|0000000001|測試店|餐點\d/.test(dump), `事件不得含座標、餐點 id、店名：${dump}`);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('pe_ref')), 'fb-南港');
    console.log('攔截到的事件：\n' + cap.events.map((e) => `  ${e.name} ${JSON.stringify(e.params)}`).join('\n'));
    await context.close();
  });

  it('舊版分享網址含 area 與 ref：直接開結果只送 page_view，不算主動搜尋', async () => {
    const { context, page, cap } = await openReal('?view=results&area=nangang&budget=100&ref=share', { viewport: { width: 390, height: 844 } });
    await page.getByTestId('focus-results').waitFor();
    assert.equal(await page.getByTestId('center-text').innerText(), '南港車站附近');
    assert.equal(await page.getByTestId('budget-value').innerText(), '$100');
    assert.equal(await page.getByTestId('store-card').count(), 3);
    await settle(page);
    assert.deepEqual(named(cap, 'page_view').map((e) => e.params.page_path), ['/?view=results']);
    assert.equal(named(cap, 'search').length, 0);
    assert.equal(named(cap, 'found_meal').length, 0);
    await context.close();
  });

  it('桌機 1440x900：初次顯示與手動點店都不送 found_meal；手動點店送 select_store (budget、area)；網址 store= 用 replace；點右欄餐點才算 open_food', async () => {
    const { context, page, cap } = await openReal('?view=results&budget=100&dist=5000&ref=desk', { viewport: { width: 1440, height: 900 } });
    await page.getByTestId('desktop-split').waitFor();
    await settle(page);
    assert.equal(await page.getByTestId('store-card').count(), 3);
    assert.equal(await page.getByTestId('store-panel').count(), 0, '選店前不顯示菜單');
    assert.equal(named(cap, 'found_meal').length, 0, '搜尋結果不得送 found_meal');
    assert.equal(named(cap, 'select_store').length, 0, '搜尋結果不送 select_store');
    const histBefore = await page.evaluate(() => history.length);
    await page.getByTestId('store-menu-btn').nth(1).click();
    await settle(page);
    assert.match(page.url(), /store=/);
    assert.equal(await page.evaluate(() => history.length), histBefore, '選店用 replace，不新增歷史');
    assert.equal(named(cap, 'found_meal').length, 0, '手動點店不送 found_meal');
    assert.deepEqual(named(cap, 'select_store').map((e) => e.params), [{ ref: 'desk', budget: 100, area: '南港車站' }]);
    await page.getByTestId('store-within').getByTestId('food-card').first().click();
    await settle(page);
    assert.deepEqual(named(cap, 'found_meal').map((e) => e.params.method), ['open_food']);
    await context.close();
  });

  it('條件變更後結果出現再送一次 search；沒有 ref 送 none；area 在 8 區外為 other', async () => {
    const { context, page, cap } = await openReal('?view=results&budget=80');
    await page.getByTestId('result-summary').waitFor();
    await settle(page);
    await page.getByTestId('open-filter').click();
    await page.getByRole('button', { name: '距離 1km' }).click();
    await page.getByTestId('drawer-apply').click();
    await settle(page);
    const s = named(cap, 'search');
    assert.deepEqual(s.map((e) => [e.params.ref, e.params.budget, e.params.dist]), [['none', 80, 1000]]);
    await context.close();

    const far = await openReal('?view=results&lat=25.0143&lng=121.4627');
    await far.page.getByTestId('result-summary').waitFor();
    await settle(far.page);
    assert.equal(named(far.cap, 'search').length, 0);
    await far.context.close();
  });

  it('找到一餐只算有搜尋條件時：首頁尚未搜尋時不送 found_meal', async () => {
    const { context, page, cap } = await openReal('');
    await openSearchForm(page);
    await settle(page);
    assert.equal(named(cap, 'found_meal').length, 0);
    await context.close();
  });

  it('預覽網域 (主機名不符) 與 localhost 一律不載入、不送任何 Google 請求', async () => {
    for (const host of ['localhost', '127.0.0.1']) {
      const { context, page, cap } = await openReal('?view=results', { host });
      await page.getByTestId('result-summary').waitFor();
      await settle(page);
      assert.equal(await page.locator('script[src*="googletagmanager"]').count(), 0, host);
      assert.deepEqual(cap.googleRequests, [], host);
      assert.deepEqual(cap.events, [], host);
      await context.close();
    }
  });

  it('說明頁與入口頁 (全站) 也載入並送 page_view，page_path 為路徑', async () => {
    for (const p of ['about/privacy', 'area/nangang/100']) {
      const { context, page, cap } = await openReal(p);
      await page.locator('h1').waitFor();
      await settle(page);
      assert.equal(await page.locator('script[src*="googletagmanager"]').count(), 1, p);
      assert.deepEqual(named(cap, 'page_view').map((e) => e.params.page_path), [`/${p}`], p);
      await context.close();
    }
  });
  it('區域頁進站與按開始各一次，無座標，測試分頁不載入 GA', async () => {
    for (const slug of ['neihu', 'nangang', 'xinyi', 'songshan']) {
      const p = 'area/' + slug + '/100';
      const { context, page, cap } = await openReal(p + '?ref=qa');
      await settle(page);
      assert.deepEqual(named(cap, 'page_view').map(e => e.params.page_path), ['/' + p]);
      await page.getByTestId('start-search').click();
      await settle(page);
      const clicks = named(cap, 'area_search_click');
      assert.equal(clicks.length, 1);
      assert.equal(clicks[0].params.area, { neihu: '內湖科技園區', nangang: '南港車站', xinyi: '市政府站', songshan: '松山車站' }[slug]);
      assert.equal(clicks[0].params.budget, 100);
      assert.equal(clicks[0].params.ref, 'qa');
      assert.doesNotMatch(JSON.stringify(cap.events), /lat=|lng=/);
      await context.close();
    }
    const { context, page, cap } = await openReal('area/neihu/100?ref=qa&ref=internal_test');
    await settle(page);
    await page.getByTestId('start-search').click();
    await settle(page);
    assert.equal(cap.googleRequests.length, 0);
    await context.close();
  });
  it('開盒與再抽：各按一次各送一筆，只帶預算、區域、入口；跳過、回看、就吃這家不算；不混進 found_meal', async () => {
    const { context, page, cap } = await openReal('?ref=qa-bento');
    const press = (name) => page.getByRole('button', { name, exact: true }).click();
    const stage = (s) => page.locator(`[data-testid=bento-picker][data-stage=${s}]`).waitFor();
    const names = () => cap.events.map((e) => e.name).filter((n) => n.startsWith('bento_'));
    await page.locator('button:not([disabled])', { hasText: '幫我開便當盒' }).waitFor();
    await settle(page);
    assert.deepEqual(names(), [], '還沒按之前不送');
    const budget = Number(await page.getByLabel('預算上限').inputValue());

    await press('幫我開便當盒');
    await press('跳過');
    await stage('result');
    await settle(page);
    assert.deepEqual(named(cap, 'bento_open').map((e) => e.params), [{ ref: 'qa-bento', budget, area: '南港車站', method: 'home' }]);
    assert.deepEqual(names(), ['bento_open'], '跳過動畫不多送');

    await press('再抽一次');
    await stage('result');
    await settle(page);
    assert.deepEqual(named(cap, 'bento_reroll').map((e) => e.params), [{ ref: 'qa-bento', budget, area: '南港車站' }]);

    await page.getByText('回看今天抽過的 2 盒').click();
    await page.locator('details button').first().click();
    await press('就吃這家');
    await stage('chosen');
    await page.goBack();
    await stage('result');
    await page.goBack();
    await stage('idle');
    await settle(page);
    assert.deepEqual(names(), ['bento_open', 'bento_reroll'], '回看、選定、返回都不算開盒或再抽');

    await press('直接看推薦');
    await press('改開便當盒');
    await stage('result');
    await settle(page);
    assert.deepEqual(named(cap, 'bento_open').map((e) => e.params.method), ['home', 'list']);
    assert.equal(named(cap, 'bento_reroll').length, 1);
    assert.equal(named(cap, 'found_meal').length, 0, 'found_meal 的算法不變');
    assert.ok(!/lat|lng|25\.05|121\.60|0000000001|測試店|餐點\d/.test(JSON.stringify(cap.events)), '不得含座標、餐點 id、店名');
    console.log('開盒流程送出的事件：\n' + cap.events.map((e) => `  ${e.name} ${JSON.stringify(e.params)}`).join('\n'));
    await context.close();
  });

  it('朋友送的便當盒：打開算 bento_open，入口為 gift；測試分頁一筆都不送', async () => {
    const link = `?budget=100&gift=${foods[0].id}`;
    const { context, page, cap } = await openReal(link + '&ref=share');
    await page.getByRole('button', { name: '打開看看', exact: true }).click();
    await settle(page);
    assert.deepEqual(named(cap, 'bento_open').map((e) => e.params), [{ ref: 'share', budget: 100, area: '南港車站', method: 'gift' }]);
    await context.close();
    const qa = await openReal(link + '&ref=internal_test');
    await qa.page.getByRole('button', { name: '打開看看', exact: true }).click();
    await settle(qa.page);
    assert.deepEqual(qa.cap.googleRequests, []);
    await qa.context.close();
  });

  it('價差入口進入 120 元結果，事件與一般搜尋分開', async () => {
    const { context, page, cap } = await openReal('area/nangang/100?ref=qa');
    await settle(page);
    await page.locator('[data-budget-entry="results"]').click();
    await settle(page);
    const events = named(cap, 'budget_compare_click');
    assert.equal(events.length, 1);
    assert.equal(events[0].params.budget, 120);
    assert.equal(events[0].params.from_budget, 100);
    assert.equal(events[0].params.ref, 'qa');
    assert.equal(named(cap, 'area_search_click').length, 0);
    assert.equal(new URL(page.url()).searchParams.get('budget'), '120');
    assert.doesNotMatch(JSON.stringify(events), /lat=|lng=|store=/);
    await context.close();
  });
});
