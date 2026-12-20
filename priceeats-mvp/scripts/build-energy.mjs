// Export just the fields visible in the menu. No private credentials, submissions,
// source images, or user data in the output. Abort on partial reads.
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { AREAS } from '../src/data/areas.ts';
import { pendingReason, unreliable } from '../src/lib/search/menu-review.ts';
import { energy, pilot } from '../src/lib/energy.ts';
import { mealCenter } from '../src/lib/energy-area.ts';
import { isSideDish } from '../src/lib/search/side-dish.ts';
import { isMultiServing } from '../src/lib/search/multi-serving.ts';
import { latestVerification } from '../src/lib/pricing/verification.ts';
import { freshnessOf, updatedLabel } from '../src/lib/pricing/freshness.ts';
import { walkMinutes } from '../src/lib/geo/walk.ts';

const url=process.env.NEXT_PUBLIC_SUPABASE_URL, anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const date=new Date();
const out=resolve(process.argv[2]||'out/budget');
const stats={date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(date),areas:[],stores:0,total:0,labels:0,rough:0,pilot:0,groups:{}};
const lists=Object.fromEntries(AREAS.map(a=>[a.slug,[]]));
async function get(table,query){
  // Each food expands to its price history. Keep the two preview builds from
  // saturating the same source and avoid retrying a failed page in lockstep.
  const size=table==='foods'?500:1000;
  async function page(offset){

    const target=url.replace(/\/$/,'')+'/rest/v1/'+table+'?'+query+'&order=id.asc&limit='+size+'&offset='+offset;
    let rows,range;
    for(let attempt=0;attempt<4;attempt++){
      try{
        const res=await fetch(target,{headers:{apikey:anon,Authorization:'Bearer '+anon,...(offset===0?{Prefer:'count=exact'}:{})},signal:AbortSignal.timeout(30000)});
        if(!res.ok){
          const error=Error('menu '+table+' '+res.status);
          error.permanent=res.status<500&&![408,429].includes(res.status);
          throw error;
        }
        range=res.headers.get('content-range')?.split('/')[1];
        rows=await res.json();break;
      }catch(e){
        if(attempt===3||e.permanent)throw e;
        const delay=1500*2**attempt+Math.floor(Math.random()*750);
        console.warn('Retry menu page',table,offset,'in',delay,'ms');
        await new Promise(r=>setTimeout(r,delay));
      }
    }
    if(!rows?.length)throw Error('Incomplete '+table);
    return {rows,total:Number(range)};
  }
  const {rows,total}=await page(0);
  if(!Number.isSafeInteger(total)||!rows.length)throw Error('Missing menu total: '+table);
  const chunks=[rows];
  let next=1;
  async function worker(){
    while(next*rows.length<total){
      const i=next++;chunks[i]=(await page(i*rows.length)).rows;
    }
  }
  await Promise.all(Array.from({length:table==='foods'?2:3},worker));
  const result=chunks.flat();
  assert.equal(result.length,total);
  assert.equal(new Set(result.map(x=>x.id)).size,total);
  return result;
}
async function run(){
  const [categories,restaurants,foods]=await Promise.all([
    get('categories','select=id,name'),
    get('restaurants','select=id,name,latitude,longitude&is_test_data=eq.false'),
    get('foods','select=id,name,price,category_id,restaurant_id,price_verifications(verification_status,verified_at)&is_available=eq.true')
  ]);
  const cats=new Map(categories.map(c=>[c.id,c.name]));
  const shops=new Map(restaurants.map(r=>[r.id,{...r,...mealCenter({lat:r.latitude,lng:r.longitude})}]));
  const allShops=new Set(),keys=new Set();
  for(const food of foods){
    const r=shops.get(food.restaurant_id);
    if(!r)continue;
    allShops.add(r.id);
    const categoryName=cats.get(food.category_id)||'其他';
    const base={food,categoryName,restaurant:r};
    const orig=pilot(r.name,food.name);
    const side=isSideDish(base),multi=isMultiServing(base);
    const val=energy(r.name,food.name,categoryName,side,multi);
    const k=orig&&!keys.has(orig.k)?orig.k:food.id;
    const v=latestVerification(food.price_verifications||[]);
    const u=v?updatedLabel(v.verified_at,freshnessOf(v.verified_at,date,true)):'日期待查';
    const extra=side||multi||['單點','飲料甜點'].includes(val.kind);
    const hidden=!!pendingReason(r.name,food.name)||unreliable(food.name,val);
    const row={...val,...(hidden?{hiddenEnergy:true,rough:true,brand:false,rice:false}:{}),s:r.name,n:food.name,p:food.price,u,k,area:r.center.slug,walk:walkMinutes(r.meters),extraItem:extra,multi};
    assert(!keys.has(k)&&/^[a-z0-9-]+$/i.test(k));
    assert(Number.isFinite(row.p)&&Number.isFinite(row.walk)&&row.low>=0&&row.low<=row.mid&&row.mid<=row.high&&row.high>0);
    assert(!(row.rice&&/炒飯|拌飯/.test(row.n)));
    keys.add(k);
    lists[r.center.slug].push(row);
    stats.total++;
    stats.pilot+=Number(k!==food.id);
    stats.labels+=Number(row.brand);
    stats.rough+=Number(row.rough);
    stats.groups[row.g]=(stats.groups[row.g]||0)+1;
  }
  assert.equal(stats.total,foods.filter(f=>shops.has(f.restaurant_id)).length);
  stats.stores=allShops.size;
  assert(stats.total>=200);
  mkdirSync(out,{recursive:true});
  for(const {slug,center} of AREAS){
    const a=lists[slug];assert(a.length>0);
    const main=a.filter(x=>!x.extraItem&&!x.hiddenEnergy);
    const under=main.filter(x=>x.p<=100&&x.high<=600);
    const halfHigh=x=>{const cut=Math.round(x.ricecal/2);return x.high-cut+(x.brand?Math.ceil(cut*.35):0)};
    const half=main.filter(x=>x.p<=100&&x.rice&&x.high>600&&halfHigh(x)<=600);
    const path='menu-'+slug+'.json';
    const payload=JSON.stringify(a);
    assert(Buffer.byteLength(payload)<24000000);
    writeFileSync(resolve(out,path),payload);
    const scenarios={};
    for(const [p,h] of [[80,500],[100,600],[120,600],[150,600],[200,600],[100,800]]){
      const full=main.filter(x=>x.p<=p&&x.high<=h).length;
      const reduced=main.filter(x=>x.p<=p&&x.rice&&x.high>h&&halfHigh(x)<=h).length;
      scenarios[p+'-'+h]=[full,reduced];
    }
    stats.areas.push({slug,center,scenarios,total:a.length,main:main.length,labels:a.filter(x=>x.brand).length,rough:a.filter(x=>x.rough).length,under:under.length,half:half.length});
  }
  // A diagnostic replay on known labels, not an independent validation set.
  const refs=new Map();
  for(const row of Object.values(lists).flat()){
    if(!row.brand)continue;
    const id=row.src+'|'+row.n;
    if(refs.has(id))continue;
    const raw=energy('',row.n,row.kind,false,false);
    refs.set(id,{name:row.n,src:row.src,url:row.url,label:row.mid,mid:raw.mid,lo:raw.low,hi:raw.high});
  }
  const checks=Array.from(refs.values());
  const mean=fn=>Number((checks.reduce((s,x)=>s+fn(x),0)/checks.length).toFixed(1));
  if(checks.length){
    stats.review={n:checks.length,mae:mean(x=>Math.abs(x.mid-x.label)),mape:mean(x=>100*Math.abs(x.mid-x.label)/x.label),
      within:checks.filter(x=>x.lo<=x.label&&x.hi>=x.label).length,
      at600:checks.filter(x=>x.hi<=600&&x.label>600).length,
      width:mean(x=>x.hi-x.lo)};
    writeFileSync(resolve(out,'review.json'),JSON.stringify(checks,null,2));
  }
  writeFileSync(resolve(out,'coverage.json'),JSON.stringify(stats,null,2));
  console.log('Menu coverage',stats);
}
if(url&&anon)await run();
else if(process.env.CF_PAGES)throw Error('Public menu configuration required.');
else console.log('No public menu configured. Use the local pilot.');
