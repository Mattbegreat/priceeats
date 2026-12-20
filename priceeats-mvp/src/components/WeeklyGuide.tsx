'use client';

import {useEffect,useMemo,useState} from 'react';
import Image from 'next/image';
import {track} from '@/lib/analytics';
import {trackPlan} from '@/lib/weekly-metrics';
import {topic} from '@/lib/guide-copy';
import {introduction} from '@/lib/weekly-writer';
import type {FoodView,SearchParams} from '@/types';
import type {Repository} from '@/repositories';
import {findArea} from '@/data/areas';
import {mealCenter} from '@/lib/energy-area';
import {walkMinutes} from '@/lib/geo/walk';
import {schedule,checked} from '@/lib/search/meal-picks';
import {shopTitle} from '@/lib/search/menu-review';
import {currentPlan,endOf,flavor,lunchParams,planWeek,resolveWeek,sameMeal,tastes,weeklyPools,type Answers,type Plan} from '@/lib/search/weekly';
import {shareable} from '@/lib/storage/journal-card';
import {QuickLog,source,type Meals} from './MealFlow';
import {TripView} from './TripView';
import {ShareJournal} from './ShareJournal';
import {AreaSelect,useMenu} from './LocalMenu';
import {mapUrl,menuUrl} from './DiaryMenu';
import {FocusSkyline,FocusWordmark} from './FocusArtwork';

const coverage=['nangang','songshan','zhongxiao','neihu'];
type Props={favs:string[];repo:Repository;meals:Meals;params:SearchParams;onDiary:()=>void;onHome:()=>void;
  onFind:(p:SearchParams)=>void;onPlan:()=>void};
const short=(day:string)=>day.slice(5).replace('-','/')+' 週'+'日一二三四五六'[new Date(day+'T00:00Z').getUTCDay()];
function Outing({repo,meals,onDiary,onFind,back}:Props&{back:()=>void}){
  const {index,waiting}=useMenu(repo,'nangang',1000);
  return <><button className="tap font-bold text-brand" onClick={back}>回每週旅行誌</button>
    {waiting||<TripView meals={meals} index={index!} onDiary={onDiary} onFind={onFind}/>}</>
}

function Quiz({initial,onDone,onHome,back,outing}:{initial:Answers;onDone:(a:Answers)=>void;onHome:()=>void;back?:()=>void;outing:()=>void}){
  useEffect(()=>{track('guide_quiz_view')},[]);
  const [step,jump]=useState(0);
  const [a,answer]=useState(initial);
  const [budget,price]=useState(String(initial.budget));
  useEffect(()=>{window.scrollTo(0,0)},[step]);
  return <section className="journal quiz">
    <div className="journal-row"><span className="lg:hidden"><FocusWordmark/></span><button onClick={onHome}>直接找餐</button></div>
    <div className="quiz-art"><FocusSkyline/></div>
    <div className="journal-row"><strong>一週午餐測驗</strong><small>第 {step+1} 題，共 3 題</small></div>
    <progress value={step+1} max="3" aria-label="測驗進度"/>
    <div key={step} aria-live="polite">
      {step===0?<><h1>這週，午餐想吃什麼？</h1>
        <p>選個喜好，為你寫一篇七天的美食旅行誌。</p>
        {Object.entries(tastes).map(([k,t])=><button key={k} className="taste" onClick={()=>{
          answer({...a,taste:k as Answers['taste']});jump(1)
        }}>{t}<span aria-hidden>›</span></button>)}
      </>:step===1?<form onSubmit={e=>{e.preventDefault();answer({...a,budget:Number(budget)});jump(2)}}>
        <h1>七餐想花多少？</h1>
        <label>一週午餐總額（元）<input inputMode="numeric" type="number" min="1" max="14000" required value={budget} onChange={e=>price(e.target.value)}/></label>
        <p>{Number(budget)>0?'平均每餐約 '+Math.round(Number(budget)/7)+' 元':'請輸入一週的總預算'}</p>
        <button className="main-action">下一題</button>
      </form>:<>
        <h1>這週在哪裡吃？</h1>
        <AreaSelect value={a.area} onChange={area=>answer({...a,area})}/>
        {coverage.includes(a.area)&&a.area!=='nangang'&&<small>目前只核對了一家門市，這週可能會回到同一家店。</small>}
        <p>{tastes[a.taste]} · 七餐共 {a.budget} 元內 · {a.dist} 公尺內{a.kcal?' · 每餐 '+a.kcal+' 大卡內':''}</p>
        {!coverage.includes(a.area)&&<small>這一區的午餐時段尚未核對，先提供一般菜單。可選南港車站體驗完整安排。</small>}
        <button className="main-action" onClick={()=>onDone(a)}>{coverage.includes(a.area)?'生成我的一週旅行誌':'檢查這一區的午餐'}</button>
        {!coverage.includes(a.area)&&<button onClick={()=>onDone({...a,area:'nangang'})}>改用南港車站生成</button>}
      </>}
    </div>
    {step>0?<button onClick={()=>jump(step-1)}>上一題</button>:back?<button onClick={back}>保留原本的旅行誌</button>:<button onClick={outing}>讀南港一日散步篇</button>}
  </section>
}

const leads=[
  '第一天，先把路認熟。從出發點看向地圖上那條最短的線，記下店名，再抬頭找招牌。回程的時候挑一個好認的轉角，明天拿它當路標。',
  '第二趟，把手機暫時收起來，試著憑昨天記下的路標走一段。走到分岔口再打開地圖，看看這一餐跟昨天的路，是從哪裡開始分開的。',
  '今天替午休留一點餘裕。出門前先問問同行的人想吃哪一種主食，帶著兩個人的答案看菜單，說不定會找到下次一起來的理由。',
  '一週走到中段，換個角度逛街。去程留意路邊寫著今日菜色的小黑板，回程挑一塊印象最深的招牌，替今天的午餐配張照片。',
  '今天試著早幾分鐘出門。多出來的時間留給店門口那張菜單，把想吃的那一行和現場標價對一下，再決定還有沒有空間加點。',
  '如果平日總是趕時間，這回可以多繞半條街。沿途看到想再來的地方，先拍下招牌，等坐下來再慢慢想下回要約誰。',
  '最後一天，從第一餐走過的地方出發。回想這幾天哪一段路最舒服、哪一家最想再訪，給下週的自己留一則短短的口袋名單。'
];
function storyNote(v:FoodView,previous?:FoodView){
  const name=v.food.name;
  const turn=previous&&v.restaurant.id===previous.restaurant.id?'回到同一家店，這次把目光移到菜單的另一行。':
    previous&&flavor(previous.food.name)!==flavor(name)?'上一餐是'+previous.food.name+'，今天換個口味。':'';
  const note=/烏龍/.test(name)&&/壽司|爭鮮/.test(v.restaurant.name)?'在壽司店裡翻到烏龍麵這一頁，也是一種逛法。先單點一碗，等吃到一半，再決定要不要多拿一盤壽司。':
    /牛丼/.test(name)?'走到丼飯櫃檯，第一眼容易看到的是上頭的配料。這一回先看碗的大小，同一種牛丼，換一個尺寸，午餐的價錢就跟著變了。':
    /咖哩/.test(name)?'把第一口留給咖哩本身，再試試拌進主食裡的第二口。若要寫成一句午餐筆記，你會先寫香氣，還是先記下辣度？':
    /拉麵/.test(name)?'先別急著加調味。試一小口湯，再挑起幾根麵，記下自己比較喜歡湯頭，還是麵條的口感。':
    /便當|餐盒|烤肉飯/.test(name)?'拿到餐盒，先看看主菜旁邊配了什麼。下回若又點了同一份，可以比較兩次的配菜，給平日的便當留一點變化。':
    /飯/.test(name)?'午餐照片不妨從正上方拍。主菜和白飯各佔了多少位置，正好給下回斟酌飯量的自己留個參考。':
    '把這道菜的名字抄在地圖旁邊，再添上一句自己的註解。下次有人問這附近吃什麼，就從這一句說起。';
  return turn+note;
}
function Passage({v,previous,day,i,plan,meals,onDiary}:{v:FoodView;previous?:FoodView;day:string;i:number;plan:Plan;meals:Meals;onDiary:()=>void}){
  const [logging,open]=useState(false);
  const {restaurant:r,food:f}=v;
  const eaten=meals.book.logs.some(x=>x.day===day&&sameMeal(x,v));
  const reason=f.name;
  const delta=Math.floor(plan.budget/7)-f.price;
  return <>
    <h2>{short(day)}　{reason}</h2>
    <p>{i===0||i===3||i===6?leads[i]:storyNote(v,previous)}</p>
    <p>從{findArea(plan.area)?.name}出發，步行估計 {walkMinutes(v.distanceM)} 分鐘，到
      <a href={mapUrl(r.name,r.address)} target="_blank" rel="noreferrer">{shopTitle(r.name)}</a>。
      今天選<strong>{f.name}，{f.price} 元</strong>。{delta>0?'比每天平均的餐費省了約 '+delta+' 元。':delta<0?'這餐比平均多 '+(-delta)+' 元，已在整週預算內留好。':'正好落在每天的平均餐費內。'}</p>
    {logging?<QuickLog day={day} slot="lunch" v={v} meals={meals} onCancel={()=>open(false)} cancelLabel="回文章" onDiary={onDiary}/>:
      day<=meals.day&&(eaten?<button className="trip-log" onClick={onDiary}>已記錄，查看日誌</button>:<button className="trip-log" onClick={()=>open(true)}>吃過了，記下這餐</button>)}
    <details><summary>看原菜單與走法</summary>
      <small>{r.address}　·　{source(v)}</small>
      <div className="journal-row"><a href={menuUrl(f.id,plan.area,f.price,plan.dist)} target="_blank" rel="noreferrer">餐點詳情 ↗</a>
        <a href={schedule(r)?.url} target="_blank" rel="noreferrer">餐期來源 ↗</a></div>
    </details>
  </>
}

function Issue({props,answers,saved,redo,outing,share}:{
  props:Props;answers:Answers;saved?:Plan;redo:()=>void;outing:()=>void;share:()=>void
}){
  const {meals,repo,onDiary,onFind}=props;
  const {index,waiting}=useMenu(repo,answers.area,answers.dist);
  const pools=useMemo(()=>weeklyPools(index??[],answers,meals.book.skips??{}),[index,answers,meals.book.skips]);
  const week=useMemo(()=>saved??planWeek(pools,answers,meals.book.logs,props.favs),[saved,pools,answers,meals.book.logs,props.favs]);
  const days=resolveWeek(pools,week);
  const types=days.flatMap(x=>x.v?[topic(x.v.food.name)]:[]).join('|');
  const [lead,setLead]=useState<{types:string;copy:string}>();
  useEffect(()=>{
    if(!saved||!types||types.split('|').length!==saved.picks.length)return;
    let active=true;
    void introduction(types.split('|')).then(copy=>{if(active&&copy)setLead({types,copy})});
    return ()=>{active=false};
  },[types,saved]);
  const count=days.filter(x=>x.v).length;
  const total=days.reduce((n,x)=>n+(x.v?.food.price??0),0);
  const planned=days.filter(x=>x.v&&meals.book.logs.some(l=>l.day===x.day&&sameMeal(l,x.v!))).length;
  const actual=shareable(meals.book.logs,meals.day,week.start);
  const last=endOf(week.start);
  const title=findArea(week.area)!.name;
  const [attempted,attempt]=useState(false);
  useEffect(()=>{
    if(!index||saved||attempted)return;
    if(!count){track('guide_empty');attempt(true);return}
    attempt(true);
    if(meals.save(b=>{b.plan=week;delete b.quizUntil})){trackPlan(week.start);props.onPlan()}
  },[index,count,week,saved,attempted,meals,props]);
  if(waiting)return waiting;
  return <article className="journal trip issue">
    <div className="journal-row"><strong className="trip-kicker">一週美食旅行誌</strong><button onClick={redo}>重做測驗</button></div>
    <small>{short(week.start)} — {short(last)}　·　{tastes[week.taste]}</small>
    {!count?<><h1>{title}的午餐<br/>還沒排進這一週</h1>
      <p>{!coverage.includes(answers.area)?'這一區還沒有核對過午餐時段的門市。':'目前沒有符合預算、喜好和已核對時段的餐點。'}</p>
      <button className="main-action" onClick={()=>onFind({...lunchParams(week),budget:Math.max(1,Math.floor(week.budget/7))})}>查附近的一般菜單</button>
    </>:<>
      <h1>{title}的午休，<br/>{week.taste==='rice'?'沿著飯香散步':week.taste==='noodle'?'從一碗麵出發':'每天換個方向走'}</h1>
      <p className="issue-lead">{count} 餐約 {total} 元 · <span className="whitespace-nowrap">預算 {week.budget} 元</span></p>
      {attempted&&meals.error&&<p role="alert">瀏覽器無法儲存，這份安排只在本頁顯示。</p>}
      <details className="week-list"><summary>一週午餐清單　{planned} / {count} 已記錄</summary>
        {days.map(({day,v})=><div key={day}><small>{short(day)}</small><span>{v?.food.name??'這天留白'}</span><b>{v?v.food.price+' 元':''}</b></div>)}
      </details>
      {actual.length>0&&<button className="main-action" onClick={share}>用吃過的 {actual.length} 餐做週記</button>}
      {week.area==='nangang'&&<figure>
        <Image src="/nangang-station.jpg" alt="南港車站地下二樓大廳" width={867} height={650} unoptimized priority/>
        <figcaption>南港車站 B2　<a href="https://commons.wikimedia.org/wiki/File:Nangang_Station_Basement_View_202001.jpg">Wpcpey</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · 縮放</figcaption>
      </figure>}
      {lead?.types===types?<p>{lead.copy} <small>AI 導讀</small></p>:<p>拿一張白紙，把{title}畫在中央。從今天起，每吃完一餐，就把沿途最有印象的東西畫在旁邊。也許是一塊招牌、一段有樹蔭的路，或是一個終於記住的出口。等七天過去，這張紙就成了只有你讀得懂的午休地圖。</p>}
      {week.area==='nangang'&&<p>在南港，第一個路標可以是車站大廳。把指向月台的箭頭留給趕車的人，今天跟著要去吃飯的方向走。遇到商場裡的店，先找棟別再找樓層，同一個站名底下，還有好幾條不同的路。</p>}
      {days.map(({day,v},i)=>v?<Passage key={day+v.food.id} day={day} v={v} i={i} previous={days[i-1]?.v} plan={week} meals={meals} onDiary={onDiary}/>:null)}
      {count<7&&<p>{days.filter(x=>!x.v).map(x=>short(x.day)).join('、')}先留給你自由安排。這幾天沒有同時符合條件又核對過時段的餐點。</p>}
      <p>再翻一次這週的地圖。照著建檔菜單走完，{count} 餐會用掉 {total} 元，留下 {week.budget-total} 元。你實際選了哪幾道，只有自己知道。把吃過的那幾餐挑出來，寫下一句想留住的味道，就成了你的美食週記。</p>
      <small>步行時間從商圈中心按直線距離估算。午餐時段於 {checked} 核對，售價與供應以現場為準。</small>
      {actual.length>0?<button className="main-action" onClick={share}>編排我的美食週記</button>:<button onClick={onDiary}>去食物日誌記一餐</button>}
    </>}
    <footer><button onClick={outing}>延伸閱讀　南港一日散步篇</button></footer>
  </article>
}

export function WeeklyGuide(props:Props){
  const {meals,params}=props;
  const saved=currentPlan(meals.book.plan,meals.day)?meals.book.plan:undefined;
  const [draft,setDraft]=useState<Answers>();
  const [mode,show]=useState<'quiz'|'read'|'day'|'share'>(saved?'read':'quiz');
  const initial=draft??saved??{area:mealCenter(params).center.slug,budget:Math.min(params.budget*7,14000),taste:'mix' as const,
    start:meals.day,dist:params.dist,kcal:params.kcal};
  useEffect(()=>{window.scrollTo(0,0)},[mode]);
  if(mode==='day')return <Outing {...props} back={()=>show(saved||draft?'read':'quiz')}/>;
  if(mode==='share')return <ShareJournal meals={meals} start={initial.start} end={meals.day} close={()=>show('read')}/>;
  if(mode==='quiz'||(!saved&&!draft))return <Quiz initial={initial} onHome={props.onHome}
    back={saved?()=>{setDraft(undefined);show('read')}:undefined} outing={()=>show('day')}
    onDone={a=>{track('guide_quiz_done');setDraft({...a,start:meals.day,edition:Math.random().toString(36).slice(2)});show('read')}}/>;
  return <Issue props={{...props,onPlan:()=>{setDraft(undefined);props.onPlan()}}} answers={initial} saved={draft?undefined:saved}
    redo={()=>show('quiz')} outing={()=>show('day')} share={()=>show('share')}/>;
}
