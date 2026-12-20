'use client';

import {useRef,useState,useMemo,useEffect} from 'react';
import {track} from '@/lib/analytics';
import type {Meals} from './MealFlow';
import {asText,cardContent,drawCard,shareable} from '@/lib/storage/journal-card';

export function ShareJournal({meals,end,start,close}:{meals:Meals;end:string;start?:string;close:()=>void}){
  const logs=useMemo(()=>shareable(meals.book.logs,end,start),[meals.book.logs,end,start]);
  const [ids,select]=useState(()=>logs.slice(0,7).reverse().map(x=>x.id));
  const [caption,write]=useState('');
  const [notes,annotate]=useState<Record<string,string>>({});
  const [shops,show]=useState(false);
  const [status,tell]=useState('');
  const [image,setImage]=useState<File>();
  const [fallback,copy]=useState(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  const card=useMemo(()=>cardContent(logs,ids,caption,shops,notes),[logs,ids,caption,shops,notes]);
  const text=asText(card);
  useEffect(()=>{
    let stale=false;
    setImage(undefined);tell('');copy(false);
    if(canvas.current&&card.items.length){
      drawCard(canvas.current,card);
      canvas.current.toBlob(blob=>{
        if(!stale&&blob)setImage(new File([blob],'PriceEats-food-journal.png',{type:'image/png'}));
      });
    }
    return ()=>{stale=true};
  },[card]);
  function download(){
    if(!image)return;
    const url=URL.createObjectURL(image);
    const a=document.createElement('a');
    a.href=url;a.download=image.name;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    track('journal_download');
    tell('已請瀏覽器下載圖片，可自行貼到社群。');
  }
  async function send(){
    if(!image)return;
    try{
      if(navigator.share&&navigator.canShare?.({files:[image]})){
        await navigator.share({files:[image]});track('journal_share');
      }else download();
    }catch(e){
      if((e as Error).name!=='AbortError')tell('此瀏覽器無法分享圖片，請改用下載。');
    }
  }
  return <section className="journal postcard">
    <div className="journal-row"><button onClick={close}>返回</button><small>只用已記錄的餐點</small></div>
    <h1>我的美食週記</h1>
    <details>
      <summary>選餐、排序與短評（{card.items.length} / 7）</summary>
      <small>依勾選順序排列。取消再勾選，可移到最後。</small>
      {logs.map(x=><div key={x.id}><label className="share-option">
        <input type="checkbox" checked={ids.includes(x.id)} disabled={!ids.includes(x.id)&&ids.length>=7}
          onChange={()=>select(ids.includes(x.id)?ids.filter(id=>id!==x.id):[...ids,x.id])}/>
        <span>{x.n}<small>{x.day.slice(5)}　{x.slot}　{x.shop}</small></span>
        {ids.includes(x.id)&&<b>{ids.indexOf(x.id)+1}</b>}
      </label>
      {ids.includes(x.id)&&<input className="caption" maxLength={20} aria-label={x.n+'短評'} placeholder="寫下這餐的味道（選填）" value={notes[x.id]??''}
        onChange={e=>annotate({...notes,[x.id]:e.target.value})}/>}</div>)}
      <label className="share-option"><input type="checkbox" checked={shops} onChange={()=>show(!shops)}/>顯示店名</label>
    </details>
    <input className="caption" aria-label="週記心得" maxLength={60} placeholder="寫一句自己的心得（選填）" value={caption} onChange={e=>write(e.target.value)}/>
    {card.items.length?<><canvas ref={canvas} aria-label="分享圖片預覽" role="img"/>
      <small>預設隱藏店名、日期、地址、花費與熱量。</small>
      <button disabled={!image} className="main-action" onClick={send}>分享週記圖片</button>
      <div className="journal-row"><button onClick={download} disabled={!image}>下載 PNG</button>
        <button onClick={async()=>{
          try{await navigator.clipboard.writeText(text);track('journal_copy');tell('已複製週記文字')}catch{copy(true)}
        }}>複製貼文文字</button></div>
      {fallback&&<textarea aria-label="貼文文字" readOnly value={text} onFocus={e=>e.target.select()}/>}
      <small role="status">{status}</small></>:<p>請先選一道吃過的餐點。</p>}
  </section>
}
