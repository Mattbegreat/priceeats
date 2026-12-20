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
