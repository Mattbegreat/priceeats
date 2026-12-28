# PriceEats — 給 AI 的專案說明（每次開工先讀這份，不要整個 repo 掃一遍）

產品：以預算找附近「餐點」的手機 Web App。結果以餐點為單位、只用店內價、測試資料必須標示。
語言：UI 與文件一律繁體中文台灣用語。

## 架構地圖
- 單一路由 `/`：`src/components/App.tsx` 用 URL query（view, budget, cat, dist, sort, minRating, lat, lng, area, food, ref）切換畫面；area＝地區代號（neihu 等，給深層連結用，lat、lng 都合法時以座標為準）
- 畫面：HomeView / ResultsView / MapView / UploadView / FavoritesView / FoodDetailSheet
- 搜尋邏輯：`src/lib/search/`（filter.ts 篩選排序、params.ts URL 參數、relax.ts 放寬建議）
- 距離：`src/lib/geo/`（haversine、定位 fallback 台北車站）
- 價格新鮮度與驗證：`src/lib/pricing/`（30／90 天分級；回報只寫 pending，不改 foods.price）
- 資料層：`src/repositories/`（types.ts 介面；mock.ts 預設；supabase.ts 用 fetch 打 PostgREST，兩個 NEXT_PUBLIC_SUPABASE_* 都設才啟用；local.ts 是 localStorage）
- 伺服器邏輯：`src/server/handlers.ts`；`src/app/api/*` 只是薄包裝（build:demo 時暫時移出）
- 外部服務：`src/services/ocr`（預設 not_configured）、`src/services/adapters`（Google Places stub）
- 資料：`src/data/seed`（固定種子測試資料）→ `npm run gen:seed` 產生 `supabase/seed.sql`
- DB：`supabase/migrations/0001_init.sql`（RLS：anon 只能讀、只能新增 pending）、`0002_production.sql`（正式分類、google_maps_url／source、restaurants name+address 唯一鍵）
- 正式資料匯入：`npm run import:menu -- [--dry-run] <json檔或資料夾>`（`scripts/import-menu.ts`；驗證與座標解析 `src/lib/import/menu.ts`、PostgREST 寫入 `src/lib/import/writer.ts`；需本機環境變數 `SUPABASE_SERVICE_ROLE_KEY`，絕不進前端或 Cloudflare Pages 環境變數）
- 部署：Cloudflare Pages（連 GitHub `Mattbegreat/priceeats`，push main 自動上線 https://priceeats.pages.dev；其他分支自動建預覽 `<分支名斜線改橫線>.priceeats.pages.dev`；部署結果看 commit 的 check-run「Cloudflare Pages」）。靜態輸出（Base `priceeats-mvp`、`npm run build:demo` → `out`）；舊的 Netlify 部署已停用，README 的 Netlify 段落僅供參考。正式模式預設中心南港車站、預設只看主餐（`src/lib/search/side-dish.ts` 規則式，可勾選含單點小菜）
- 菜單照片：`scripts/download_menus.py --cdp`（連已登入 Google 的 Chrome）→ 辨識成 `data/menus/*.json`
- 正式模式（Supabase 啟用）：`SupabaseRepository.load` 只載入 `is_test_data=false`；正式資料不顯示評分，詳情頁改「在 Google Maps 看評價」連結（`src/lib/geo/maps-url.ts`）

- 收集流程（Mac）：`scripts/collect.sh --query-file data/queries/roundN.txt`（找店＋下載菜單照＋待辦）→ `scripts/run_ocr.sh`（本機 agy 逐家 OCR，規則 `docs/agy-ocr-rules.md`，輸出 `data/ocr-raw`）→ `scripts/build_from_ocr.py`（→ `data/menus-maps2`）→ `scripts/qa_check.py` → import；`data/ocr-skip.txt` 不排 OCR、`data/ocr-reject.txt` 不收；進度 `scripts/coverage.py`；舊照 `scripts/refresh_stale.py`；發布 `scripts/publish.sh`；路線圖 `docs/roadmap.md`

## 指令
- `npm run dev`／`npm run build`／`npm run build:demo`（靜態匯出到 out/，資產相對路徑）
- 驗收順序：`npm run typecheck && npm run lint && npm test && npm run test:e2e`
- E2E 用預裝 playwright＋chromium，不要執行 playwright install
- 改首頁、開盒流程或 GA4 事件：跑 `npm run verify:home`（約 2 分鐘，全程本機，不送真的 GA4 資料），完成回報附它印出的事件與 `verify-out/shots/` 截圖
- `test:e2e` 目前 56 項有 23 項失敗（首頁改版後期待值沒更新），不能當作通過依據；改動前後比對失敗清單，不可增加

## 規則對照（寫錯會被什麼擋下）
| 規則 | 擋下的方式 |
|---|---|
| 首頁入口改版時，測試要跟著改 | 測試一律走 `e2e/entry.mjs` 的 `openSearchForm`，找不到入口 5 秒內失敗並指出要改哪個檔 |
| 開盒、再抽各按一次只送一筆，不混進 found_meal | `e2e/ga.e2e.mjs`「開盒與再抽」 |
| 事件不含座標、餐點 id、店名、餐名 | `e2e/ga.e2e.mjs`（參數逐欄比對） |

## 規則
- 只改任務要求的檔案；新增相依套件要在 README 寫理由
- 改 DB 一律新增 migration（0002_…），不改 0001
- 金鑰只放環境變數；`NEXT_PUBLIC_` 只能放 Supabase anon key
- 數字（價格、距離、筆數）用程式算，不讓模型自報
- 同一錯誤修 3 次失敗就停，記錄後回報
- 完成回報：做了什麼、測試通過數、已知問題；附實際指令輸出
