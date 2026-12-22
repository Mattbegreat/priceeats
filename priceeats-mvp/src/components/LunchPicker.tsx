'use client';
import {useEffect,useState,type ReactNode} from 'react';
import dynamic from 'next/dynamic';
import {Heart,ArrowUpRight,Shuffle,LocateFixed,MapPin,SlidersHorizontal,Utensils} from 'lucide-react';
import {centerLabel,VISIBLE_PRESETS} from '@/data/centers';
import {walkMinutes} from '@/lib/geo/walk';
import {energyText} from '@/lib/search/meal-energy';
import {checked,mainDish,offsetDay,schedule,storeKey} from '@/lib/search/meal-picks';
import type {FoodView,SearchParams} from '@/types';
import type {LocProps} from './HomeView';
import {QuickLog,type Meals} from './MealFlow';
import styles from './LunchPicker.module.css';

const MiniMap=dynamic(()=>import('./LunchMap'),{ssr:false,loading:()=><div style={{height:152}}>載入地圖…</div>});
const clock=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
function status(v:FoodView,day:string,time:number){
  const h=schedule(v.restaurant), arrival=time+walkMinutes(v.distanceM);
  if(!h||day<checked||day>=offsetDay(checked,45)||['2026-12-25','2027-01-01'].includes(day)||arrival>=1440)
    return {rank:1,label:'營業時間待確認'};
  const d=new Date(day+'T00:00:00Z').getUTCDay();
  const windows=(d===0?h.sun:d===6?h.sat:undefined)??h.regular;
  const span=windows.find(([a,b])=>a<=arrival&&arrival+20<=b);
  if(h.closed?.includes(day)||!span)return {rank:2,label:'抵達後可用餐時間待確認'};
  return {rank:0,label:'參考時段 '+clock(span[0])+'–'+clock(span[1])};
}
function links(v:FoodView){
  const r=v.restaurant, name=r.name+' '+r.address;
  const search=new URLSearchParams({api:'1',query:name});
  const dir=new URLSearchParams({api:'1',destination:name,travelmode:'walking'});
  if(r.google_place_id?.startsWith('ChIJ')){
    search.set('query_place_id',r.google_place_id);
    dir.set('destination_place_id',r.google_place_id);
  }
  return {review:'https://www.google.com/maps/search/?'+search,walk:'https://www.google.com/maps/dir/?'+dir};
}
function direction(v:FoodView,p:SearchParams){
  if(v.distanceM<45)return '起點附近';
  const angle=Math.atan2((v.restaurant.longitude-p.lng)*Math.cos(p.lat*Math.PI/180),v.restaurant.latitude-p.lat);
  return ['北','東北','東','東南','南','西南','西','西北'][(Math.round(angle*4/Math.PI)+8)%8]+'方';
}
type Props={rows:FoodView[];params:SearchParams;loading:boolean;loc:LocProps;meals:Meals;children:ReactNode;
  onOpen:(id:string)=>void;onRead:(v:'diary'|'trip')=>void;onParams:(v:Partial<SearchParams>)=>void;
  favorites:string[];toggle:(id:string)=>void};
export function LunchPicker({rows,params,loading,loc,meals,children,onOpen,onRead,onParams,favorites,toggle}:Props){
  const [selected,select]=useState(''), [large,resize]=useState(false), [noon,forecast]=useState(false);
  const [filters,filter]=useState(false), [logging,log]=useState<FoodView|null>(null);
  const [now,tick]=useState(()=>Date.now());
  useEffect(()=>{const t=setInterval(()=>tick(Date.now()),30000);return ()=>clearInterval(t)},[]);
  useEffect(()=>{select('');resize(false)},[params.budget,params.lat,params.lng,params.cat,params.dist,params.kcal]);
  const dt=new Date(now+28800000), time=noon?720:dt.getUTCHours()*60+dt.getUTCMinutes();
  const where=loc.source==='gps'?'目前位置':centerLabel(params);
  const feedback=new Map<string,boolean>();
  for(const x of [...meals.book.logs].sort((a,b)=>b.day.localeCompare(a.day))){
    if(x.foodId&&typeof x.wouldEatAgain==='boolean'&&!feedback.has(x.foodId))feedback.set(x.foodId,x.wouldEatAgain);
  }
  const seen=new Set<string>();
  const list=rows.filter(mainDish).map((v,i)=>{
    const st=status(v,meals.day,time), pref=feedback.get(v.food.id);
    const score=st.rank*100+(pref===false?300:pref===true?-15:0)+walkMinutes(v.distanceM)+i/Math.max(1,rows.length);
    return {v,score,label:st.label};
  }).sort((a,b)=>a.score-b.score).filter(({v})=>{
    const k=storeKey(v.restaurant);if(seen.has(k))return false;seen.add(k);return true;
  }).slice(0,6);
  const idx=Math.max(0,list.findIndex(x=>x.v.food.id===selected));
  const item=list[idx],v=item?.v;
  function show(i:number){select(list[i].v.food.id);resize(false)}
  if(logging)return <section className="journal"><h1>{logging.food.name}</h1><QuickLog v={logging} meals={meals}
    slot={time<600?'breakfast':time<900?'lunch':'dinner'} onCancel={()=>log(null)} onDiary={()=>onRead('diary')}/></section>;
  if(filters)return <><button className={styles.back} onClick={()=>filter(false)}>← 回到今天吃什麼？</button>{children}</>;
  return <section className={styles.picker} data-testid="lunch-picker">
    <div className={styles.bar}><strong><Utensils size={19}/>食價登錄</strong>
      <button onClick={()=>filter(true)}><SlidersHorizontal size={16}/>進階找餐</button></div>
    <h1>今天吃什麼？</h1>
    <div className={styles.controls}>
      <label><MapPin size={16}/><select aria-label="出發地" value={where} onChange={e=>loc.onPickPreset(e.target.value)}>
        {!VISIBLE_PRESETS.some(c=>c.name===where)&&<option>{where}</option>}
        {VISIBLE_PRESETS.map(c=><option key={c.name}>{c.name}</option>)}</select></label>
      <label><select aria-label="預算上限" value={params.budget} onChange={e=>onParams({budget:Number(e.target.value)})}>
        {Array.from(new Set([80,100,120,150,200,250,params.budget])).sort((a,b)=>a-b).map(n=><option value={n} key={n}>{n} 元內</option>)}</select></label>
      <button aria-label="用我的位置" title="用我的位置" disabled={loc.locating} onClick={loc.onUseGps}><LocateFixed size={20}/></button>
    </div>
    {loc.note&&<p role="status">{loc.note}</p>}
    {loading?<p role="status">正在找附近的餐點…</p>:!v?<article><h2>這附近沒有符合條件的主餐</h2><button onClick={()=>filter(true)}>調整範圍與條件 →</button></article>:<>
    <article>
      <div className={styles.bar}><span>{feedback.get(v.food.id)===true?'你說過會再吃':noon?'中午 12 點試算':'食價稽查員推薦'} · {idx+1} / {list.length}</span>
        <button aria-label="收藏餐點" aria-pressed={favorites.includes(v.food.id)} onClick={()=>toggle(v.food.id)}><Heart fill={favorites.includes(v.food.id)?'currentColor':'none'} size={21}/></button></div>
      <div className={styles.title} aria-live="polite"><h2><button onClick={()=>onOpen(v.food.id)}>{v.food.name}</button></h2><b>${v.food.price}</b></div>
      <p>{v.restaurant.name}</p>
      <small>{[energyText(v),item.label].filter(Boolean).join(' · ')}</small>
      <div className={styles.actions}>
        <button disabled={list.length<2} onClick={()=>show((idx+1)%list.length)}><Shuffle size={17}/>換一道</button>
        <a href={links(v).review} target="_blank" rel="noopener noreferrer">Google 評價<ArrowUpRight size={17}/></a>
      </div>
      <div className={styles.bar}><strong>{direction(v,params)} · 步行約 {walkMinutes(v.distanceM)} 分</strong>
        <button onClick={()=>resize(!large)}>{large?'縮小':'放大'}地圖</button></div>
      <MiniMap key={v.food.id+String(large)} v={v} origin={where} start={params} large={large}/>
      <small>{where}出發 · 依直線距離估算</small>
      {large&&<p>{v.restaurant.address}</p>}
      <div className={styles.bar}><button onClick={()=>{log(v);window.scrollTo(0,0)}}>記這一餐</button>
        <button onClick={()=>onOpen(v.food.id)}>餐點詳情</button>
        <a href={links(v).walk} target="_blank" rel="noopener noreferrer">步行導航 ↗</a></div>
    </article>
    <details><summary>比較 {list.length} 家 · 現在或中午</summary>
      <div className={styles.actions}>{['現在出發','中午 12 點'].map((s,i)=><button key={s} aria-pressed={noon===!!i} onClick={()=>{forecast(!!i);select('')}}>{s}</button>)}</div>
      <small>依已核對的用餐時段、再吃意願與估計步程排序。點「評價」到 Google Maps 查看星等、評論數與最新營業時間。</small>
      {list.map(({v:x,label},i)=><div key={x.food.id} className={styles.compare}>
        <button aria-pressed={i===idx} onClick={()=>{show(i);window.scrollTo({top:0,behavior:'smooth'})}}>{x.restaurant.name}<small>{x.food.name} · ${x.food.price} · 約 {walkMinutes(x.distanceM)} 分<br/>{label}</small></button>
        <a href={links(x).review} target="_blank" rel="noopener noreferrer">評價 ↗</a></div>)}
    </details></>}
    <div className={styles.bar}><button onClick={()=>onRead('diary')}>食物日誌 →</button><button onClick={()=>onRead('trip')}>午休旅行誌 →</button></div>
  </section>
}
