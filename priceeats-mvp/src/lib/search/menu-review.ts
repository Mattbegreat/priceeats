// Only apply reviewed exceptions to the original dish and store. Keep source records intact.
export function review(shop: string, dish: string): [boolean, string] | undefined {
  const n = dish.normalize('NFKC').replace(/\s/g, '');
  if (/兒童|小朋友|孩童|幼兒|小孩價|敬老票|入場費|身高\d|^成人票/.test(n)) return [true, '限身分或票價'];
  if (/加購|^加點|^加價|^升級|^更換|^換購|^另加|^加一份/.test(n)) return [true, '需另購主餐'];
  if (/湯\((河粉|生麵|米粉|米線|公仔麵|意粉|烏龍麵)\)$/.test(n)) return [false, '附主食的湯麵'];
  if (/套餐|定食|組合餐/.test(n)) return;
  if (/單片|單貫|^純?烤生?吐司$|^(?:奶油|香蒜|花生|巧克力|草莓|奶酥)?(?:薄片|厚片)(?:\(.*\))?$|^(?:咖椰生吐司|冰淇淋菠蘿|香蒜麵包|咖哩可樂餅)$/.test(n)) return [true, '單片或點心'];
  if (/^(?:冬粉|蒸煮麵|王子麵|白飯|油麵|科學麵)(?:\((?:單點|一份|一包|小|大)\))?$/.test(n) ||
      (/滷味|火鍋|涮涮|麻辣燙/.test(shop) && /^(?:烏龍麵|意麵|拉麵|寬粉|米粉|粿條)$/.test(n))) return [true, '單點主食'];
  if (/魷魚圈|茄串$|^今日時蔬$|^清炒(?:高麗菜|空心菜)|^燙時蔬$|^炸豆腐$/.test(n) && !/飯|麵|堡|餅|丼/.test(n)) return [true, '配菜'];
}
export const small = (n:string) => /小份|迷你|小碗|[（(]小[）)]/.test(n);
export const shopTitle = (name:string) =>
  name.replace(/\s*[|｜/]\s*(?:美食|南港區早午餐|吃到飽|推薦|必吃|人氣|台北美食).*/,'').trim() || name;

export const b2 = '台鐵便當 南港站（台鐵夢工場）';
const pending = new Map([
  ['雞腿便當','35 與 2065 分處、價錢與規格不同'],
  ['排骨經典便當','1185 非七堵 1345'],
  ['植物肉蔬食便當（蛋素）','1285 非七堵 2285'],
  ['蔥油鹹水雞便當','1565 的 1080 大卡未證實適用此櫃'],
  ['五行素便當（紫米飯）','1566 舊商品未確認版本'],
  ['控肉便當','1084 尚缺櫃位對版證據'],
  ['醬燒雞丁便當','3919 尚缺櫃位對版證據'],
  ['鮭魚便當','2127 舊商品未確認版本'],
  ['懷舊排骨菜飯','未取得櫃位商品編號'],
]);
export function pendingReason(shop:string, name:string) {
  if (shop === b2) return pending.get(name) ?? '新增品項待核分處、編號及規格';
  if (shop === '台鐵便當-南港車站' && name === '梅鰻素宴') return '另一筆店點，櫃位及品項待查';
}
export function unreliable(name:string, e:{low:number; high:number; brand?:boolean}) {
  return !e.brand && (e.high-e.low>800 || (/薄片|單片/.test(name) && e.high>=700)
    || (/丼|雙主餐|便當/.test(name) && e.high<=200));
}
