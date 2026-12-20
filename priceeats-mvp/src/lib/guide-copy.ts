// The only information sent to the writer is a short sequence of broad food types.
export const topics=['飯','麵','咖哩','烏龍麵','拉麵','丼飯','餐盒','鍋物','套餐'] as const;
export function topic(name:string):typeof topics[number]{
  if(/咖哩/.test(name))return '咖哩';
  if(/烏龍/.test(name))return '烏龍麵';
  if(/拉麵|拉麺/.test(name))return '拉麵';
  if(/麵|米粉|米線|河粉|粄條|冬粉/.test(name))return '麵';
  if(/丼/.test(name))return '丼飯';
  if(/便當|餐盒/.test(name))return '餐盒';
  if(/飯/.test(name))return '飯';
  return /鍋/.test(name)?'鍋物':'套餐';
}
// Keep generated prose separate from verified details and personal notes.
export function validCopy(value:unknown):value is string{
  return typeof value==='string'&&/^[\u3400-\u9fff，。、？！「」]{22,120}[。？！]$/u.test(value)&&
    !/我|親訪|吃過|到訪|必吃|保證|推薦|店|路口|地址|位於|小時|分鐘|元|價格|便宜|折扣|營業|打烊|公尺|公里|熱量|大卡|營養|健康|減肥|醫|過敏|排隊|排名|招牌|限量|連結|網址|電話/.test(value);
}

// Apply this to cached introductions too. The journal has no public comments.
export function journalIntro(value:unknown):string|undefined{
  if(!validCopy(value))return;
  const social=/留言|按讚|追蹤|訂閱|評論區|下方|點擊|點選|點讚|私訊|回覆|轉發|打卡/;
  if(!social.test(value))return value;
  const sentences=value.match(/[^。？！]+[。？！]/gu)??[];
  const kept=sentences.filter(s=>!social.test(s)).join('');
  if(!validCopy(kept))return;
  const result=kept+'吃完這餐，哪個細節值得寫進你的美食週記？';
  return validCopy(result)?result:kept;
}
