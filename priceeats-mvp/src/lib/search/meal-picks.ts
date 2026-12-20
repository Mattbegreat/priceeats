import type { FoodView, Restaurant, SearchParams } from '@/types';
import { hash32 } from './filter';
import { isSideDish } from './side-dish';
import { isMultiServing } from './multi-serving';
import { pendingReason, small } from './menu-review';
import { withinEnergy } from './meal-energy';
import { mealCenter } from '../energy-area';

export const slots = {breakfast:'早餐 08:00',lunch:'午餐 12:00',dinner:'晚餐 18:00'};
export const moods = {full:'想吃飽',soup:'想喝湯',light:'想清爽'};
export type Slot = keyof typeof slots;
export type Mood = keyof typeof moods;
export type Skips = Record<string,{name:string; until:string}>;
type Window = [number,number];
type Schedule = {name:string; url:string; regular:Window[]; sat?:Window[]; sun?:Window[]; closed?:string[]};
export const checked = '2026-12-20';
// Conservative windows common to all listed days. Source is branch-specific, never a brand default.
export const hours: Record<string,Schedule> = {
 'b5094fd4-440e-4c71-86ed-3a1ac09c2fbf':{name:'SUKIYA すき家 南港車站店',url:'https://www.citylink.tw/?p=10721',regular:[[660,1290]]},
 '9099ebc9-cf40-47e8-84c8-838cd8c86557':{name:'くら寿司 藏壽司 南港CITYLINK店',url:'https://www.citylink.tw/?p=11978',regular:[[660,1290]]},
 '0d63bb16-b3cd-491c-befc-0390deb5db5e':{name:'点爭鮮 CITYLINK南港店',url:'https://www.sushiexpress.com.tw/location',regular:[[660,1260]]},
 'c9333d2d-ab76-4f0c-9541-a6e420c434a8':{name:'泰美利',url:'https://friendlystore.taipei/store/tw/pg1/4/company/8297',regular:[[690,1230]]},
 'd5ced8ef-8543-47e4-8293-0f0e3c2072e0':{name:'天天烤肉飯（南港店）',url:'https://tian-tian-bento.com/',regular:[[540,810],[960,1170]],sat:[[600,780]],sun:[]},
 '120b6ae3-6f9a-47e7-8fd8-950607365021':{name:'丸亀製麵 Citylink松山店 烏龍麵餐廳',url:'https://www.citylink.tw/songshan/?p=8452',regular:[[660,1290]]},
 'e182d032-e508-4366-bb31-9d1fda6b3272':{name:'すき家 SUKIYA 忠孝復興店',url:'https://www.sukiya-jp.com.tw/shoplist/index.html',regular:[[540,1290]]},
 '9cbf0451-19db-4bf4-8a77-7b19544cb02c':{name:'雞湯大叔 內湖店',url:'https://www.opentable.com.tw/restaurant/profile/181631',regular:[[690,1440]]},
};
export function offsetDay(day:string,n:number){
  const dt=new Date(day+'T00:00:00Z');
  dt.setUTCDate(dt.getUTCDate()+n);
  return dt.toISOString().slice(0,10);
}
export function covers(h:Schedule,day:string,slot:Slot) {
  const d=new Date(day+'T00:00:00Z').getUTCDay();
  if (!Number.isInteger(d) || day<checked || day>=offsetDay(checked,45) ||
    ['2026-12-25','2027-01-01'].includes(day) || h.closed?.includes(day)) return false;
  const time={breakfast:480,lunch:720,dinner:1080}[slot];
  const windows=(d===0?h.sun:d===6?h.sat:undefined)??h.regular;
  return windows.some(([a,b])=>a<=time && time+30<=b);
}
export function schedule(r:Restaurant){
  const h=hours[r.id];
  return h?.name===r.name?h:undefined;
}
export function atSlot(r:Restaurant,day:string,slot:Slot){
  const h=schedule(r);
  return !!h && covers(h,day,slot);
}
export function storeKey(r:Restaurant){
  // Address equality alone is insufficient inside a mall. Only trust a shared place id or row id.
  return r.google_place_id ? 'place:'+r.google_place_id : 'id:'+r.id;
}
export function matchesMood(v:FoodView,mood?:Mood){
  if(!mood)return true;
  return {full:/便當|餐盒|雙主|大碗|大份|套餐|定食|丼/,soup:/湯|羹|拉麵|鍋燒|火鍋|湯餃/,light:/清蒸|清燉|舒肥|涼麵|蔬食|時蔬|沙拉|水煮/}[mood].test(v.food.name);
}
export function mainDish(v:FoodView) {
  return !isSideDish(v)&&!isMultiServing(v)&&!small(v.food.name)&&!pendingReason(v.restaurant.name,v.food.name);
}
// Always start with search() output, including tags, radius and price checks.
export function eligible(rows:FoodView[],p:SearchParams,day:string,skips:Skips){
  const area=mealCenter(p).center.slug;
  return rows.filter(v=>{
    const {food:f,restaurant:r}=v;
    if(!f.is_available||f.price>p.budget||v.distanceM>p.dist||skips[storeKey(r)]?.until>day||
      !atSlot(r,day,p.slot??'lunch') || !mainDish(v) || !withinEnergy(v,p.kcal) || !matchesMood(v,p.mood)) return false;
    if(p.cat!=='不限'&&p.cat!==v.categoryName&&!v.tagNames.includes(p.cat))return false;
    if(/限定|宵夜|深夜|平日|假日|早餐|午餐|晚餐|星期|週[一二三四五六日]/.test(f.name))return false;
    return mealCenter({lat:r.latitude,lng:r.longitude}).center.slug===area;
  });
}
export function pick(rows:FoodView[],seed:string,prev:FoodView[]=[]){
  const stores=new Set(prev.map(v=>storeKey(v.restaurant)));
  const dishKey=(v:FoodView)=>storeKey(v.restaurant)+'|'+v.food.name.normalize('NFKC').trim();
  const old=new Set(prev.map(dishKey));
  const result:FoodView[]=[];
  const ranked=rows.map(v=>({v,h:hash32(seed+'|'+v.food.id)})).sort((a,b)=>a.h-b.h);
  for(let i=0;i<3;i++){
    let best:FoodView|undefined,score=-1;
    for(const {v} of ranked){
      const key=storeKey(v.restaurant);
      if(result.some(a=>storeKey(a.restaurant)===key))continue;
      const s=Number(!stores.has(key))*4+Number(!old.has(dishKey(v)))*2+Number(!result.some(a=>a.categoryName===v.categoryName));
      if(s>score){best=v;score=s}
    }
    if(best)result.push(best);
  }
  return result;
}
export function alternatives(pool:FoodView[],v:FoodView){
  const n=v.food.name;
  const veg=/純素|全素|vegan/i.test(n)?/純素|全素|vegan/i:/素食|蔬食|植物肉/.test(n)?/素食|蔬食|植物肉/:/無肉/.test(n)?/素食|蔬食|植物肉|無肉/:null;
  const other=pool.filter(b=>b.food.id!==v.food.id&&b.food.price<=v.food.price&&(!veg||veg.test(b.food.name)));
  const same=(b:FoodView)=>storeKey(b.restaurant)===storeKey(v.restaurant);
  const seen=new Set([n]);
  const here=other.filter(b=>same(b)&&!seen.has(b.food.name)&&seen.add(b.food.name)).slice(0,2);
  const near=other.filter(b=>!same(b)).sort((a,b)=>a.distanceM-b.distanceM).slice(0,1);
  return [...here,...near];
}
