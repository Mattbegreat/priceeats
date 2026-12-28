import type { Metadata } from 'next';
import { InfoCard, StaticPage } from '@/components/StaticPage';
import { pageMetadata } from '@/lib/page-meta';

export const metadata: Metadata = pageMetadata(
  '隱私說明',
  'PriceEats 不需要帳號。定位只在瀏覽器內用來計算距離，收藏存在你的裝置，回報內容會送到資料庫待確認。使用 Google Analytics 做使用統計。',
  '/about/privacy',
);

export default function Page() {
  return (
    <StaticPage title="隱私">
      <InfoCard heading="帳號">
        <p>不需要註冊或登入。</p>
      </InfoCard>
      <InfoCard heading="定位">
        <p>定位只在瀏覽器內用來計算距離。</p>
        <p>查附近餐點時，只送出概略範圍，不送出帳號或身分資料。</p>
        <p>不想開定位，可以直接選車站或在地圖上點選。</p>
      </InfoCard>
      <InfoCard heading="收藏">
        <p>收藏存在這個瀏覽器，不會上傳。</p>
        <p>清除網站資料後，收藏會消失。</p>
      </InfoCard>
      <InfoCard heading="熱量預算與用餐紀錄">
        <p>「幫我估熱量」在裝置上辨識可能的餐名。照片不會上傳或寫進紀錄。第一次選照片會從本站下載辨識模型，模型不判斷重量、熱量或過敏原。</p>
        <p>試算依你確認的名稱與食用比例計算。點「帶入用餐紀錄」才暫存餐名、份量與估算範圍，限此分頁讀取一次，超過 10 分鐘失效。確認新增後才存進紀錄。</p>
        <p>每日預算、用餐紀錄和熱量頁的收藏只存在這個瀏覽器。換裝置不會同步，共用裝置上的其他使用者也可能看到。</p>
        <p>你可以在「用餐紀錄」逐筆移除或匯出。清除網站資料會一併移除本機紀錄。</p>
        <p>餐點照片、試算描述、用餐紀錄和自填熱量不會傳給 Google Analytics。</p>
      </InfoCard>
      <InfoCard heading="每週旅行誌與分享">
        <p>測驗答案與一週清單留在這個瀏覽器。產生導讀時，網站會送出排定的主食類型和隨機限額代碼。Cloudflare Workers AI 只收到主食類型，不含店名、定位、飲食紀錄或心得。</p>
        <p>限額資料庫只保留代碼與時間，七天後於下次請求清除過期資料。無法產生導讀時，照常顯示本機文章。</p>
        <p>週記圖片在裝置製作。分享前請檢查預覽中的餐名、心得和選填店名。</p>
      </InfoCard>
      <InfoCard heading="回報與傳菜單">
        <p>回報與傳菜單的內容（價格、說明、餐點資料）會送到資料庫。</p>
        <p>送出後先標示為「待確認」，不會直接改變店內價格。</p>
      </InfoCard>
      <InfoCard heading="使用統計">
        <p>正式網站使用 Google Analytics 4，了解哪些功能有人用，用來改善服務。</p>
        <p>收集的項目：</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>瀏覽的頁面</li>
          <li>搜尋的預算、餐點類型、距離與區域名稱（例如「南港車站」）</li>
          <li>是否點開餐點或按導航</li>
          <li>是否開便當盒、再抽一次</li>
          <li>是否按分享、是否送出價格回報</li>
          <li>測驗完成、排餐、導讀狀態、記餐、次週回訪、分享或下載週記等事件，不含餐點明細及週記內容</li>
          <li>來源參數（網址中的 ref）</li>
        </ul>
        <p>不收集精確座標，也不收集姓名、帳號等個人身分資料；統計資料不含餐點與店家名稱。</p>
        <p>Google 會使用 cookie 辨識瀏覽器，並可能看到你的 IP 位址。</p>
      </InfoCard>
      <InfoCard heading="第三方服務">
        <p>地圖圖磚來自 OpenStreetMap，字型來自 Google Fonts，使用統計來自 Google Analytics。</p>
        <p>載入時，對方可能看到你的 IP 位址。</p>
      </InfoCard>
    </StaticPage>
  );
}
