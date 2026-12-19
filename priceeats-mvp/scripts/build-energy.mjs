// Export just the fields visible in the menu. No private credentials, submissions,
// source images, or user data in the output. Abort on partial reads.
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { AREAS } from '../src/data/areas.ts';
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
  let result=[],total;
  do {
    const target=url.replace(/\/$/,'')+'/rest/v1/'+table+'?'+query+'&order=id.asc&limit=1000&offset='+result.length;
    let rows,range;
    for(let attempt=0;attempt<3;attempt++){
      try{
        const res=await fetch(target,{headers:{apikey:anon,Authorization:'Bearer '+anon,Prefer:'count=exact'},signal:AbortSignal.timeout(30000)});
        if(!res.ok)throw Error('menu '+table+' '+res.status);
        range=res.headers.get('content-range')?.split('/')[1];
        rows=await res.json();break;
      }catch(e){if(attempt===2)throw e;await new Promise(r=>setTimeout(r,750*(1+attempt)))}
    }
    if(!Number.isSafeInteger(Number(range))||!rows.length)throw Error('Incomplete '+table);
    total??=Number(range);
    assert.equal(Number(range),total);
    result.push(...rows);
  } while(result.length<total);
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
    const base={food,categoryName};
    const orig=pilot(r.name,food.name);
    const side=!orig&&isSideDish(base),multi=isMultiServing(base);
    const val=energy(r.name,food.name,categoryName,side,multi);
    const k=orig&&!keys.has(orig.k)?orig.k:food.id;
    const v=latestVerification(food.price_verifications||[]);
    const u=v?updatedLabel(v.verified_at,freshnessOf(v.verified_at,date,true)):'日期待查';
    const extra=side||multi||['單點','飲料甜點'].includes(val.kind);
    const row={...val,s:r.name,n:food.name,p:food.price,u,k,area:r.center.slug,walk:walkMinutes(r.meters),extraItem:extra,multi};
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
    const main=a.filter(x=>!x.extraItem);
    const under=main.filter(x=>x.p<=100&&x.high<=600);
    const half=main.filter(x=>x.p<=100&&x.rice&&x.high>600&&x.high-Math.round(x.ricecal/2)<=600);
    const path='menu-'+slug+'.json';
    const payload=JSON.stringify(a);
    assert(Buffer.byteLength(payload)<24000000);
    writeFileSync(resolve(out,path),payload);
    stats.areas.push({slug,center,total:a.length,main:main.length,labels:a.filter(x=>x.brand).length,rough:a.filter(x=>x.rough).length,under:under.length,half:half.length});
  }
  writeFileSync(resolve(out,'coverage.json'),JSON.stringify(stats,null,2));
  console.log('Menu coverage',stats);
}
if(url&&anon)await run();
else if(process.env.CF_PAGES)throw Error('Public menu configuration required.');
else console.log('No public menu configured. Use the local pilot.');
