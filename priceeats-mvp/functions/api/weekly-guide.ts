import {topics,validCopy} from '../../src/lib/guide-copy';

type Statement={bind:(...values:(string|number)[])=>Statement};
type Env={
  AI?:{run:(model:string,params:object)=>Promise<{response?:unknown;choices?:{message?:{content?:unknown}}[]}>};
  GUIDE_QUOTA?:{prepare:(sql:string)=>Statement;batch:(items:Statement[])=>Promise<{results:unknown[]}[]>};
};
// D1 serializes writes. Reserve before calling the model, including on timeout.
// The UTC day matches the Workers AI free allocation reset. Never retain meal data.
export const sql=[
  'CREATE TABLE IF NOT EXISTS guide_slots (client TEXT PRIMARY KEY, ts INTEGER NOT NULL)',
  'DELETE FROM guide_slots WHERE ts <= ?',
  'INSERT OR IGNORE INTO guide_slots(client,ts) SELECT ?,? WHERE (SELECT COUNT(*) FROM guide_slots WHERE ts >= ?) < 100 RETURNING ts'
];
const day=86400000;
export async function reserve(db:NonNullable<Env['GUIDE_QUOTA']>,client:string,now:number){
  const batch=await db.batch([db.prepare(sql[0]),db.prepare(sql[1]).bind(now-7*day),
    db.prepare(sql[2]).bind(client,now,now-now%day)]);
  return batch[2].results.length===1;
}
const reply=(data:object,status=200)=>new Response(JSON.stringify(data),{
  status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}
});
export async function onRequest({request,env}:{request:Request;env:Env}){
  const url=new URL(request.url);
  const ready=url.hostname==='priceeats.pages.dev'&&!!env.AI&&!!env.GUIDE_QUOTA;
  if(request.method==='GET')return reply({mode:ready?'hybrid':'local'});
  if(request.method!=='POST'||request.headers.get('Origin')!==url.origin||
    request.headers.get('Content-Type')!=='application/json'||!request.body||
    !/^[1-9]\d{0,2}$/.test(request.headers.get('Content-Length')??''))return reply({},400);
  if(!ready)return reply({mode:'local'});
  try{
    const {client,meals}=await request.json() as {client:string;meals:string[]};
    if(typeof client!=='string'||!/^[a-f0-9]{32}$/.test(client)||!Array.isArray(meals)||!meals.length||
      meals.length>7||!meals.every(x=>topics.some(t=>t===x)))return reply({},400);
    if(!await reserve(env.GUIDE_QUOTA!,client,Date.now()))return reply({mode:'limit'});
    const output=await env.AI!.run('@cf/google/gemma-4-26b-a4b-it',{
      messages:[{role:'system',content:'你是台灣散步專欄編輯。根據按順序排列的午餐類型，寫一段繁體中文旅行誌開場，將沿途觀察和其中一道午餐連起來，最後邀請讀者用一句話記錄。只用第二人稱，四十五至八十個繁體中文字，單段純文字，不加標題、數字或符號。不可虛構地名、商家、見聞、配料、口感、評價、價格、營業或健康資訊。'},
        {role:'user',content:meals.join('、')}],max_completion_tokens:512,temperature:0.65
    });
    const value=output.response??output.choices?.[0]?.message?.content;
    const copy=typeof value==='string'?value.trim():'';
    if(validCopy(copy)&&meals.some(t=>copy.includes(t)))return reply({mode:'ai',copy});
  }catch{ /* fail closed on quota, binding or model errors */ }
  return reply({mode:'fallback'});
}
