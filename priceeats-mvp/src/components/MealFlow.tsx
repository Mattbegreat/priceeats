'use client';

import {useEffect,useState} from 'react';
import {ChevronRight,RefreshCw} from 'lucide-react';
import {dailySeed} from '@/lib/search/filter';
import {energyText,mealEnergy} from '@/lib/search/meal-energy';
import {atSlot,checked,schedule,moods,pick,slots,storeKey,offsetDay,type Slot,type Mood} from '@/lib/search/meal-picks';
import {shopTitle,pendingReason} from '@/lib/search/menu-review';
import {changeBook,emptyBook,key,loadBook,week,record,amount,undo,type Book} from '@/lib/storage/meal-book';
import {walkMinutes} from '@/lib/geo/walk';
import {updatedLabel} from '@/lib/pricing/freshness';
import {track} from '@/lib/analytics';
import type {FoodView, SearchParams} from '@/types';

export function useMeals(){
  const [book,setBook]=useState(emptyBook);
  const [error,fail]=useState(false);
  const [day,setDay]=useState(()=>dailySeed());
  useEffect(()=>{
    function load(){
      setDay(dailySeed());
      try{setBook(loadBook());fail(false)}catch{fail(true)}
    }
    load();
    const storage=(e:StorageEvent)=>{if(e.key===key||!e.key)load()};
    const timer=setInterval(()=>setDay(dailySeed()),30000);
    window.addEventListener('storage',storage);
    window.addEventListener('focus',load);
    return ()=>{clearInterval(timer);window.removeEventListener('storage',storage);window.removeEventListener('focus',load)};
  },[]);
  function save(fn:(b:Book)=>void){
    try{setBook(changeBook(fn));fail(false);return true}catch{fail(true);return false}
  }
  return {book,day,error,save};
}
export type Meals=ReturnType<typeof useMeals>;
export function SkipShop({v,meals}:{v:FoodView;meals:Meals}){
  const k=storeKey(v.restaurant);
  const active=(meals.book.skips?.[k]?.until??'')>meals.day;
  return <button className="pe-hide" onClick={()=>meals.save(b=>{
    if(active&&b.skips)delete b.skips[k];
    else b.skips={...b.skips,[k]:{name:shopTitle(v.restaurant.name),until:offsetDay(meals.day,7)}};
  })}>{active?'已略過此店 · 復原':'最近吃過，略過 7 天'}</button>
}
const warning='無法存取本機紀錄，變更未儲存。請檢查瀏覽器儲存設定。';
export function mealStatus(v:FoodView,day:string,slot:Slot){
  if(pendingReason(v.restaurant.name,v.food.name))return '櫃位品項與價格待核對';
  if(!schedule(v.restaurant))return '餐期未核對';
  return atSlot(v.restaurant,day,slot)?'一般餐期已核對':'此餐期未確認';
}
export function source(v:FoodView){
  const date=v.verification?.verified_at;
  const month=date&&Number.isFinite(Date.parse(date))?updatedLabel(date,v.freshness):'待查';
  const kcal=energyText(v);
  return v.categoryName+' · '+(kcal?(mealEnergy(v).brand?'品牌標示 ':'')+kcal:'熱量待查')+' · 菜單 '+month;
}
function Balance({meals}:{meals:Meals}){
  const {book,day,save}=meals;
  const w=week(book,day);
  const [invalid,setInvalid]=useState(false);
  return <details className="pe-balance">
    <summary>本週{w.missing?'已知花費 '+w.spent+' 元 · '+w.missing+' 筆未填':
      (w.left<0?'超出 ':'剩 ')+Math.abs(w.left)+' 元'}<span>週預算 {w.limit} 元</span></summary>
    <p>{w.from.slice(5)} 至 {w.end.slice(5)} · 已知花費 {w.spent} 元</p>
    <form className="pe-line" onSubmit={e=>{
      e.preventDefault();
      try{
        const limit=amount(String(new FormData(e.currentTarget).get('weekly')));
        if(limit===null)throw Error();
        setInvalid(false);save(b=>{b.weekly=limit});
      }catch{setInvalid(true)}
    }}>
      <input aria-label="每週預算" name="weekly" inputMode="numeric" key={w.limit} defaultValue={w.limit}/>
      <button type="submit">更新週預算</button>
    </form>
    {invalid&&<p role="alert">請輸入 0 到 100,000 的整數</p>}
    {w.logs.map(x=><div className="pe-line" key={x.id}><span>{x.day.slice(5)} {x.slot} · {x.n}</span><b>{x.p==null?'未填':x.p+' 元'}</b></div>)}
    <a href="/budget/?tab=log">查看全部用餐紀錄 ↗</a>
  </details>
}
type SetParams=(p:Partial<SearchParams>)=>void;
export function MealPicks({pool,meals,params,onParams,onOpen,seed,accent,count}:{
  pool:FoodView[];meals:Meals;params:SearchParams;onParams:SetParams;onOpen:(id:string)=>void;seed:string;accent:string;count:number;
}){
  const {book,day,error,save}=meals;
  const hidden=Object.entries(book.skips??{}).filter(([,s])=>s.until>day);
  const [batch,setBatch]=useState<{seed:string;ids:string[];seq:number}>();
  const initial=pick(pool,seed);
  const restored=batch?.seed===seed?batch.ids.map(id=>pool.find(x=>x.food.id===id)).filter((x):x is FoodView=>!!x):[];
  const shown=restored.length===initial.length?restored:initial;
  const nextSeq=(batch?.seed===seed?batch.seq:0)+1;
  const next=pick(pool,seed+'|'+nextSeq,shown);
  const change=next.some(x=>!shown.some(y=>storeKey(x.restaurant)===storeKey(y.restaurant)&&x.food.name===y.food.name));
  const newStore=next.some(x=>!shown.some(y=>storeKey(x.restaurant)===storeKey(y.restaurant)));
  const slot=params.slot??'lunch';
  return <section className="pe-flow" style={{'--route':accent} as React.CSSProperties} aria-label="選餐">
    <div className="pe-tools">
      <select aria-label="餐期" value={slot} onChange={e=>onParams({slot:e.target.value as Slot})}>
        {Object.entries(slots).map(([k,v])=><option value={k} key={k}>{v}</option>)}
      </select>
      <select aria-label="用餐情境" value={params.mood??''} onChange={e=>onParams({mood:(e.target.value||undefined) as Mood|undefined})}>
        <option value="">口味不限</option>
        {Object.entries(moods).map(([k,v])=><option value={k} key={k}>{v}</option>)}
      </select>
      {!!hidden.length&&<details><summary>略過 {hidden.length} 家</summary>
        {hidden.map(([k,s])=><button type="button" key={k} onClick={()=>save(b=>{if(b.skips)delete b.skips[k]})}>{s.name} · {s.until.slice(5)} 到期 · 復原</button>)}
      </details>}
    </div>
    {error&&<p role="alert">{warning}</p>}
    {count>10&&<div className="pe-recs">
      {shown.length?<><div className="pe-line"><h2>先看這 {shown.length} 家</h2>
        {change&&<button className="pe-swap" onClick={()=>{setBatch({seed,ids:next.map(x=>x.food.id),seq:nextSeq});track('meal_shuffle')}}><RefreshCw size={15}/>換一批</button>}
      </div>
      <div className="pe-grid" aria-live="polite">{shown.map(v=><div className="pe-choice" key={v.food.id}>
        <button className="pe-line" onClick={()=>onOpen(v.food.id)}>
          <span><strong>{v.food.name}</strong><small>{shopTitle(v.restaurant.name)} · 約 {walkMinutes(v.distanceM)} 分</small></span>
          <b>${v.food.price} <ChevronRight size={16}/></b>
        </button>
        <details><summary>餐點與來源</summary><p>{source(v)}</p>
          <a href={schedule(v.restaurant)?.url} target="_blank" rel="noreferrer">{checked} 核對一般餐期 ↗</a>
          <SkipShop v={v} meals={meals}/>
        </details>
      </div>)}</div>
      <p>{!change?'目前沒有其他符合的主餐。':!newStore?'可換同店其他餐點。':''}依平常餐期，供應以現場為準。</p></>:
      <p>沒有符合條件且已核對{slots[slot].slice(0,2)}時段的店。下方仍可查一般菜單。</p>}
    </div>}
    {count>0&&count<=10&&!pool.length&&<p>這些菜單尚無可確認的{slots[slot].slice(0,2)}主餐，請向店家確認。</p>}
    <Balance meals={meals}/>
    {count>0&&<h2 className="pe-all">全部符合條件的菜單</h2>}
  </section>
}

export function QuickLog({v,meals,slot,onCancel,onDiary}:{onDiary:()=>void;v:FoodView;meals:Meals;slot:Slot;onCancel:()=>void}){
  const [portion,setPortion]=useState('整份');
  const [paid,setPaid]=useState('');
  const [id,setId]=useState('');
  const [invalid,setInvalid]=useState(false);
  const [undone,setUndone]=useState(false);
  const saved=meals.book.logs.find(x=>x.id===id);
  return <div className="pe-flow pe-log" role="region" aria-label="記一餐">
    <div className="pe-line"><h2>{v.food.name}</h2><button onClick={onCancel}>回餐點</button></div>
    <p>{shopTitle(v.restaurant.name)} · 今天{slots[slot].slice(0,2)}</p>
    {saved?<div role="status" className="pe-line"><strong>已記錄 · {saved.p===null?'實付未填':saved.p+' 元'}</strong>
      <button onClick={()=>{if(meals.save(b=>undo(b,id))){setId('');setUndone(true)}}}>撤銷本次</button></div>:
    <form onSubmit={e=>{
      e.preventDefault();
      try{amount(paid)}catch{setInvalid(true);return}
      const uuid=crypto.randomUUID();
      if(meals.save(b=>record(b,v,dailySeed(),slot,portion,paid,uuid))){setId(uuid);track('meal_logged')}
    }}>
      {undone&&<p role="status">已撤銷本次紀錄</p>}
      <label>份量<select value={portion} onChange={e=>setPortion(e.target.value)}>
        {['整份','有減飯或份量不同','不記份量'].map(n=><option key={n}>{n}</option>)}
      </select></label>
      <p>{portion==='整份'&&energyText(v)?source(v):'這份餐點不計熱量'}</p>
      <label>實付金額（元）<input autoFocus inputMode="numeric" value={paid} placeholder="可留空，表示未填" onChange={e=>{setPaid(e.target.value);setInvalid(false)}}/></label>
      {invalid&&<p role="alert">請填 0 到 100,000 的整數，或留空</p>}
      <button type="button" onClick={()=>{setPaid(String(v.food.price));setInvalid(false)}}>同菜單價 · {v.food.price} 元</button>
      <button type="submit" className="btn-ink w-full">儲存這一餐</button>
    </form>}
    {saved&&<button onClick={onDiary}>查看食物日誌 ›</button>}
    {meals.error&&<p role="alert">{warning}</p>}
    <Balance meals={meals}/>
    <p>只存在這個瀏覽器。無痕視窗關閉後可能清除。</p>
  </div>
}
