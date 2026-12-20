import {NANGANG_STATION} from '@/data/centers';
import {search,hash32,type FoodBase} from './filter';
import {eligible,storeKey,type Skips} from './meal-picks';
import {DEFAULT_PARAMS} from './params';
import type {FoodView,SearchParams} from '@/types';

export function tripParams(budget:number,dist:number):SearchParams{
  return {...DEFAULT_PARAMS,lat:NANGANG_STATION.lat,lng:NANGANG_STATION.lng,budget,dist,sides:false,multi:false};
}
export type Route={lunch:FoodView;dinner:FoodView;total:number};
export function dayTrips(index:FoodBase[],day:string,budget:number,dist:number,skips:Skips){
  const p=tripParams(budget,dist);
  const rows=search(index,p,day).filter(x=>!x.restaurant.is_test_data&&x.food.price>0&&
    /飯|麵|丼|定食|套餐|咖哩|便當|餐盒|河粉|烏龍|鍋物/.test(x.food.name));
  const lunches=eligible(rows,{...p,slot:'lunch'},day,skips);
  const dinners=eligible(rows,{...p,slot:'dinner'},day,skips);
  const routes:Route[]=[];
  // Keep one complete itinerary per ordered pair of stores, never two single dishes over budget.
  for(const lunch of lunches){
    for(const dinner of dinners){
      if(storeKey(lunch.restaurant)===storeKey(dinner.restaurant)||lunch.food.name===dinner.food.name)continue;
      const total=lunch.food.price+dinner.food.price;
      if(total<=budget)routes.push({lunch,dinner,total});
    }
  }
  const score=(r:Route)=>Number(r.lunch.categoryName===r.dinner.categoryName)*budget+
    Math.abs(r.lunch.food.price-r.dinner.food.price)*0.25+r.total*0.1+
    (hash32(day+r.lunch.food.id+r.dinner.food.id)%40);
  const seen=new Set<string>();
  return routes.map(r=>({r,rank:score(r)})).sort((a,b)=>a.rank-b.rank).filter(({r})=>{
    const key=storeKey(r.lunch.restaurant)+'|'+storeKey(r.dinner.restaurant);
    if(seen.has(key))return false;
    seen.add(key);
    return true;
  }).map(x=>x.r);
}
