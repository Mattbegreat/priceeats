// npm run screenshots:1205：介面改版預覽截圖 (手機 390x844、桌機 1440x900 各 2 張) → docs/preview-1205/
// 需先 npm run build:demo；使用 Mock 測試資料 (台北車站一帶)
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { startServer } from './server.mjs';

const dir = resolve(import.meta.dirname, '../docs/preview-1205');
mkdirSync(dir, { recursive: true });
const server = await startServer();
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const Q = '?view=results&budget=150&dist=1000';
try {
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-TW' });
  const m = await mobile.newPage();
  await m.goto(server.url + Q);
  await m.getByTestId('store-card').first().waitFor();
  await m.screenshot({ path: resolve(dir, 'mobile-390-results.png') });
  await m.getByTestId('store-menu-btn').first().click();
  await m.getByTestId('store-panel').waitFor();
  await m.getByTestId('store-others-toggle').click().catch(() => {});
  await m.screenshot({ path: resolve(dir, 'mobile-390-store.png') });
  await mobile.close();

  const desk = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-TW' });
  const d = await desk.newPage();
  await d.goto(server.url + Q);
  await d.getByTestId('desktop-split').waitFor();
  await d.screenshot({ path: resolve(dir, 'desktop-1440-results.png') });
  await d.getByTestId('store-menu-btn').nth(2).click();
  await d.getByTestId('store-others-toggle').click().catch(() => {});
  await d.waitForTimeout(200);
  await d.screenshot({ path: resolve(dir, 'desktop-1440-store-selected.png') });
  await desk.close();
  console.log('截圖完成：', dir);
} finally {
  await browser.close();
  await server.close();
}
