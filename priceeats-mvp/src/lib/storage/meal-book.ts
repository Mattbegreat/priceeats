import type {Plan} from '../search/weekly';
import {offsetDay,slots,type Skips,type Slot} from '../search/meal-picks';
import {mealEnergy,energyText} from '../search/meal-energy';
import {pilot} from '../energy';
import {mealCenter} from '../energy-area';
import type {FoodView} from '@/types';

export const key='pe-meal-budget-v1';
export type Log={id:string;wouldEatAgain?:boolean;day:string;n:string;p:number|null;shop?:string;slot:string;
  foodId?:string;storeId?:string;address?:string;menuPrice?:number;area?:string;
  k?:string;lo?:number;hi?:number;actual?:number;unknown?:boolean;mode?:string;portionNote?:string;
  portion?:number|null;rice?:boolean;egg?:boolean;drink?:number};
export type Book={fav:string[];logs:Log[];goal:{cash:number;heat:number};area:string;
  plan?:Plan;quizUntil?:string;weekly?:number;skips?:Skips;menuArea?:Record<string,string>};
export const emptyBook=():Book=>({fav:[],logs:[],goal:{cash:0,heat:0},area:'南港'});
export function loadBook(storage: Pick<Storage,'getItem'>=window.localStorage):Book{
  const raw=storage.getItem(key);
  if(raw===null)return emptyBook();
  const b=JSON.parse(raw);
  if((b?.weekly!==undefined&&(!Number.isInteger(b.weekly)||b.weekly<0||b.weekly>100000))||
    !Array.isArray(b?.logs)||!Array.isArray(b.fav)||!b.goal||b.logs.some((x:Log)=>!x||typeof x.day!=='string'||
    typeof x.n!=='string'||typeof x.id!=='string'||(x.p!=null&&!Number.isSafeInteger(x.p)))|| (b.skips && Object.values(b.skips).some(x=>!x||
      typeof (x as Skips[string]).name!=='string'||typeof (x as Skips[string]).until!=='string'))) throw Error('格式異常');
  return b;
}
export function changeBook(fn:(b:Book)=>void,storage:Pick<Storage,'getItem'|'setItem'>=window.localStorage){
  const current=loadBook(storage);
  fn(current);
  storage.setItem(key,JSON.stringify(current));
  return current;
}
export function amount(s:string){
  if(!s.trim())return null;
  const n=Number(s);
  if(!/^\d+$/.test(s)||n>100000)throw Error('請填 0 到 100,000 的整數');
  return n;
}
export function week(b:Book,day:string){
  const from=offsetDay(day,-((new Date(day+'T00:00Z').getUTCDay()+6)%7));
  const end=offsetDay(from,6);
  const logs=b.logs.filter(x=>x.day>=from&&x.day<=end);
  const cash=logs.filter(x=>Number.isSafeInteger(x.p)&&Number(x.p)>=0);
  const spent=cash.reduce((a,x)=>a+(x.p??0),0);
  const limit=b.weekly??600;
  return {from,end,logs,spent,limit,missing:logs.length-cash.length,left:limit-spent};
}
export function record(b:Book,v:FoodView,day:string,slot:Slot|'snack',portion:string,paid:string,id:string){
  const {food:f,restaurant:r}=v;
  const e=mealEnergy(v);
  const known=portion==='整份'&&!!energyText(v);
  const k=pilot(r.name,f.name)?.k??f.id;
  const area=mealCenter({lat:r.latitude,lng:r.longitude}).center.slug;
  const entry={id,k,foodId:f.id,storeId:r.id,address:r.address,menuPrice:f.price,area,
    shop:r.name,n:f.name,day,slot:slot==='snack'?'點心':slots[slot].split(' ')[0],p:amount(paid),
    lo:known?e.low:0,hi:known?e.high:0,unknown:!known,portion:portion==='整份'?1:null,portionNote:portion,
    mode:known?(e.brand?'品牌標示':'估算'):'熱量待補',rice:false,egg:false,drink:0,actual:0};
  b.menuArea={...b.menuArea,[k]:area};
  b.logs.unshift(entry);
}
export function undo(b:Book,id:string){b.logs=b.logs.filter(x=>x.id!==id)}
