'use client';

import {useState,useEffect} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {offsetDay} from '@/lib/search/meal-picks';
import {amount,undo,type Log} from '@/lib/storage/meal-book';
import {daily,hasEnergy,manualEntry,periods} from '@/lib/storage/meal-day';
import type {SearchParams} from '@/types';
import {DiaryMenu,Origin,type DiaryContext} from './DiaryMenu';
import {ShareJournal} from './ShareJournal';
import {mealCenter} from '@/lib/energy-area';
import {findArea} from '@/data/areas';
import {EatAgain,type Meals} from './MealFlow';

const range=(lo:number,hi:number)=> (lo===hi?lo:lo+'–'+hi)+' 大卡';
const balance=(n:number,unit:string)=>(n<0?'超出 ':'剩 ')+Math.abs(n)+unit;
type Editor={slot:string;entry?:Log};

function EntryForm({meals,day,editor,close}:{meals:Meals;day:string;editor:Editor;close:()=>void}){
  const x=editor.entry;
  const [remove,setRemove]=useState(false);
  const [invalid,setInvalid]=useState(false);
  return <form className="journal-form" onSubmit={e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    const n=x?.k?x.n:String(data.get('name')).trim();
    if(!n){setInvalid(true);return}
    const id=x?.id??crypto.randomUUID();
    const values={n,slot:String(data.get('slot')),p:amount(String(data.get('paid'))),actual:Number(data.get('actual'))};
    if(meals.save(b=>manualEntry(b,day,id,values,!!x)))close();
  }}>
    <label>餐別<select name="slot" defaultValue={editor.slot}>{periods.map(t=><option key={t}>{t}</option>)}</select></label>
    {!x?.k&&<label>餐點名稱<input required maxLength={120} name="name" readOnly={!!x?.k} defaultValue={x?.n} placeholder="例如，鮪魚蛋餅"/></label>}
    {invalid&&<p role="alert">請填餐點名稱</p>}
    <div className="journal-cols">
      <label>實付金額（元）<input inputMode="numeric" name="paid" pattern="[0-9]{1,5}|100000" defaultValue={x?.p??''} placeholder="可留空"/></label>
      <label>整餐大卡<input type="number" inputMode="numeric" min="1" max="30000" name="actual" defaultValue={x?.actual||''} placeholder={x&&hasEnergy(x)?'保留原估值':'可留空'}/></label>
    </div>
    <div className="journal-row">
      <button type="button" onClick={close}>取消</button>
      <button className="journal-primary" type="submit">{x?'儲存修改':'儲存這一餐'}</button>
    </div>
    {x&&<button type="button" className="!text-stamp" onClick={()=>{
      if(!remove)setRemove(true);
      else if(meals.save(b=>undo(b,x.id)))close();
    }}>{remove?'確定刪除這筆紀錄？':'刪除紀錄'}</button>}
  </form>
}

export function DiaryView({meals,params,onFind,repo,favs,recent}:DiaryContext&{meals:Meals;onFind:(p:SearchParams)=>void}){
  const {day:today,book,error}=meals;
  const [picker,pick]=useState(false);
  const [sharing,share]=useState(false);
  const [selected,setDay]=useState('');
  const day=selected||today;
  const [editor,edit]=useState<Editor|null>(null);
  const [goals,configure]=useState(false);
  const {cash,heat}=book.goal;
  const {logs,spent,unpaid,lo,hi,unknown,left,energy,caps}=daily(book,day);
  useEffect(()=>{window.scrollTo(0,0)},[picker,editor,sharing]);
  if(sharing)return <ShareJournal meals={meals} end={day} close={()=>share(false)}/>;
  if(picker)return <DiaryMenu meals={meals} day={day} repo={repo} recent={recent} favs={favs} params={params}
    close={()=>pick(false)} manual={slot=>{pick(false);edit({slot})}}/>;
  if(editor){
    const x=editor.entry;
    const area=findArea(x?.area||book.menuArea?.[x?.k||'']||'')?.slug??mealCenter(params).center.slug;
    return <section className="journal">
      <div className="journal-row"><button onClick={()=>edit(null)}>返回日誌</button><small>{day}</small></div>
      {!x&&<h1>自己記一餐</h1>}
      {x&&!x.shop&&!x.k&&<h1>{x.n}</h1>}
      {x&&(x.k||x.shop)&&<Origin x={x} repo={repo} area={area}/>}
      {x?<><p className="journal-summary">{x.slot}　{x.p==null?'金額待補':'實付 '+x.p+' 元'}<small>{hasEnergy(x)?(x.mode||'')+' '+range(x.lo,x.hi):'熱量待補'}</small></p>
        <EatAgain entry={book.logs.find(log=>log.id===x.id)??x} meals={meals}/>
        <details open={x.p==null||undefined}><summary>修改或刪除這筆紀錄</summary>
          <EntryForm meals={meals} editor={editor} day={day} close={()=>edit(null)}/>
        </details></>:<EntryForm meals={meals} editor={editor} day={day} close={()=>edit(null)}/>}
      {error&&<p role="alert">未儲存，請確認瀏覽器允許本機儲存。</p>}
    </section>
  }
  const choose=(date:string)=>{
    if(date&&date<=today&&date>='1900-01-01'){setDay(date===today?'':date);edit(null)}
  };
  return <section className="journal">
    <header className="journal-row"><h1>食物日誌</h1>
      <button onClick={()=>configure(!goals)} aria-expanded={goals}>{goals?'收起設定':'設定每日預算'}</button>
    </header>
    {error&&<p role="alert">無法讀寫本機紀錄，變更未儲存。請檢查瀏覽器設定。</p>}
    {goals&&<form className="journal-form" onSubmit={e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      if(meals.save(b=>{b.goal={cash:Number(data.get('cash')),heat:Number(data.get('heat'))}}))configure(false);
    }}>
      <div className="journal-cols">
        <label>每天餐費（元）<input type="number" min="1" max="100000" inputMode="numeric" name="cash" defaultValue={cash||''}/></label>
        <label>每天熱量（大卡）<input type="number" min="1" max="30000" inputMode="numeric" name="heat" defaultValue={heat||''}/></label>
      </div>
      <small>留空即可取消該項上限，週預算另計。</small>
      <button className="journal-primary">儲存設定</button>
    </form>}
    <div className="journal-row journal-date">
      <button aria-label="前一天" onClick={()=>choose(offsetDay(day,-1))}><ChevronLeft/></button>
      <input aria-label="日誌日期" type="date" value={day} min="1900-01-01" max={today} onChange={e=>choose(e.target.value)}/>
      <button disabled={day===today} aria-label="後一天" onClick={()=>choose(offsetDay(day,1))}><ChevronRight/></button>
      <button disabled={day===today} onClick={()=>choose(today)}>今天</button>
    </div>
    {logs[0]&&<EatAgain entry={logs[0]} meals={meals} caption/>}
    <div className="journal-summary" aria-live="polite">
      <div className="journal-cols">
        <div>{unpaid?'已知餐費':'已花費'}<strong>{unpaid&&unpaid===logs.length?'待補':spent+' 元'}</strong>
          {unpaid?unpaid+' 筆金額待補':left===null?'未設餐費上限':balance(left,' 元')}</div>
        <div>{unknown?'已知熱量':'總熱量'}<strong>{unknown&&unknown===logs.length?'待補':range(lo,hi)}</strong>
          {unknown?unknown+' 筆熱量待補':energy===null?'未設熱量上限':energy<0&&lo<=heat?'可能超出上限':lo===hi?balance(energy,' 大卡'):energy<0?'超出 '+range(lo-heat,hi-heat):'剩 '+range(energy,heat-lo)}</div>
      </div>
      {day===today&&(caps?<button className="journal-primary" onClick={()=>onFind({...params,
        budget:caps.budget??params.budget,kcal:caps.kcal,slot:logs.some(x=>x.slot==='午餐')?'dinner':params.slot??'lunch'
      })}>用剩餘預算找餐 · {caps.budget??params.budget} 元{caps.kcal?' / '+caps.kcal+' 大卡':''}內</button>:
      !!(cash||heat)&&<small>{(cash&&unpaid)||(heat&&unknown)?'補齊缺少的資料後，就能用餘額找下一餐。':'餘額低於搜尋下限，暫不套用。'}</small>)}
    </div>
    <button className="main-action" onClick={()=>pick(true)}>記一餐</button>
    {!logs.length&&<div className="empty-day"><p>{day===today?'今天':'這天'}還沒記餐</p><small>從菜單選一道，就能帶入店名、價格和已知熱量。</small></div>}
    {periods.map(t=>{
      const rows=logs.filter(x=>periods.includes(x.slot)?x.slot===t:t==='點心');
      if(!rows.length)return null;
      return <section key={t} className="journal-period">
        <h2>{t}</h2>
        {rows.map(x=><button key={x.id} className="journal-entry" onClick={()=>edit({slot:t,entry:x})}>
          <span>{x.n}<small>{x.shop}</small>{typeof x.wouldEatAgain==='boolean'&&<small>{x.wouldEatAgain?'✓ 會再吃':'✓ 不會再吃'}</small>}<small>{hasEnergy(x)?(x.mode||'')+' '+range(x.lo,x.hi):'熱量待補'}</small></span>
          <b>{x.p==null?'金額待補':x.p+' 元'}</b>
        </button>)}
      </section>
    })}
    <footer>
      {book.logs.some(x=>x.day<=day&&x.day>=offsetDay(day,-6))&&<button className="source-link" onClick={()=>share(true)}>做一張我的美食週記</button>}
      <small>紀錄只存於這個瀏覽器。{logs.length?'點餐點可查看來源與修改。':''}</small>
      <a href="/budget/?tab=log">完整紀錄與匯出 ›</a></footer>
  </section>
}
