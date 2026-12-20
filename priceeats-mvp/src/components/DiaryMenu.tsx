'use client';

import {useMemo,useState} from 'react';
import {findArea} from '@/data/areas';
import {mealCenter} from '@/lib/energy-area';
import {menuSuggestions,sourceDish,currentPlan} from '@/lib/search/weekly';
import {shopTitle,pendingReason} from '@/lib/search/menu-review';
import {DEFAULT_PARAMS,buildQuery} from '@/lib/search/params';
import {QuickLog,type Meals,type LogSlot} from './MealFlow';
import {AreaSelect,useMenu} from './LocalMenu';
import type {FoodView,SearchParams} from '@/types';
import type {Log} from '@/lib/storage/meal-book';
import type {Repository} from '@/repositories';
import {energyText} from '@/lib/search/meal-energy';

export function menuUrl(id:string,area:string,menuPrice:number,dist=1500){
  const c=findArea(area)!;
  return '/'+buildQuery({view:'results',food:id,params:{...DEFAULT_PARAMS,budget:Math.min(2000,Math.max(1,menuPrice)),lat:c.lat,lng:c.lng,dist}});
}
export function mapUrl(shop:string,address:string){
  return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(shop+' '+address);
}
export function Origin({x,repo,area}:{x:Log;repo:Repository;area:string}){
  const {index,waiting}=useMenu(repo,area,1500);
  const v=index&&sourceDish(x,index);
  const address=v?.restaurant.address||x.address;
  const shop=v?.restaurant.name||x.shop;
  return <div className="origin">
    <h2>{x.n}</h2>
    {shop&&<p>{shopTitle(shop)}</p>}
    {shop&&address&&<a href={mapUrl(shop,address)} target="_blank" rel="noreferrer">{address} ↗</a>}
    {waiting|| (v?<a className="source-link" href={menuUrl(v.food.id,area,v.food.price)} target="_blank" rel="noreferrer">
      查看原餐點 · 菜單 {v.food.price} 元 ↗</a>:<small>查不到相符的原菜單，已保留你的紀錄。</small>)}
  </div>
}
function nowSlot():LogSlot{
  const h=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
  return h<10?'breakfast':h<15?'lunch':h<21?'dinner':'snack';
}
export type DiaryContext={repo:Repository;params:SearchParams;recent:string[];favs:string[]};
export function DiaryMenu({meals,day,repo,params,recent,favs,close,manual}:DiaryContext&{
  meals:Meals;day:string;close:()=>void;manual:(slot:string)=>void
}){
  const {plan,logs}=meals.book;
  const scheduled=currentPlan(plan,day)?plan.picks.find(x=>x.day===day)?.id:undefined;
  const pick=logs.some(x=>x.day===day&&x.foodId===scheduled)?undefined:scheduled;
  const [area,choose]=useState((pick&&plan?.area)||mealCenter(params).center.slug);
  const {rows,waiting}=useMenu(repo,area,1500);
  const [q,query]=useState('');
  const [limit,more]=useState(3);
  const [chosen,select]=useState<FoodView>();
  const list=useMemo(()=>menuSuggestions(rows??[],q,logs,favs,recent,pick),[rows,q,logs,favs,recent,pick]);
  const slot=pick&&chosen?.food.id===pick?'lunch':nowSlot();
  if(chosen)return <QuickLog v={chosen} meals={meals} day={day} slot={slot} onDiary={close} onCancel={()=>select(undefined)} cancelLabel="回到餐點清單"/>;
  return <section className="journal picker">
    <div className="journal-row"><button onClick={close}>返回日誌</button><small>{day}</small></div>
    <h1>這餐吃了什麼？</h1>
    <div className="menu-search">
      <AreaSelect value={area} onChange={a=>{choose(a);more(3)}}/>
      <input aria-label="搜尋店名或餐點" type="search" value={q} onChange={e=>{query(e.target.value);more(3)}} placeholder="搜尋店名或餐點"/>
    </div>
    {waiting||<>
      <small>{q?'找到 '+list.length+' 道':list.some(x=>x.label)?'常用與近期餐點':'附近菜單'}　·　{findArea(area)?.name} 1.5 公里內</small>
      {list.slice(0,limit).map(({v,label})=><button className="pick-row" key={v.food.id} onClick={()=>select(v)}>
        <span>{label&&<em>{label}</em>}<strong>{v.food.name}</strong>
          <small>{shopTitle(v.restaurant.name)}</small>
          <small>{pendingReason(v.restaurant.name,v.food.name)?'櫃位與價格待核對':energyText(v)}</small>
        </span><b>{v.food.price} 元</b>
      </button>)}
      {limit<list.length&&<button onClick={()=>more(limit+3)}>再看 3 道</button>}
    </>}
    <footer><button onClick={()=>manual(({breakfast:'早餐',lunch:'午餐',dinner:'晚餐',snack:'點心'})[slot])}>找不到？只填餐名也能記</button></footer>
  </section>
}
