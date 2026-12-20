import {validCopy,journalIntro} from './guide-copy';
import {track} from './analytics';

const key='pe-weekly-writer-v1';
const duration=7*86400000;
type Entry={client:string;at:number;signature:string;copy?:string;retry?:boolean};
const retryDelay=60000;
const pending=new Map<string,Promise<string|undefined>>();
// No permanent account identifier. Only the random weekly quota key goes to D1.
export async function introduction(meals:string[]):Promise<string|undefined>{
  if(!meals.length||location.hostname!=='priceeats.pages.dev')return;
  try{
    const signature=meals.join('|');
    const saved=JSON.parse(localStorage.getItem(key)??'null') as Entry|null;
    const at=Date.now();
    const current=!!saved&&at>=saved.at&&at-saved.at<duration;
    if(current){
      if(saved.signature!==signature)return;
      if(validCopy(saved.copy))return journalIntro(saved.copy);
      // An interrupted or rejected response is not a delivered article. Allow
      // one recovery on a later visit. Both requests consume a global slot.
      if(saved.retry||at-saved.at<retryDelay||pending.has(signature))return pending.get(signature);
    }
    const client=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
    const entry:Entry={client,at,signature,retry:current};
    localStorage.setItem(key,JSON.stringify(entry));
    const work=write(entry,meals).finally(()=>pending.delete(signature));
    pending.set(signature,work);
    return work;
  }catch{return}
}
async function write(entry:Entry,meals:string[]){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),25000);
  try{
    const response=await fetch('/api/weekly-guide',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({client:entry.client,meals}),signal:controller.signal,credentials:'omit',referrerPolicy:'origin'});
    if(!response.ok)throw Error();
    const {mode,copy}=await response.json();
    const introductionText=journalIntro(copy);
    if(mode==='ai'&&introductionText){
      if(JSON.parse(localStorage.getItem(key)??'null')?.client===entry.client)
        localStorage.setItem(key,JSON.stringify({...entry,copy:introductionText}));
      track('guide_ai_ready');
      return introductionText;
    }
    // An unbound deployment has not used a slot. Allow a later visit after activation.
    if(mode==='local'&&JSON.parse(localStorage.getItem(key)??'null')?.client===entry.client)localStorage.removeItem(key);
    track(mode==='limit'?'guide_ai_limit':mode==='local'?'guide_local':'guide_ai_fallback');
  }catch{track('guide_ai_fallback')}finally{clearTimeout(timer)}
}
