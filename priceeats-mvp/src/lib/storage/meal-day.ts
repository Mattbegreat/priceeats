import type {Book,Log} from './meal-book';

export const periods=['早餐','午餐','晚餐','點心'];
export function hasEnergy(x:Log):x is Log & {lo:number;hi:number}{
  return !x.unknown && Number.isFinite(x.lo) && Number.isFinite(x.hi)
    && Number(x.lo)>=0 && Number(x.hi)>0 && Number(x.hi)>=Number(x.lo);
}
export function daily(b:Book,day:string){
  const logs=b.logs.filter(x=>x.day===day);
  let spent=0, unpaid=0, lo=0, hi=0, unknown=0;
  for(const x of logs){
    if(x.p==null||x.p<0) unpaid++;
    else spent+=x.p;
    if(hasEnergy(x)){lo+=x.lo;hi+=x.hi}
    else unknown++;
  }
  const {cash,heat}=b.goal;
  const left=cash>0&&!unpaid?cash-spent:null;
  const energy=heat>0&&!unknown?heat-hi:null;
  // Never silently loosen an incomplete or exhausted cap.
  const canApply=!!(cash||heat)&&(!cash||(left!==null&&left>0))&&(!heat||(energy!==null&&energy>=300));
  const caps=canApply?{
    budget:left===null?undefined:Math.min(2000,left),
    kcal:energy===null?undefined:Math.min(1600,Math.floor(energy/50)*50)
  }:null;
  return {logs,spent,unpaid,lo,hi,unknown,left,energy,caps};
}

export function manualEntry(b:Book,day:string,id:string,values:{slot:string;n:string;p:number|null;actual:number},edit:boolean){
  const {n,slot,p,actual}=values;
  const old=b.logs.find(x=>x.id===id);
  if(edit&&!old)throw Error('紀錄已移除');
  const entry=old??{id,day,n,p,slot,k:'',rice:false,egg:false,portion:1,drink:0};
  Object.assign(entry,{slot,n,p});
  // A price-only correction must preserve the original portion and energy range.
  if(!old||actual||old.actual){
    Object.assign(entry,{actual,lo:actual,hi:actual,unknown:!actual,mode:actual?'自填':'熱量待補'});
  }
  if(!old)b.logs.unshift(entry);
}
