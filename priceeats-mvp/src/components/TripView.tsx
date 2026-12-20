'use client';

import {useMemo,useState} from 'react';
import Image from 'next/image';
import {RefreshCw,NotebookPen} from 'lucide-react';
import {walkMinutes} from '@/lib/geo/walk';
import {dayTrips,tripParams} from '@/lib/search/day-trip';
import {schedule,checked,offsetDay} from '@/lib/search/meal-picks';
import {shopTitle} from '@/lib/search/menu-review';
import type {FoodBase} from '@/lib/search/filter';
import type {FoodView,SearchParams} from '@/types';
import {QuickLog,source,type Meals} from './MealFlow';

type Actions={meals:Meals;onDiary:()=>void};
function Stop({v,slot,meals,onDiary,day}:{v:FoodView;slot:'lunch'|'dinner';day:string}&Actions){
  const [logging,log]=useState(false);
  const {restaurant:r,food:f}=v;
  const map='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(r.name+' '+r.address)+
    (r.google_place_id?'&query_place_id='+encodeURIComponent(r.google_place_id):'');
  const noon=slot==='lunch';
  return <>
    <p>{noon?'先從車站往':'散步回來，晚餐換到'} <a href={map} target="_blank" rel="noreferrer">{shopTitle(r.name)}</a>，
      {noon?'找找菜單上的':'這回可以點'}<strong>{f.name}（{f.price} 元）</strong>。
      {noon?'如果同桌有人想加點，先問這個價錢包含哪些配菜，再決定要不要多叫一份來分。':'如果要趕車，先問候位和出餐要多久。從座位回到月台，還得留一段時間走路、找車次和進站。'}</p>
    <small>從南港車站估步行 {walkMinutes(v.distanceM)} 分 · <a href={schedule(r)?.url} target="_blank" rel="noreferrer">核對{noon?'午餐':'晚餐'}時段 ↗</a><br/>{source(v)}</small>
    {day===meals.day&&(logging?<QuickLog meals={meals} v={v} slot={slot} onCancel={()=>log(false)} onDiary={onDiary}/>:
      <button type="button" className="trip-log" onClick={()=>log(true)}><NotebookPen size={16}/> 吃過了，記{noon?'午餐':'晚餐'}</button>)}
  </>
}
export function TripView({meals,index,onDiary,onFind}:Actions&{index:FoodBase[];onFind:(p:SearchParams)=>void}){
  const [plan,setPlan]=useState({date:'',budget:300,dist:500});
  const [editing,edit]=useState(false);
  const [variant,change]=useState(0);
  const {budget,dist}=plan;
  const day=plan.date>meals.day?plan.date:meals.day;
  const routes=useMemo(()=>dayTrips(index,day,budget,dist,meals.book.skips??{}),[index,day,budget,dist,meals.book.skips]);
  const route=routes[variant%routes.length];
  const actions={day,meals,onDiary};
  const last=offsetDay(checked,44);
  return <article className="journal trip">
    <div className="journal-row"><strong className="trip-kicker">一日美食旅行誌　01</strong>
      <button onClick={()=>edit(!editing)} aria-expanded={editing}>{editing?'收起條件':'調整行程'}</button>
    </div>
    {editing&&<form className="journal-form" onSubmit={e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      setPlan({date:String(data.get('day')),budget:Number(data.get('budget')),dist:Number(data.get('dist'))});
      change(0);edit(false);
    }}>
      <label>出發日期<input type="date" required name="day" defaultValue={day} min={meals.day} max={last>=meals.day?last:meals.day}/></label>
      <div className="journal-cols">
        <label>兩餐上限（元）<input type="number" required inputMode="numeric" name="budget" min="1" max="2000" defaultValue={budget}/></label>
        <label>離車站距離<select name="dist" defaultValue={dist}>{[300,500,1000].map(d=><option value={d} key={d}>{d} 公尺內</option>)}</select></label>
      </div>
      <button type="submit" className="journal-primary">重新安排午餐和晚餐</button>
    </form>}
    <h1>南港車站出發，<br/>到瓶蓋工廠走一圈</h1>
    <div className="trip-meta">{day}　·　車站周邊 {dist} 公尺內　·　兩餐上限 {budget} 元</div>
    {route?<div className="journal-row trip-cost" aria-live="polite">
      <span>午晚餐約 <b>{route.total} 元</b>，餘 {budget-route.total} 元</span>
      {routes.length>1&&<button onClick={()=>change(variant+1)}><RefreshCw size={15}/> 換兩餐</button>}
    </div>:<div className="journal-summary" role="status">這組條件找不到兩家餐期都已核對的主餐。{day>last?'營業時間資料待更新。':'可調整日期、兩餐上限或距離。'}散步路線仍可閱讀。</div>}
    <figure>
      <Image src="/nangang-station.jpg" alt="南港車站地下二樓大廳" width={867} height={650} unoptimized priority/>
      <figcaption>南港車站 B2　攝影 <a href="https://commons.wikimedia.org/wiki/File:Nangang_Station_Basement_View_202001.jpg">Wpcpey</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · 縮放</figcaption>
    </figure>
    <p>平常在南港換車，目光大多跟著箭頭走。今天把午餐和晚餐都留在車站附近，中間空出一個下午，去看看幾條街之外，一座老工廠怎麼留住這一帶的記憶。</p>
    <p>先在大廳找一塊看得懂的指標，拍下出口編號。要是和朋友分頭逛，約好晚一點回來碰面的地方。只說「車站樓下」，很可能兩個人都到了，還在電話裡互相描述眼前的店招。</p>
    <h2>12:00　先吃午餐，再過街</h2>
    {route?<Stop key={day+route.lunch.food.id} {...actions} slot="lunch" v={route.lunch}/>:<p>先在車站附近看一輪菜單，確認營業時間和份量，預留晚餐的餐費再點餐。</p>}
    <h2>14:00　找一扇老窗</h2>
    <p>從車站打開<a href="https://www.google.com/maps/search/?api=1&query=瓶蓋工廠台北製造所" target="_blank" rel="noreferrer">瓶蓋工廠台北製造所的地圖</a>，先確認今天開放的入口、展覽和票價。若只想散步，就沿著開放的公共動線，挑一扇窗作為今天的拍照題目。</p>
    <p>先退到能把屋頂拍進去的位置，留意一排窗框如何把牆面分成幾段。接著走近一點，只拍一個轉角、一處接縫，或一塊反著天光的玻璃。把兩張照片並排，猜猜從前在這裡工作的人，抬起頭會看見什麼。</p>
    <p>遇到下雨或休館，就把散步的範圍縮回南港車站和 CITYLINK。找一處能坐下的地方，翻翻剛才拍的照片。若要替這趟小旅行寄出一張明信片，你會選人來人往的大廳，還是只容得下一片天空的窗格？</p>
    <h2>18:00　回車站吃晚餐</h2>
    {route&&<>
      <p>中午若照菜單價花了 {route.lunch.food.price} 元，晚餐還能用 {budget-route.lunch.food.price} 元。下午若買了飲料，也想算在同一筆預算裡，記得先扣掉那一杯。</p>
      <Stop key={day+route.dinner.food.id} {...actions} slot="dinner" v={route.dinner}/>
    </>}
    <p>坐上回程的車，試著在手機裡替今天留下一行字。可以是下午那扇窗的顏色，也可以是下次想帶誰一起來吃飯。等到下回經過南港，翻到這一天的食物日誌，就知道當時點了什麼、花了多少錢。</p>
    <footer><small>餐費按建檔菜單估算，不含交通、門票及加點。步行時間按車站中心直線距離估算。一般餐期核對於 {checked}，臨時店休與售價以現場為準。行程不會自動記帳。</small>
      <button onClick={onDiary}>看我的食物日誌 ›</button>
      <button className="journal-primary" onClick={()=>onFind(tripParams(Math.max(1,Math.floor(budget/2)),dist))}>在南港找餐 · 每餐 {Math.max(1,Math.floor(budget/2))} 元內</button>
    </footer>
  </article>
}
