'use client';
import {useState,useEffect} from 'react';
import {buildIndex,toView,type FoodBase} from '@/lib/search/filter';
import {AREAS,findArea} from '@/data/areas';
import type {Repository} from '@/repositories';
import type {FoodView} from '@/types';

export function useMenu(repo:Repository,area:string,dist:number){
  const [result,update]=useState<{key:string;index?:FoodBase[];rows?:FoodView[];failed?:boolean}>();
  const [rev,retry]=useState(0);
  const key=area+'/'+dist+'/'+rev;
  useEffect(()=>{
    let cancelled=false;
    const center=findArea(area);
    if(!center)return;
    const date=new Date();
    repo.load(date,{center,radiusM:dist}).then(data=>{
      if(cancelled)return;
      const index=buildIndex(data,date);
      const rows=index.map(v=>toView(v,center)).filter(v=>v.distanceM<=dist);
      update({key,index,rows});
    }).catch(()=>{if(!cancelled)update({key,failed:true})});
    return ()=>{cancelled=true};
  },[repo,key,area,dist]);
  const current=result?.key===key?result:undefined;
  return {index:current?.index,rows:current?.rows,waiting:current?.failed?
    <button onClick={()=>retry(rev+1)}>菜單讀取失敗，重試</button>:!current?<p role="status">正在讀取菜單…</p>:null};
}
export function AreaSelect({value,onChange}:{value:string;onChange:(slug:string)=>void}){
  return <select aria-label="用餐地區" value={value} onChange={e=>onChange(e.target.value)}>
    {AREAS.map(a=><option key={a.slug} value={a.slug}>{a.center}</option>)}
  </select>
}
