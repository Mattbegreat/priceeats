'use client';
import { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import type { energy } from '@/lib/energy';
import { estimateDescription, suggestions } from '@/lib/meal-assist';

export function MealAssist({name,base,link}:{name:string;base:ReturnType<typeof energy>;link:string}){
  const [text,setText]=useState(name);
  const [qty,setQty]=useState(1);
  const [photo,setPhoto]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [photoMessage,setPhotoMessage]=useState('');
  const [error,setError]=useState('');
  const [answer,setAnswer]=useState<ReturnType<typeof estimateDescription>>();
  const file=useRef<HTMLInputElement>(null);
  const turn=useRef(0);
  function reset(){setAnswer(undefined);setError('')}
  async function recognize(image:File){
    reset();setBusy(true);setPhoto([]);setPhotoMessage('正在這台裝置上辨識餐點…');
    const revision=++turn.current;
    const timeout=window.setTimeout(()=>{
      turn.current++;setBusy(false);setPhotoMessage('辨識逾時，請直接輸入餐名。');
    },45000);
    try{
      const list=await suggestions(image);
      if(revision!==turn.current)return;
      setPhoto(list);
      setPhotoMessage(list.length?'照片看起來像這些餐點。點選符合的餐名，或自行修改。':'認不出這道餐點，請直接輸入名稱。');
    }catch(err){if(revision===turn.current)setPhotoMessage((err as Error).message)}
    finally{window.clearTimeout(timeout);if(revision===turn.current)setBusy(false)}
  }
  function estimate(){
    reset();
    try{const a=estimateDescription(text,qty,name,base);setQty(a.portion);setAnswer(a)}
    catch(err){setError((err as Error).message)}
  }
  function useDraft(){
    if(!answer)return;
    const query=new URLSearchParams(link);
    const {low,high,n,portion,egg,original,other}=answer;
    try{
      sessionStorage.setItem('pe-assist',JSON.stringify({k:query.get('dish'),time:Date.now(),n,low,high,portion,egg,original,other}));
      query.set('draft','1');
      window.location.assign('/budget/?'+query);
    }catch{setError('這個瀏覽器無法暫存試算，請改用下方的記餐入口。')}
  }
  return (
    <details className="meal-assist">
      <summary>拍照或輸入餐名估熱量</summary>
      <div className="rounded-xl border border-edge p-3">
        <label className="block text-sm font-bold">餐名或描述
          <input type="text" maxLength={90} autoComplete="off" value={text} onChange={e=>{reset();setText(e.target.value)}} placeholder="雞腿便當，飯減半，加蛋" />
        </label>
        <p className="mt-1 text-sm text-carbon">可寫「白飯 150 克」、「飯減半」、「不喝湯」或「加蛋」。</p>
        <input type="file" accept="image/*" hidden ref={file} onChange={e=>{
          const selected=e.currentTarget.files?.[0];e.currentTarget.value='';
          if(selected)void recognize(selected);
        }}/>
        <button type="button" disabled={busy} onClick={()=>file.current?.click()} className="link-brand gap-2 text-[15px]"><Camera size={17} aria-hidden/>拍照或選照片</button>
        <p className="text-sm text-carbon" role="status">{photoMessage||'照片只在裝置上辨識餐名。首次需下載約 30 MB。'}</p>
        {photo.map(label=><button type="button" key={label} className="opt mr-2 mt-2" onClick={()=>{reset();setText(label);setQty(1);setPhoto([]);setPhotoMessage('已套用餐名，請確認份量。')}}>{label}</button>)}
        <label className="my-3 flex items-center justify-between gap-2 text-sm font-bold">吃了多少
          <select value={qty} onChange={e=>{reset();setQty(+e.target.value)}}>
            <option value={0.25}>四分之一</option><option value={0.5}>半份</option>
            <option value={0.75}>四分之三</option><option value={1}>整份</option>
            <option value={1.5}>一份半</option><option value={2}>兩份</option>
          </select>
        </label>
        {!answer&&<button type="button" className="btn-ink min-h-[44px] w-full" disabled={!text.trim()} onClick={estimate}>確認餐名與份量，試算</button>}
        {error&&<p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
        {answer&&<div aria-live="polite">
          <strong className="block text-lg text-store">{answer.rough?'粗估':'約'} {answer.lo===answer.hi?answer.lo:answer.lo+'–'+answer.hi} 大卡</strong>
          <p className="my-2 text-sm text-carbon">{answer.why}。份量和用油會影響結果。</p>
          <button type="button" onClick={useDraft} className="btn-ink min-h-[44px] w-full">帶入用餐紀錄</button>
        </div>}
      </div>
    </details>
  );
}
