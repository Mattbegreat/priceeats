# 開便當盒｜午餐推薦改版規格（2026-12-24）

概念：讓推薦有驚喜，讓結果有把握。範圍只有首頁（view=home）。進階找餐、地圖、日誌、旅行誌、收藏、/budget/、/area/ 都不改。
限制：只推預覽分支 `preview/bento-1224`。12/27 前不合併 main。不加套件、不用 Google 計費 API、不新增 GA 事件、不改既有事件。不用 AI 餐點圖，也不畫擬真食物。

## 一、每個畫面最多三個焦點

| 階段 | 焦點 1 | 焦點 2 | 焦點 3 | 收在次要文字 |
|---|---|---|---|---|
| idle 開盒前 | 地點＋預算 | 稽查員＋便當盒 | 幫我開便當盒 | 直接看推薦、進階找餐 |
| opening 開盒中 | 動畫與一行進度 | 跳過 | | |
| result 結果 | 打開的便當盒（餐名、價格、店名、步行） | 就吃這家 | 再抽一次 | 營業時間與菜單月份、回看抽過的 |
| chosen 選定 | 餐點摘要＋地圖 | 步行導航 | 記餐（含會不會再吃） | Google 評價、餐點詳情、送朋友一盒 |
| list 直接看推薦 | 最多 5 家清單 | 改開便當盒 | | 進階找餐 |

## 二、品牌記憶點
1. **便當盒的格子就是答案**：俯視的盒子，掀蓋後主菜格放餐名，三個小格放價格、店名、步行分鐘。不放食物圖。
2. **一週七種包裝**：盒蓋花紋照星期換。日 磨石子、一 茄芷袋（紅藍綠直橫條）、二 花磚、三 鐵窗花、四 木片、五 紅底花布、六 藍白帆布條紋。全部用 SVG pattern 自己畫。首頁盒下只寫一行小字「今天是鐵窗花便當」。
3. **稽查員每天有話說**：對話泡泡就是首頁標題。預設「今天吃什麼？」。有上次選了但還沒記的餐，就改成「上次的○○，好吃嗎？」並可點去記餐。
4. **盒蓋上的封條**：一條紅色橡皮筋＋圓形貼紙（用 /icon.svg）。橡皮筋彈開是開盒的開場動作。
5. **送朋友一盒**：分享圖是同一個便當盒。朋友點連結會看到「朋友送你一個便當盒」，掀開是同一道餐。

不用政府徽章、公印。印章只寫「預算合格」。

## 三、動畫（CSS keyframes，時間單位 --u）
| 速度 | 何時 | 總長 |
|---|---|---|
| full | 這台裝置第一次開 | 4.0 秒 |
| daily | 每天第一次開 | 2.2 秒 |
| fast | 同一天再抽 | 0.8 秒 |
| none | 跳過、prefers-reduced-motion | 0 |

順序：放大鏡掃過盒蓋（進度字用真實數字「附近 35 家，203 道主餐」）→ 橡皮筋彈掉 →「預算合格」印章蓋下、盒子震一下、navigator.vibrate?.(30) → 盒蓋往上掀走、白色蒸氣 → 小格先亮（步行、價格、店名）→ 主菜格最後亮出餐名。
fast 只保留：蓋章、掀蓋、全部格子一起亮。opening 時整個舞台變深綠 #073F31，結果回到淺色。
點舞台任何地方或「跳過」立刻到結果。計時器在 unmount 與跳過時清掉。先抽好結果才播動畫。

## 四、推薦邏輯 `src/lib/search/bento.ts`（純函式，不碰 window、Date.now、Math.random）

```ts
export type Hours = { rank: 0|1|2; label: string };            // 沿用 LunchPicker 的 status()：0 已核對時段內、1 待確認、2 已核對但抵達時不在時段
export function hoursAt(v: FoodView, day: string, minutes: number): Hours;
export function mealTime(now: number): { day: string; minutes: number; noon: boolean }; // 台北時間；06:00–20:30 用現在；其餘用 12:00 且 noon=true
export function isCompleteMeal(v: FoodView, minutes: number): boolean;
export interface Candidate { v: FoodView; hours: Hours; liked: boolean; eatenRecently: boolean }
export function candidates(rows: FoodView[], logs: Log[], day: string, minutes: number): Candidate[];
export function draw(pool: Candidate[], ctx: { drawn: string[]; recent: string[]; current?: string; firstToday: boolean }, rnd: () => number): Candidate | null;
export function topPicks(pool: Candidate[], n?: number): Candidate[];     // 每店 1 道，n 預設 5
export function remark(c: Candidate, budget: number): string;
```

- isCompleteMeal：mainDish(v) 為真，另外
  - 價格 < 45 不算；名稱只剩一個字（「麵」「飯」）不算；秤斤計價（「（斤）」）不算
  - 飲料、點心排除：去括號後的名稱以飲料字結尾（豆漿、米漿、奶茶、紅茶、綠茶、拿鐵、咖啡、美式、果汁、奶昔、冰沙、鮮奶、可可、啤酒、可樂、汽水…），或是蛋糕、布丁、冰淇淋、鬆餅（甜）、果醬、抹醬、奶酥、厚片、薄片。「沙茶」「茶漬飯」「美式漢堡」「麵＋紅茶套餐」不可誤殺
  - 沒有主食的合菜排除：回鍋肉、炒三鮮、咖哩四寶、紅／綠咖哩雞這類。小吃、海鮮、肉類分類要有主食字（飯、麵、便當、弁當、餐盒、套餐、定食、丼、粥、堡、三明治、鍋（回鍋、鍋巴除外）、水餃、鍋貼、餛飩、烏龍、米粉、冬粉、粉絲、粄條、河粉、米線、年糕…）
  - 10:30 之後，早餐分類只留含「麵、飯、粥、套餐、總匯、定食、便當、丼」的；10:30 以前早餐都可
- candidates：排除 hours.rank===2、最近一次標「不會再吃」的餐點。回饋以最近一筆為準（同 LunchPicker 的 feedback）。liked＝最近一筆標會再吃。eatenRecently＝3 天內記過同店。
- draw：不得回傳預算外品項（rows 已由 search() 過濾，不再放寬）。
  1. 先排除 current、drawn 內的餐點、與 current 同名（NFKC、去空白）的餐點。全部抽完才允許重來，但仍不得等於 current（只有 1 道時例外）。
  2. 優先換店：storeKey 與 drawn 的店都不同者優先，沒有才退到「與 current 不同店」，再沒有才同店。
  3. firstToday 且有 liked（且非 eatenRecently）：rnd()<0.6 時只從 liked 抽。
  4. 其餘先抽店、再抽店內餐點，避免菜單長的店佔便宜。店權重＝1/(1+步行分/5) × 時段已核對 2 × 有 liked 3 × recent 含此店餐點 0.3 × eatenRecently 0.4。店內餐點權重：liked 4、菜單 freshness==='old' 0.5、與 current 同分類 0.5。
- topPicks 與 draw 用同一個 pool。排序：liked 先，再 hours.rank，再步行分，再價格高到低。
- remark（稽查員評語，只講算得出來的事，取第一個成立的）：liked「你說過會再吃，這盒免查。」；步行 ≤3 分「走 N 分就到。」；省 ≥20 元「比預算省 N 元。」；剛好等於預算「一塊錢都沒浪費。」；其他「在預算內，走 N 分。」

## 五、本機紀錄 `src/lib/storage/bento-day.ts`
key `pe-bento-v1`，壞掉或不可用時回傳空值、不丟錯。
```ts
export type BentoDay = { day: string; drawn: string[]; recent: {day:string; id:string}[]; seenFull: boolean; chosen?: {id:string; name:string; day:string; logged?: boolean} };
export function loadBento(day: string): BentoDay;   // 換日：drawn 移入 recent（只留 3 天、最多 30 筆）、drawn 清空；chosen 保留到隔天，超過就丟
export function saveBento(b: BentoDay): void;
```

## 六、送朋友一盒
- `src/lib/bento-gift.ts`：`giftUrl({origin, v, params, preset}): string`、`readGift(search): string|null`。連結＝`/?budget=&dist=&lat=&lng=&gift=<foodId>&ref=share`。不可帶使用者的精確位置：出發地不是預設地點時，改用離店家最近的 VISIBLE_PRESETS 座標，dist 取裝得下的最小 DIST_OPTIONS。
- `src/lib/storage/bento-card.ts`：`drawBentoCard(canvas, {name,price,shop,walk,from,budget,weekday})`，1080×1350，同一套便當盒畫面。只放餐名、價格、店名、出發地步行分鐘、預算、站名。長字自動縮小或換行，不得溢出。
- 收到連結：idle 的標題變「朋友送你一個便當盒」，按鈕「打開看看」，開出指定餐點（找不到就說「這道餐目前查不到」，改成一般開盒）。

## 七、沒有結果
顯示空便當盒＋一句原因＋最多 2 顆可直接按的調整：預算加到有結果的最低檔（用 search 實算，按鈕寫「加到 100 元，有 12 道」）、距離放寬到 1 公里。

## 八、返回鍵
進 opening/result/chosen/list 時 `history.pushState({peBento:stage},'')`，popstate 依 state 還原。從結果按返回回到 idle，不離開網站。再抽一次用 replaceState。

## 九、驗收
typecheck、lint、單元測試、e2e 全過（基準線原本就失敗的另列）。320、360、390 寬無橫向捲動。390×664（扣掉瀏覽器工具列）時 idle 與 result 的主按鈕不用捲動就看得到。觸控目標 ≥44px。

## 十、實作備註（12/24）
- 上線前要決定：開盒、再抽、就吃這家要不要新增 GA 事件。預覽版完全沒加，也沒改既有事件。
- 分享圖底紋與盒蓋同一張包裝。會再吃的餐點，當天第一盒有六成機率只從這些餐點抽。
- `e2e/bento.mjs` 是本流程的瀏覽器測試。`e2e/app.e2e.mjs` 從 #24 起就有 32 項失敗（main 也一樣），本次沒有修。
