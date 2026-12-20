import {findArea} from '@/data/areas';
import type {FoodView,SearchParams} from '@/types';
import {search,hash32,type FoodBase} from './filter';
import {DEFAULT_PARAMS} from './params';
import {eligible,offsetDay,storeKey,type Skips} from './meal-picks';
import type {Log} from '../storage/meal-book';

export const tastes={mix:'飯麵都好',rice:'想吃飯',noodle:'想吃麵'};
export type Answers={edition?:string;start:string;area:string;taste:keyof typeof tastes;budget:number;dist:number;kcal?:number};
export type Plan=Answers & {picks:{day:string;id:string}[]};
export const endOf=(start:string)=>offsetDay(start,6);
export function currentPlan(p:Plan|undefined,day:string):p is Plan{
  return !!p&&!!findArea(p.area)&&Object.hasOwn(tastes,p.taste)&&Array.isArray(p.picks)&&
    /^\d{4}-\d{2}-\d{2}$/.test(p.start)&&Number.isFinite(Date.parse(p.start))&&p.start<=day&&day<=endOf(p.start);
}
export function lunchParams(a:Answers):SearchParams{
  const c=findArea(a.area)!;
  return {...DEFAULT_PARAMS,lat:c.lat,lng:c.lng,cat:'不限',dist:a.dist,budget:Math.min(2000,a.budget),
    sides:false,multi:false,kcal:a.kcal,slot:'lunch'};
}
export function flavor(name:string){
  if(/麵|烏龍|河粉|米粉|拉麺|粄條|米線|冬粉/.test(name))return 'noodle';
  if(/飯|丼|便當|餐盒|咖哩/.test(name))return 'rice';
  return 'other';
}
export function weeklyPools(index:FoodBase[],a:Answers,skips:Skips){
  const p=lunchParams(a);
  const rows=search(index,p,a.start).filter(v=>!v.restaurant.is_test_data&&v.food.price>0&&
    (a.taste==='mix'?flavor(v.food.name)!=='other'||/定食|套餐|鍋物/.test(v.food.name):a.taste===flavor(v.food.name)));
  return Array.from({length:7},(_,i)=>{
    const day=offsetDay(a.start,i);
    return {day,rows:eligible(rows,p,day,skips)};
  });
}
type Pools=ReturnType<typeof weeklyPools>;
export function planWeek(pools:Pools,a:Answers,logs:Log[]=[],favs:string[]=[]):Plan{
  const recent=new Set(logs.filter(x=>x.day>=offsetDay(a.start,-6)&&x.day<=a.start).map(x=>x.foodId??x.k));
  const liked=new Set(favs);
  const picks:Plan['picks']=[];
  const used=new Set<string>(), shops=new Map<string,number>();
  let prev='',last='',left=a.budget;
  const minimum=pools.map(s=>s.rows.reduce((n,v)=>Math.min(n,v.food.price),Infinity));
  // Reserve the cheapest available option for subsequent days before ranking variety.
  for(const [i,{day,rows}] of pools.entries()){
    const min=minimum[i];
    if(min>left)continue;
    let spare=left-min,count=1;
    for(const cost of minimum.slice(i+1).sort((x,y)=>x-y)){
      if(cost<=spare){spare-=cost;count++}
    }
    const score=(v:FoodView)=>{
      const shop=storeKey(v.restaurant);
      return Number(used.has(v.food.name))*1000+Number(shop===prev)*200+(shops.get(shop)??0)*25+
        Number(flavor(v.food.name)===last)*14+Math.abs(left/count-v.food.price)*0.05+
        Number(recent.has(v.food.id))*18-Number(liked.has(v.food.id))*6+
        hash32((a.edition??'')+day+v.food.id)%11;
    };
    const v=rows.filter(x=>x.food.price<=min+spare).sort((x,y)=>score(x)-score(y))[0];
    if(!v)continue;
    picks.push({day,id:v.food.id});
    left-=v.food.price;used.add(v.food.name);prev=storeKey(v.restaurant);last=flavor(v.food.name);
    shops.set(prev,(shops.get(prev)??0)+1);
  }
  return {...a,picks};
}
// A plan is a list of references. Never silently substitute dishes on reload.
export function resolveWeek(pools:Pools,plan:Plan){
  let left=plan.budget;
  return pools.map(({day,rows})=>{
    const id=plan.picks.find(p=>p.day===day)?.id;
    const v=rows.find(x=>x.food.id===id&&x.food.price<=left);
    if(v)left-=v.food.price;
    return {day,v};
  });
}
export function sameMeal(x:Log,v:FoodBase){
  if(x.foodId)return x.foodId===v.food.id&&(!x.storeId||x.storeId===v.restaurant.id);
  return x.k===v.food.id||!!(x.shop&&x.n===v.food.name&&x.shop===v.restaurant.name);
}
export function sourceDish(x:Log,index:FoodBase[]){
  const matches=index.filter(v=>sameMeal(x,v));
  return matches.length===1?matches[0]:undefined;
}
export function menuSuggestions(rows:FoodView[],q:string,logs:Log[],favs:string[],recent:string[],planned?:string){
  const tokens=q.trim().normalize('NFKC').toLowerCase().split(/\s+/);
  const prior=logs.slice(0,30);
  const list=rows.filter(v=>{
    const text=(v.restaurant.name+' '+v.food.name).normalize('NFKC').toLowerCase();
    return v.food.is_available&&!v.restaurant.is_test_data&&tokens.every(t=>text.includes(t));
  }).map(v=>{
    const id=v.food.id;
    const last=prior.findIndex(x=>sameMeal(x,v));
    const seen=recent.indexOf(id);
    const rank=id===planned?0:seen>=0?1+seen:last>=0?20+last:favs.includes(id)?60:100;
    return {v,rank,label:id===planned?'今日安排':seen>=0?'剛看過':last>=0?'吃過':favs.includes(id)?'收藏':''};
  });
  return list.sort((a,b)=>a.rank-b.rank||Number(b.v.food.name===q)-Number(a.v.food.name===q)||a.v.distanceM-b.v.distanceM);
}
