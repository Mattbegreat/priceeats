'use client';

import {useEffect,useState} from 'react';
import {ChevronRight,RefreshCw} from 'lucide-react';
import {dailySeed} from '@/lib/search/filter';
import {energyText,mealEnergy} from '@/lib/search/meal-energy';
import {atSlot,checked,schedule,moods,pick,slots,storeKey,offsetDay,type Slot,type Mood} from '@/lib/search/meal-picks';
import {shopTitle,pendingReason} from '@/lib/search/menu-review';
import {changeBook,emptyBook,key,loadBook,week,record,amount,undo,type Log,type Book} from '@/lib/storage/meal-book';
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
export function EatAgain({entry,meals,caption=false}:{entry:Log;meals:Meals;caption?:boolean}){
  function choose(value:boolean){
    meals.save(b=>{
      const log=b.logs.find(item=>item.id===entry.id);
      if(!log)throw Error('找不到這筆紀錄');
      if(log.wouldEatAgain===value)delete log.wouldEatAgain;
      else log.wouldEatAgain=value;
    });
  }
  return <div className="eat-again" role="group" aria-label={entry.n+'，這餐還會再吃嗎？'}>
    {caption&&<small>{entry.n}</small>}
    <div>這餐還會再吃嗎？</div>
    {([true,false] as const).map(value=><button key={String(value)} type="button"
      aria-pressed={entry.wouldEatAgain===value} onClick={()=>choose(value)}>
      {entry.wouldEatAgain===value&&<span aria-hidden="true">✓ </span>}{value?'會再吃':'不會再吃'}
    </button>)}
  </div>
}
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

const mealSlots={breakfast:'早餐',lunch:'午餐',dinner:'晚餐',snack:'點心'};
export type LogSlot=keyof typeof mealSlots;
export function QuickLog({v,meals,slot,onCancel,onDiary,day=meals.day,cancelLabel='返回'}:{
  onDiary:()=>void;v:FoodView;meals:Meals;slot:LogSlot;onCancel:()=>void;day?:string;cancelLabel?:string
}){
  const [portion,setPortion]=useState('整份');
  const [period,setPeriod]=useState(slot);
  const [paid,setPaid]=useState(pendingReason(v.restaurant.name,v.food.name)?'':String(v.food.price));
  const [id,setId]=useState('');
  const [invalid,setInvalid]=useState(false);
  const [undone,setUndone]=useState(false);
  const saved=meals.book.logs.find(x=>x.id===id);
  const price=Number(paid);
  const kcal=portion==='整份'?energyText(v):'';
  return <section className="quick-meal" aria-label="確認記餐">
    <small>{day===meals.day?'今天':day}　{mealSlots[period]}</small>
    <h2>{v.food.name}</h2>
    <p>{shopTitle(v.restaurant.name)}</p>
    {saved?<div className="quick-done">
      <p role="status">已記到{saved.slot} · {saved.p===null?'實付未填':saved.p+' 元'}</p>
      <EatAgain entry={saved} meals={meals}/>
      <button className="main-action" onClick={onDiary}>查看食物日誌</button>
      <button onClick={()=>{if(meals.save(b=>undo(b,id))){setId('');setUndone(true)}}}>撤銷本次</button>
    </div>:<form onSubmit={e=>{
      e.preventDefault();
      try{amount(paid)}catch{setInvalid(true);return}
      if(day>dailySeed())return;
      const uuid=crypto.randomUUID();
      if(meals.save(b=>record(b,v,day,period,portion,paid,uuid))){setId(uuid);track('meal_logged');
        if(meals.book.plan?.picks?.some(x=>x.day===day&&x.id===v.food.id))track('guide_meal_logged')}
    }}>
      <div className="quick-facts">
        <p>{portion}</p><p>{kcal?(mealEnergy(v).brand?'品牌標示 ':'')+kcal:'熱量待補'}</p>
      </div>
      {undone&&<p role="status">已撤銷本次紀錄</p>}
      <details>
        <summary>修改金額、份量或餐別</summary>
        <label>實付金額（元）<input inputMode="numeric" value={paid} placeholder="可留空" onChange={e=>{setPaid(e.target.value);setInvalid(false)}}/></label>
        <label>份量<select value={portion} onChange={e=>setPortion(e.target.value)}>
          {['整份','有減飯或份量不同','不記份量'].map(n=><option key={n}>{n}</option>)}
        </select></label>
        <label>餐別<select value={period} onChange={e=>setPeriod(e.target.value as LogSlot)}>
          {Object.entries(mealSlots).map(([k,t])=><option key={k} value={k}>{t}</option>)}
        </select></label>
      </details>
      {invalid&&<p role="alert">請填 0 到 100,000 的整數，或留空</p>}
      <button type="submit" className="main-action">{invalid?'請修正實付金額':!paid.trim()?'先記下，不填金額':price===v.food.price&&!pendingReason(v.restaurant.name,v.food.name)?'按菜單價 '+price+' 元記錄':'按實付 '+paid+' 元記錄'}</button>
    </form>}
    {meals.error&&<p role="alert">{warning}</p>}
    {cancelLabel&&<button onClick={onCancel}>{cancelLabel}</button>}
  </section>
}
