// 開便當盒流程：先 npm run build:demo，再 node e2e/bento.mjs (截圖存 /tmp/shots)
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const SHOTS = process.env.SHOTS ?? '/tmp/shots';
mkdirSync(SHOTS, { recursive: true });
const server = await startServer();
const browser = await chromium.launch();
const requests = [];
const errors = [];
const NOON = '2026-12-24T12:10:00+08:00'; // 星期四

async function open({ query = '', width = 390, height = 664, time = NOON, storage, reduce = false, clock = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, locale: 'zh-TW', reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => { requests.push(r.request().url()); return r.abort(); });
  if (storage) await context.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return;
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
    sessionStorage.setItem('seeded', '1');
  }, storage);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  if (clock) await page.clock.install({ time: new Date(time) });
  else await page.clock.setFixedTime(new Date(time));
  await page.goto(server.url + query);
  await page.getByTestId('bento-picker').waitFor();
  return { context, page };
}
const button = (page, name) => page.getByRole('button', { name, exact: true });
const stage = (page) => page.getByTestId('bento-picker').getAttribute('data-stage');
const waitStage = (page, s) => page.locator(`[data-testid=bento-picker][data-stage=${s}]`).waitFor();
const shot = (page, name, full = false) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full });
const bento = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('pe-bento-v1')));
const noOverflow = async (page, label) =>
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${label} 不應橫向捲動`);
async function ready(page) { await page.locator('button:not([disabled])', { hasText: '幫我開便當盒' }).waitFor(); }
async function visibleAboveNav(page, locator, label) {
  const b = await locator.boundingBox();
  const nav = await page.getByRole('navigation', { name: '主要導覽' }).boundingBox();
  assert.ok(await page.evaluate(() => window.scrollY === 0), `${label}：量測時不可捲動`);
  assert.ok(b && b.y >= 0 && b.y + b.height <= nav.y, `${label} 主按鈕要在第一屏 (${b?.y}+${b?.height} <= ${nav.y})`);
}
/** 餐名沒被裁掉，印章沒蓋到餐名文字 */
async function boxFits(page, label) {
  const r = await page.getByTestId('bento-box').evaluate((el) => {
    const main = el.querySelector('[class*=main]'), dish = main?.querySelector('[class*=dish]'), stamp = el.querySelector('[class*=stamp]');
    if (!dish) return null;
    const range = document.createRange(); range.selectNodeContents(dish);
    const s = stamp.getBoundingClientRect();
    return {
      clipped: dish.getBoundingClientRect().bottom > main.getBoundingClientRect().bottom + 1,
      covered: [...range.getClientRects()].some((t) => t.right > s.left && t.left < s.right && t.bottom - 4 > s.top && t.top + 4 < s.bottom),
    };
  });
  assert.deepEqual(r, { clipped: false, covered: false }, label);
}

try {
  // 1. 主流程：開盒 → 跳過 → 再抽 → 就吃這家 → 記餐 → 會再吃
  {
    const { context, page } = await open({ clock: true });
    await ready(page);
    assert.match(await page.locator('h1').first().innerText(), /今天吃什麼/);
    await visibleAboveNav(page, button(page, '幫我開便當盒'), 'idle');
    await noOverflow(page, 'idle');
    await shot(page, 'idle');
    await page.clock.pauseAt(new Date('2026-12-24T12:11:00+08:00'));
    await button(page, '幫我開便當盒').click();
    await waitStage(page, 'opening');
    assert.equal(await page.getByTestId('bento-box').getAttribute('data-speed'), 'full');
    assert.match(await page.getByTestId('bento-box').innerText(), /附近 \d+ 家，\d+ 道主餐/);
    // CSS 動畫不受假時鐘控制，逐格截圖時直接把動畫時間定住
    for (const [i, t] of [600, 1800, 2400, 3200, 3900].entries()) {
      await page.evaluate((ms) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms; }), t);
      await shot(page, `opening-${i + 1}-${t}ms`);
    }
    await button(page, '跳過').click();
    await waitStage(page, 'result');
    await page.clock.resume();
    await page.waitForTimeout(100);
    await visibleAboveNav(page, button(page, '就吃這家'), 'result');
    await boxFits(page, 'result');
    await noOverflow(page, 'result');
    await shot(page, 'result');
    const first = (await bento(page)).drawn.at(-1);
    await button(page, '再抽一次').click();
    assert.equal(await page.getByTestId('bento-box').getAttribute('data-speed'), 'fast');
    await waitStage(page, 'result');
    const drawn = (await bento(page)).drawn;
    assert.equal(drawn.length, 2);
    assert.notEqual(drawn.at(-1), first);
    await page.getByText('回看今天抽過的 2 盒').click();
    await shot(page, 'result-history', true);
    await page.locator('details button').first().click();
    assert.equal(await stage(page), 'result');
    await button(page, '就吃這家').click();
    await waitStage(page, 'chosen');
    assert.equal((await bento(page)).chosen.id, first);
    const nav = new URL(await page.getByRole('link', { name: '步行導航' }).getAttribute('href'));
    assert.equal(nav.searchParams.get('travelmode'), 'walking');
    const posts = new URL(await page.getByRole('link', { name: '看網友怎麼寫這家店' }).getAttribute('href'));
    assert.equal(posts.host + posts.pathname, 'www.google.com/search');
    assert.match(posts.searchParams.get('q'), /食記$/);
    await noOverflow(page, 'chosen');
    await shot(page, 'chosen', true);
    // 詳情返回後仍在 chosen
    await page.getByRole('button', { name: '餐點詳情' }).click();
    await page.getByRole('dialog').waitFor();
    await page.goBack();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    assert.equal(await stage(page), 'chosen');
    await page.getByRole('button', { name: '吃完記這一餐' }).click();
    await page.locator('.quick-meal .main-action').click();
    await button(page, '會再吃').click();
    const log = await page.evaluate(() => JSON.parse(localStorage.getItem('pe-meal-budget-v1')).logs[0]);
    assert.equal(log.wouldEatAgain, true);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('pe-bento-v1')).chosen.logged === true);
    await shot(page, 'chosen-logged', true);
    // 返回鍵：chosen → result → idle，不離開網站
    await page.goBack();
    await waitStage(page, 'result');
    await page.goBack();
    await waitStage(page, 'idle');
    assert.ok(page.url().startsWith(server.url));
    await context.close();
  }
  // 2. 直接看推薦、清單選定、返回；動畫自然播完
  {
    const { context, page } = await open({ storage: { 'pe-bento-v1': { day: '2026-12-23', drawn: [], recent: [], seenFull: true } } });
    await ready(page);
    await button(page, '直接看推薦').click();
    await waitStage(page, 'list');
    const items = page.locator('ol li');
    assert.ok((await items.count()) >= 1 && (await items.count()) <= 5);
    await noOverflow(page, 'list');
    await shot(page, 'list', true);
    await items.first().getByRole('button').click();
    await waitStage(page, 'chosen');
    await button(page, '← 回清單').click();
    await waitStage(page, 'list');
    await page.goBack();
    await waitStage(page, 'idle');
    assert.match(await page.locator('h1').first().innerText(), /上次的.+好吃嗎/);
    await shot(page, 'idle-pending');
    await page.locator('h1 button').click();
    await page.locator('.quick-meal').waitFor();
    await button(page, '返回').click();
    await ready(page);
    await button(page, '幫我開便當盒').click();
    assert.equal(await page.getByTestId('bento-box').getAttribute('data-speed'), 'daily');
    await waitStage(page, 'result'); // 沒按跳過，計時器自己走完
    // 切到日誌再按返回，結果還在
    const name = await page.locator('h1').first().innerText();
    await page.getByTestId('nav-diary').click();
    await page.goBack();
    await waitStage(page, 'result');
    assert.equal(await page.locator('h1').first().innerText(), name);
    await context.close();
  }
  // 3. 改預算、進階找餐、空盒
  {
    const { context, page } = await open({ reduce: true });
    await ready(page);
    await page.getByLabel('預算上限').selectOption('200');
    assert.match(page.url(), /budget=200/);
    await ready(page);
    await button(page, '幫我開便當盒').click();
    await waitStage(page, 'result'); // reduced motion 直接到結果
    await page.goBack();
    await waitStage(page, 'idle');
    assert.equal(await page.getByLabel('預算上限').inputValue(), '200');
    await button(page, '進階找餐').click();
    await page.getByTestId('search-button').waitFor();
    await button(page, '← 回到開便當盒').click();
    await ready(page);
    await context.close();
    const empty = await open({ query: '?budget=40' });
    await empty.page.getByText('這盒是空的').waitFor();
    await noOverflow(empty.page, 'empty');
    await shot(empty.page, 'empty', true);
    const adjust = empty.page.getByRole('button', { name: /^(加到|走遠到)/ }).first();
    const n = Number(/有 (\d+) 道/.exec(await adjust.innerText())[1]);
    assert.ok(n > 0);
    await adjust.click();
    await ready(empty.page);
    await empty.context.close();
  }
  // 4. 送朋友一盒，收件人打開同一道
  {
    const { context, page } = await open({ reduce: true });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await ready(page);
    await button(page, '幫我開便當盒').click();
    const name = await page.locator('h1').first().innerText();
    await button(page, '就吃這家').click();
    await page.getByRole('button', { name: '送朋友一盒' }).click();
    await page.getByTestId('bento-gift').waitFor();
    await button(page, '複製連結').click();
    await page.getByText('已複製連結').waitFor();
    const link = new URL(await page.evaluate(() => navigator.clipboard.readText()));
    assert.ok(link.searchParams.get('gift'));
    assert.equal(link.searchParams.get('ref'), 'share');
    await page.getByTestId('bento-gift').scrollIntoViewIfNeeded();
    await shot(page, 'gift', true);
    const png = await page.locator('canvas').evaluate((c) => c.toDataURL('image/png').split(',')[1]);
    (await import('node:fs')).writeFileSync(`${SHOTS}/gift-card.png`, Buffer.from(png, 'base64'));
    await context.close();
    const friend = await open({ query: link.search, reduce: true });
    await friend.page.getByText('朋友送你一個便當盒').waitFor();
    await shot(friend.page, 'gift-received');
    await button(friend.page, '打開看看').click();
    await waitStage(friend.page, 'result');
    assert.equal(await friend.page.locator('h1').first().innerText(), name);
    assert.ok(!friend.page.url().includes('gift='));
    await friend.context.close();
    const missing = await open({ query: '?budget=120&gift=nope' });
    await missing.page.getByText('這道餐目前查不到').waitFor();
    await ready(missing.page);
    await missing.context.close();
  }
  // 5. 各寬度
  for (const width of [320, 360, 390]) {
    const { context, page } = await open({ width, reduce: true });
    await ready(page);
    await noOverflow(page, `idle ${width}`);
    await shot(page, `idle-${width}`);
    await button(page, '幫我開便當盒').click();
    await waitStage(page, 'result');
    await noOverflow(page, `result ${width}`);
    await boxFits(page, `result ${width}`);
    await shot(page, `result-${width}`);
    await button(page, '就吃這家').click();
    await page.getByRole('button', { name: '送朋友一盒' }).click();
    await noOverflow(page, `chosen ${width}`);
    await context.close();
  }
  // 6. 七天七種盒蓋 (2026-12-20 是星期日)
  for (let d = 0; d < 7; d++) {
    const { context, page } = await open({ time: `2026-12-${20 + d}T12:00:00+08:00` });
    await ready(page);
    assert.equal(await page.getByTestId('bento-box').getAttribute('data-wrap'), String(d));
    await page.getByTestId('bento-box').screenshot({ path: `${SHOTS}/lid-${d}.png` });
    await context.close();
  }

  const bad = requests.filter((u) => /google-analytics|googletagmanager|maps\.googleapis/.test(u));
  assert.deepEqual(bad, [], '不應有 GA 或 Google Maps API 請求');
  assert.deepEqual(errors, [], '不應有頁面錯誤');
  console.log('bento e2e 通過；截圖在', SHOTS);
} finally {
  await browser.close();
  await server.close();
}
