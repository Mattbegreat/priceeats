'use client';
import {useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import dynamic from 'next/dynamic';
import {ArrowUpRight,Heart,LocateFixed} from 'lucide-react';
import {centerLabel,VISIBLE_PRESETS} from '@/data/centers';
import {areaName,track} from '@/lib/analytics';
import {haversineM} from '@/lib/geo/haversine';
import {walkMinutes} from '@/lib/geo/walk';
import {candidates,draw,hoursAt,mealTime,remark,topPicks,type Candidate} from '@/lib/search/bento';
import {storeKey} from '@/lib/search/meal-picks';
import {shopTitle} from '@/lib/search/menu-review';
import {shopSearchUrl} from '@/lib/shop-search';
import {loadBento,saveBento,type BentoDay} from '@/lib/storage/bento-day';
import {drawBentoCard} from '@/lib/storage/bento-card';
import {giftUrl,readGift} from '@/lib/bento-gift';
import {shareOrCopy} from '@/lib/share';
import type {FoodView,SearchParams} from '@/types';
import type {LocProps} from './HomeView';
import {QuickLog,type Meals} from './MealFlow';
import {BentoBox,BENTO_MS,WRAPS,WrapSheet,type BentoSpeed} from './BentoBox';
import styles from './BentoPicker.module.css';

const MiniMap=dynamic(()=>import('./LunchMap'),{ssr:false,loading:()=><div style={{height:152}}>載入地圖…</div>});

type Stage='idle'|'opening'|'result'|'chosen'|'list';
type Mark={peBento?:Stage;id?:string;from?:Stage;peDetail?:boolean};
const BUDGETS=[80,100,120,150,200,250];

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
const mark=():Mark=>(window.history.state??{}) as Mark;
function write(mode:'push'|'replace',state:Mark){
  if(mode==='push')window.history.pushState(state,'');
  else window.history.replaceState(state,'');
}
const taipeiMinutes=(now:number)=>{const d=new Date(now+28800000);return d.getUTCHours()*60+d.getUTCMinutes()};
function menuMonth(v:FoodView){
  const date=v.verification?.verified_at;
  if(!date||!Number.isFinite(Date.parse(date)))return '菜單月份待查';
  const d=new Date(Date.parse(date)+28800000);
  return '菜單 '+d.getUTCFullYear()+'/'+String(d.getUTCMonth()+1).padStart(2,'0');
}

/** 送朋友一盒：分享圖＋連結。分享出去的站名與步行分鐘只用公開站點，不用使用者的實際位置。 */
function Gift({v,params,weekday}:{v:FoodView;params:SearchParams;weekday:number}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const blob=useRef<Blob|null>(null);
  const sheet=useRef<SVGSVGElement>(null);
  const [note,setNote]=useState('');
  const at=VISIBLE_PRESETS.find(c=>Math.abs(c.lat-params.lat)<1e-4&&Math.abs(c.lng-params.lng)<1e-4);
  const shop={lat:v.restaurant.latitude,lng:v.restaurant.longitude};
  const station=at??[...VISIBLE_PRESETS].sort((a,b)=>haversineM(a,shop)-haversineM(b,shop))[0];
  const walk=walkMinutes(at?v.distanceM:haversineM(station,shop));
  const text=`我中午開到 ${v.food.name} ${v.food.price} 元，換你開。`;
  const url=()=>giftUrl({origin:window.location.origin,v,params,preset:!!at});
  const {name,price}=v.food, shopName=shopTitle(v.restaurant.name), from=station.name, budget=params.budget;
  useEffect(()=>{
    let live=true;
    blob.current=null;
    const paint=(paper?:HTMLImageElement)=>{
      if(!live||!canvas.current)return;
      drawBentoCard(canvas.current,{name,price,shop:shopName,walk,from,budget},paper);
      canvas.current.toBlob(b=>{if(live)blob.current=b},'image/png');
    };
    const paper=new Image();
    paper.onload=()=>paint(paper);
    paper.onerror=()=>paint();
    const art=sheet.current!.cloneNode(true) as SVGSVGElement;
    art.removeAttribute('style');
    paper.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(art));
    return ()=>{live=false};
  },[name,price,shopName,walk,from,budget,weekday]);
  function download(){
    canvas.current?.toBlob(b=>{
      if(!b){setNote('圖片產生失敗');return}
      const a=document.createElement('a');
      a.href=URL.createObjectURL(b);a.download='便當盒.png';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    },'image/png');
  }
  async function copy(){
    try{await navigator.clipboard.writeText(url());setNote('已複製連結')}catch{setNote('複製失敗，請長按下方連結');}
  }
  async function send(){
    setNote('');
    const file=blob.current&&new File([blob.current],'便當盒.png',{type:'image/png'});
    if(file&&navigator.canShare?.({files:[file]})){
      try{await navigator.share({files:[file],text,url:url()});return}
      catch(e){if(e instanceof DOMException&&e.name==='AbortError')return}
    }
    const out=await shareOrCopy({text,url:url()});
    setNote(out==='copied'?'已複製連結，圖片可按下方下載':out==='failed'?'分享失敗，請下載圖片':'');
  }
  return <div className={styles.gift} data-testid="bento-gift">
    <WrapSheet day={weekday} ref={sheet}/>
    <canvas ref={canvas} width={1080} height={1350} role="img" aria-label={`分享圖：${name} ${price} 元`}/>
    <p>{text}</p>
    <button className={styles.primary} onClick={send}>分享圖片和連結</button>
    <div className={styles.row}><button onClick={copy}>複製連結</button><button onClick={download}>下載圖片</button></div>
    {note&&<p role="status">{note}</p>}
    {note.startsWith('複製失敗')&&<p className={styles.url}>{url()}</p>}
  </div>;
}

type Props={rows:FoodView[];params:SearchParams;loading:boolean;loc:LocProps;meals:Meals;children:ReactNode;
  onOpen:(id:string)=>void;onRead:(v:'diary'|'trip')=>void;onParams:(v:Partial<SearchParams>)=>void;
  favorites:string[];toggle:(id:string)=>void;probe:(p:Partial<SearchParams>)=>FoodView[]};

export function BentoPicker({rows,params,loading,loc,meals,children,onOpen,onRead,onParams,favorites,toggle,probe}:Props){
  const [stage,setStage]=useState<Stage>('idle');
  const [id,setId]=useState('');
  const [from,setFrom]=useState<Stage>('result');
  const [speed,setSpeed]=useState<BentoSpeed>('none');
  const [bento,setBento]=useState<BentoDay|null>(null);
  const [gift,setGift]=useState<string|null>(null);
  const [filters,setFilters]=useState(false);
  const [logging,setLogging]=useState<FoodView|null>(null);
  const [record,setRecord]=useState(false);
  const [sharing,setSharing]=useState(false);
  const [now,setNow]=useState(()=>Date.now());
  const timers=useRef<number[]>([]);
  const wantFilters=useRef(false);

  const stop=useCallback(()=>{timers.current.forEach(clearTimeout);timers.current=[]},[]);
  const show=useCallback((s:Stage,food?:string)=>{
    stop();setStage(s);if(food)setId(food);
    setLogging(null);setRecord(false);setSharing(false);
  },[stop]);

  useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),30000);return ()=>{clearInterval(t);stop()}},[stop]);
  useEffect(()=>{setBento(loadBento(meals.day))},[meals.day]);
  useEffect(()=>{
    setGift(readGift(window.location.search));
    const restore=()=>{
      const m=mark();
      if(m.peDetail)return;
      setFilters(wantFilters.current);wantFilters.current=false;
      if(m.from)setFrom(m.from);
      show(m.peBento==='opening'?'result':m.peBento??'idle',m.id);
      window.scrollTo(0,0);
    };
    if(mark().peBento)restore();
    window.addEventListener('popstate',restore);
    return ()=>window.removeEventListener('popstate',restore);
  },[show]);

  // 改了預算或地點就回到開盒前
  const query=[params.budget,params.lat,params.lng,params.cat,params.dist,params.kcal,params.sides,params.multi].join('|');
  const lastQuery=useRef(query);
  useEffect(()=>{
    if(lastQuery.current===query)return;
    lastQuery.current=query;show('idle');
  },[query,show]);

  const time=mealTime(now);
  const pool=candidates(rows,meals.book.logs,time.day,time.minutes);
  const find=(food:string):Candidate|undefined=>{
    const hit=pool.find(c=>c.v.food.id===food);
    if(hit)return hit;
    const v=rows.find(x=>x.food.id===food);
    return v&&{v,hours:hoursAt(v,time.day,time.minutes),eatenRecently:false,
      liked:meals.book.logs.find(l=>l.foodId===food&&typeof l.wouldEatAgain==='boolean')?.wouldEatAgain===true};
  };
  const current=id?find(id):undefined;
  const screen:Stage=(stage==='opening'||stage==='result'||stage==='chosen')&&!current?'idle':stage;
  const weekday=new Date(meals.day+'T00:00:00Z').getUTCDay();
  const where=loc.source==='gps'?'目前位置':centerLabel(params);
  const gifted=gift?find(gift):undefined;
  const giftMissing=!!gift&&!loading&&!gifted;

  // 上次選了還沒記的餐
  const chosen=bento?.chosen;
  const logged=!!chosen&&meals.book.logs.some(l=>l.foodId===chosen.id&&l.day>=chosen.day);
  useEffect(()=>{
    if(!chosen||!!chosen.logged===logged)return;
    const b=loadBento(meals.day);
    if(!b.chosen)return;
    b.chosen.logged=logged;saveBento(b);setBento(b);
  },[chosen,logged,meals.day]);
  const pending=chosen&&!chosen.logged&&!logged?chosen:undefined;
  const pendingFood=pending&&!gifted?(rows.find(v=>v.food.id===pending.id)
    ??probe({budget:100000,dist:5000,cat:'不限',kcal:0}).find(v=>v.food.id===pending.id)):undefined;

  function finish(food:string){
    if(mark().peBento==='opening')write('replace',{peBento:'result',id:food});
    show('result',food);
  }
  function open(c:Candidate){
    const b=loadBento(meals.day);
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next:BentoSpeed=reduce?'none':!b.seenFull?'full':b.drawn.length===0?'daily':'fast';
    const food=c.v.food.id;
    b.drawn=[...b.drawn.filter(x=>x!==food),food];
    b.seenFull=true;
    saveBento(b);setBento(b);
    if(gift){
      // 禮物只開一次，之後就是一般開盒
      const u=new URL(window.location.href);u.searchParams.delete('gift');
      window.history.replaceState(null,'',u.pathname+u.search);
      setGift(null);
    }
    write(mark().peBento&&mark().peBento!=='idle'?'replace':'push',{peBento:next==='none'?'result':'opening',id:food});
    setSpeed(next);
    show(next==='none'?'result':'opening',food);
    window.scrollTo(0,0);
    if(next!=='none'){
      timers.current=[
        window.setTimeout(()=>{try{navigator.vibrate?.(30)}catch{/* 不支援就算了 */}},BENTO_MS[next]*(next==='fast'?.25:.5)),
        window.setTimeout(()=>finish(food),BENTO_MS[next]),
      ];
    }
  }
  function roll(entry:'home'|'list'|'reroll'){
    const b=loadBento(meals.day);
    const c=draw(pool,{drawn:b.drawn,recent:b.recent.map(r=>r.id),current:screen==='result'?id:undefined,firstToday:b.drawn.length===0},Math.random);
    if(!c)return;
    const p={budget:params.budget,area:areaName(params)};
    if(entry==='reroll')track('bento_reroll',p);
    else track('bento_open',{...p,method:entry});
    open(c);
  }
  function choose(c:Candidate,via:Stage){
    const b=loadBento(meals.day);
    b.chosen={id:c.v.food.id,name:c.v.food.name,day:meals.day,logged:false};
    saveBento(b);setBento(b);
    write('push',{peBento:'chosen',id:c.v.food.id,from:via});
    setFrom(via);show('chosen',c.v.food.id);window.scrollTo(0,0);
  }
  function openFilters(){
    if(mark().peBento){wantFilters.current=true;window.history.back()}
    else setFilters(true);
    window.scrollTo(0,0);
  }

  if(logging)return <section className="journal">
    <h1>{logging.food.name}</h1>
    <QuickLog v={logging} meals={meals} slot={taipeiMinutes(now)<600?'breakfast':taipeiMinutes(now)<900?'lunch':'dinner'}
      onCancel={()=>window.history.back()} onDiary={()=>onRead('diary')}/>
  </section>;
  if(filters)return <>
    <button className={styles.back} onClick={()=>setFilters(false)}>← 回到開便當盒</button>{children}
  </>;

  const c=current;
  const boxResult=c&&{name:c.v.food.name,price:c.v.food.price,shop:shopTitle(c.v.restaurant.name),walk:walkMinutes(c.v.distanceM)};
  const empty=!loading&&pool.length===0;
  const noonNote=time.noon?'以中午 12 點試算':'';
  const links2=<div className={styles.minor}>
    {!empty&&<button onClick={()=>{write('push',{peBento:'list'});show('list');window.scrollTo(0,0)}}>直接看推薦</button>}
    <button onClick={openFilters}>進階找餐</button>
  </div>;

  let body:ReactNode;
  if(screen==='opening'){
    body=<>
      <div className={styles.openBox}>
        <BentoBox phase="opening" speed={speed} weekday={weekday} result={boxResult}
          caption={`附近 ${new Set(pool.map(x=>storeKey(x.v.restaurant))).size} 家，${pool.length} 道主餐`}/>
      </div>
      <button className={styles.skip} onClick={()=>finish(id)}>跳過</button>
    </>;
  }else if(screen==='result'&&c){
    const drawn=(bento?.drawn??[]).map(find).filter((x):x is Candidate=>!!x);
    body=<>
      <h1 className="sr-only">開到 {c.v.food.name}，{c.v.food.price} 元</h1>
      <div className={styles.resultBox} aria-live="polite">
        <BentoBox phase="open" speed="none" weekday={weekday} result={boxResult} caption=""/>
      </div>
      <p className={styles.remark}><span aria-hidden="true" className={styles.face}/>{remark(c,params.budget)}</p>
      <button className={styles.primary} onClick={()=>choose(c,'result')}>就吃這家</button>
      <button className={styles.secondary} onClick={()=>roll('reroll')}>再抽一次</button>
      <p className={styles.fine}>{[c.hours.label,menuMonth(c.v),noonNote].filter(Boolean).join(' · ')}</p>
      {drawn.length>1&&<details className={styles.history}>
        <summary>回看今天抽過的 {drawn.length} 盒</summary>
        {drawn.map(x=><button key={x.v.food.id} aria-pressed={x.v.food.id===id} onClick={()=>{
          write('replace',{peBento:'result',id:x.v.food.id});show('result',x.v.food.id);window.scrollTo(0,0);
        }}><span>{x.v.food.name}<small>{shopTitle(x.v.restaurant.name)}</small></span><b>{x.v.food.price} 元</b></button>)}
      </details>}
    </>;
  }else if(screen==='chosen'&&c){
    const v=c.v, fav=favorites.includes(v.food.id);
    body=<div className={styles.chosen}>
      <button className={styles.back} onClick={()=>window.history.back()}>← {from==='list'?'回清單':'換一盒'}</button>
      <article className={styles.card}>
        <div className={styles.headline}>
          <h1>{v.food.name}</h1>
          <button aria-label="收藏餐點" aria-pressed={fav} onClick={()=>toggle(v.food.id)}><Heart fill={fav?'currentColor':'none'} size={24}/></button>
        </div>
        <p className={styles.shopLine}><strong>{v.restaurant.name}</strong><b>{v.food.price} 元</b></p>
        <p className={styles.address}>{v.restaurant.address}</p>
        <MiniMap key={v.food.id} v={v} origin={where} start={params} large={false}/>
        <p className={styles.address}>{where}出發，步行約 {walkMinutes(v.distanceM)} 分（直線距離估算）</p>
      </article>
      <a className={styles.primary} href={links(v).walk} target="_blank" rel="noopener noreferrer">步行導航</a>
      <ul className={styles.menu}>
        <li><a href={links(v).review} target="_blank" rel="noopener noreferrer">Google 評價與營業時間<ArrowUpRight size={18}/></a></li>
        <li><a href={shopSearchUrl(v.restaurant.name,v.restaurant.address)} target="_blank" rel="noopener noreferrer">看網友怎麼寫這家店<ArrowUpRight size={18}/></a></li>
        <li><button aria-expanded={record} onClick={()=>setRecord(!record)}>吃完記這一餐<i>{record?'－':'＋'}</i></button>
          {record&&<QuickLog key={v.food.id} v={v} meals={meals} cancelLabel="收起"
            slot={taipeiMinutes(now)<600?'breakfast':taipeiMinutes(now)<900?'lunch':'dinner'}
            onCancel={()=>setRecord(false)} onDiary={()=>onRead('diary')}/>}
        </li>
        <li><button onClick={()=>onOpen(v.food.id)}>餐點詳情<i>›</i></button></li>
        <li><button aria-expanded={sharing} onClick={()=>setSharing(!sharing)}>送朋友一盒<i>{sharing?'－':'＋'}</i></button>
          {sharing&&<Gift v={v} params={params} weekday={weekday}/>}
        </li>
      </ul>
    </div>;
  }else if(screen==='list'){
    const top=topPicks(pool);
    body=<>
      <button className={styles.back} onClick={()=>window.history.back()}>← 返回</button>
      <h1 className={styles.listTitle}>稽查員先挑這 {top.length} 家</h1>
      {loading?<p role="status">正在找附近的餐點…</p>:empty?<p>這個範圍現在沒有完整的主餐。</p>:
      <ol className={styles.list}>{top.map(x=><li key={x.v.food.id}><button onClick={()=>choose(x,'list')}>
        <span><strong>{x.v.food.name}</strong><small>{shopTitle(x.v.restaurant.name)} · 走 {walkMinutes(x.v.distanceM)} 分{x.liked?' · 會再吃':''}</small></span>
        <b>{x.v.food.price} 元</b></button></li>)}</ol>}
      {!empty&&<button className={styles.primary} onClick={()=>roll('list')} disabled={loading}>改開便當盒</button>}
      {noonNote&&<p className={styles.fine}>{noonNote}</p>}
      <div className={styles.minor}><button onClick={openFilters}>進階找餐</button></div>
    </>;
  }else{
    const moreBudget=empty?BUDGETS.filter(n=>n>params.budget).map(n=>({n,count:candidates(probe({budget:n}),meals.book.logs,time.day,time.minutes).length})).find(x=>x.count>0):undefined;
    // 正式資料只載入目前範圍，1 公里內有幾道要按了才知道，不先報數字
    const farther=empty&&params.dist<1000;
    const title=gifted?'朋友送你一個便當盒':empty?'這盒是空的':pendingFood?`上次的${pending!.name}，好吃嗎？`:'今天吃什麼？';
    body=<>
      <div className={styles.top}>
        <span className={styles.brand}>食價登錄</span>
        <button aria-label="用我的位置" disabled={loc.locating} onClick={loc.onUseGps}><LocateFixed size={18} aria-hidden/>{loc.locating?'定位中':'定位'}</button>
      </div>
      <div className={styles.controls}>
        <label>我在<span><select aria-label="出發地" value={where} onChange={e=>loc.onPickPreset(e.target.value)}>
          {!VISIBLE_PRESETS.some(x=>x.name===where)&&<option>{where}</option>}
          {VISIBLE_PRESETS.map(x=><option key={x.name}>{x.name}</option>)}
        </select></span></label>
        <label>預算<span><select aria-label="預算上限" value={params.budget} onChange={e=>onParams({budget:Number(e.target.value)})}>
          {Array.from(new Set([...BUDGETS,params.budget])).sort((a,b)=>a-b).map(n=><option value={n} key={n}>{n} 元</option>)}
        </select></span></label>
      </div>
      {loc.note&&<p role="status" className={styles.fine}>{loc.note}</p>}
      <div className={styles.peek}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/inspector.webp" alt="食價稽查員" width={132} height={122}/>
        <div className={styles.bubble}>
          <h1 className={title.length>12?styles.long:undefined}>
            {pendingFood&&title.startsWith('上次的')?<button onClick={()=>{write('push',{peBento:'idle'});setLogging(pendingFood);window.scrollTo(0,0)}}>{title}<small>點我記一下</small></button>:title}
          </h1>
        </div>
      </div>
      <div className={styles.idleBox}>
        <BentoBox phase={empty?'empty':'closed'} speed="none" weekday={weekday}
          caption={empty?'':`今天是${WRAPS[weekday]}便當`}/>
      </div>
      {giftMissing&&<p role="status" className={styles.fine}>這道餐目前查不到</p>}
      {gifted?<button className={styles.primary} onClick={()=>{track('bento_open',{budget:params.budget,area:areaName(params),method:'gift'});open(gifted)}}>打開看看</button>
      :empty?<div className={styles.fix}>
        <p>{params.dist<1000?params.dist+' 公尺':params.dist/1000+' 公里'}內、{params.budget} 元以下，現在沒有完整的主餐。</p>
        {moreBudget&&<button className={styles.primary} onClick={()=>onParams({budget:moreBudget.n})}>加到 {moreBudget.n} 元，有 {moreBudget.count} 道</button>}
        {farther&&<button className={styles.secondary} onClick={()=>onParams({dist:1000})}>放寬到 1 公里再找</button>}
      </div>
      :<button className={styles.primary} disabled={loading} onClick={()=>roll('home')}>{loading?'正在找附近的餐點…':'幫我開便當盒'}</button>}
      {noonNote&&!empty&&<p className={styles.fine}>{noonNote}</p>}
      {links2}
    </>;
  }

  return <section className={`${styles.picker} ${screen==='opening'?styles.dark:''}`} data-testid="bento-picker" data-stage={screen}
    onClick={screen==='opening'?()=>finish(id):undefined}>{body}</section>;
}
