# 介面改版預覽（手機＋桌機）

日期：2026-12-05｜規格：Claude（Opus）｜交辦：ChatGPT（AI B）12/04，Matt 已核准
分支：`preview/ui-revamp-1205`。**不推 main、不部署正式站。**

## 目標
第一次來的人就知道怎麼「點店家 → 看菜單 → 開導航」。沿用現有資料、URL 參數、收據風格、搜尋邏輯。

## 範圍外（不要動）
- 搜尋／篩選邏輯（`src/lib/search/filter.ts` 等）、資料層、DB、SEO 入口頁 `/area/*`、說明頁
- `src/lib/analytics.ts` 的事件定義與 ref 邏輯（只能在 App 層呼叫既有函式）
- 不加相依套件；不加任何圖片（**絕不用 AI 餐點圖**，預設無圖排版）

## 1. 店家頁（新 view）
- `ViewKey` 新增 `'store'`；URL 新增 `store=<restaurantId>`（`params.ts` 的 parse/build 要支援，未知 id 退回 results）。
- 進入方式：結果頁點店家卡（手機）。`push` 歷史，返回鍵回結果頁且捲動位置保留。
- 內容（由上到下）：
  1. 返回「回結果」、店名、步行時間（`walkOrKm`）、路線標籤（見 §4）
  2. 主按鈕「導航到這家」：連 Google Maps 導航 `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>`（新增於 `src/lib/geo/maps-url.ts`，附單元測試），`target=_blank rel=noopener`。點擊呼叫既有 `trackFoundMeal(params,'navigate')`（僅當來源 view 為 results/store/map 的搜尋情境）。
  3. 「預算內」區塊：該店符合目前條件的餐點，依最貼近預算排序（沿用 `groupByStore` 的 items）
  4. 「其他餐點」區塊（可收合，預設收合）：該店其餘餐點（從 index 取同店、不在預算內者），價格低到高
  5. 每列餐點點擊 → 開既有 `FoodDetailSheet`（既有 `open_food` 追蹤不變）
- 正式資料不顯示評分（沿用規則）。

## 2. 手機（< 1024px）結果頁
- 每家店一張收據卡（沿用 `.receipt` 風格），內容：店名、步行時間、路線標籤（若有）、**預算內代表餐點 1 道＋實價**（最貼近預算那道）、「另有 N 道預算內」小字。
- **整張卡可點**（`<a>` 或 button 語意，可鍵盤操作，觸控 ≥44px），進店家頁。
- 每張卡**同一位置**（卡片右下）固定一顆「查看菜單」按鈕（同樣進店家頁），樣式一致。
- 原本卡內展開 3 道／全部 的互動移除（改由店家頁承擔）。
- 篩選維持「改條件」抽屜。

## 3. 桌機（≥ 1024px，`lg:`）
- 版面放寬（`max-w-6xl`），上方一列篩選：預算（沿用 BudgetControl 或快速預算鈕）、距離（DIST_OPTIONS），以及地點文字；「改條件」抽屜仍可開更多條件。
- 下方兩欄：左 = 店家卡清單（獨立捲動容器，`overflow-y-auto`、高度填滿視窗），右 = 所選店家的菜單面板（店家頁同內容的嵌入版，含「導航到這家」）。
- 點左欄卡 → 只更新右欄；**左欄捲動位置不變**（不重新掛載清單、不 scrollIntoView 左欄）。選中卡的左邊線改為路線色（§4）。
- 進結果頁時**自動預選第一家**顯示在右欄：**不得呼叫任何 found_meal**。
- 手動點店：不送 found_meal（避免改變既有 found_meal 定義），改送新事件 `track('select_store', { budget, area })`（用既有 `track`，`area` 用 `areaName`），預選不送。
- 桌機選店寫入 URL `store=`（replace，不 push），讓重新整理能還原。
- 桌機不顯示 BottomNav 以外的重複導覽；BottomNav 保留。

## 4. 捷運路線色
- 新增 `src/data/stations.ts`：從 `docs/specs/M11-1a-stations.md` 站表抄入板南線 BL、文湖線 BR 全部車站（站名、站碼、座標、路線陣列；忠孝復興 BL15/BR10、南港展覽館 BL23/BR24 為轉乘）。座標照抄，不自行編。
- 新增 `src/lib/geo/station.ts`：`nearestStation(center, maxM=400)` → 站或 null（用既有 haversine）。
- 路線定義：`BR 文湖線 #C48C31`、`BL 板南線 #0070BD`；無明確站點（> 400m 或無資料）用品牌色（取 tailwind 既有 ink／品牌 token，不新增色）。
- 呈現：結果頁標題處地點文字旁加路線標籤（色塊＋路線名稱，如「港墘 ▍文湖線」）；轉乘站並列兩個標籤。店家卡選中時左邊線用該色；店家卡上的路線標籤依「搜尋中心」對應站，不是店家各自的站。
- 主要操作按鈕（查看菜單、導航到這家、改條件）**維持既有 btn-ink／btn-line 樣式，不套路線色**。
- 單元測試：港墘座標 (25.0800, 121.5750) → 港墘站、文湖線；忠孝復興 → 兩條線；汐止車站 → null。

## 5. 深層連結與追蹤（必須保持）
- 既有 URL（`?view=results&budget=90&dist=500&lat=..&lng=..&ref=threads_MMDD_主題`）打開要還原地點與預算，`ref` 照舊由 analytics 記錄（不得在 tracker init 前改寫網址把 ref 弄丟；沿用現行順序）。
- GA 只在正式主機名載入（現行 `analyticsEnabled`），預覽網域不會送 GA——不要改這個條件。

## 6. 測試與驗收
- `npm run typecheck && npm run lint && npm test && npm run build:demo && npm run test:e2e`，全部要過；既有測試因 UI 改版需要調整的，改測試要說明原因，不刪測試。
- 新增 e2e：
  - 手機 390×844：深層連結（預算 90、500m、某座標）→ 卡片可點、查看菜單在每卡同位置、進店家頁、有導航連結、返回保留捲動
  - 桌機 1440×900：兩欄出現；預選首店時 dataLayer 無 found_meal（可用 GA e2e 既有方式驗證，或 stub `track`）；點第 5 張卡後左欄 scrollTop 不變、右欄更新
- 截圖：`npm run screenshots` 或自寫 playwright，輸出手機與桌機各 2 張到 `docs/preview-1205/`（PNG）。

## 完成回報
做了什麼、改了哪些檔、測試通過數（附實際輸出最後幾行）、已知問題。commit 到 `preview/ui-revamp-1205`，不要 push。
