import {topics,journalIntro} from '../../src/lib/guide-copy';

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
    // Use the most specific known topic. The writer receives no free-form input.
    const focus=meals.reduce((a,b)=>b.length>a.length?b:a);
    const output=await env.AI!.run('@cf/google/gemma-4-26b-a4b-it',{
      messages:[{role:'system',content:'你是台灣午休旅行誌編輯，只輸出一段繁體中文，兩三句約六十字。以「你」邀讀者散步時觀察一個細節，自然地連到指定午餐，結尾問讀者想把哪個細節寫進自己的美食週記。這是私人日誌，禁止留言、按讚、追蹤等社群或介面操作指示。必須原樣寫出指定餐點。只用中文和全形標點。不要標題、引號、數字、地名、店家、招牌、親身體驗、配料、評價、營養或價格。'},
        {role:'user',content:'指定餐點：'+focus+'。本週依序是'+meals.join('、')+'。'}],
      chat_template_kwargs:{enable_thinking:false},max_completion_tokens:320,temperature:0.55
    });
    const raw=output.choices?.[0]?.message?.content??output.response;
    const normalized=typeof raw==='string'?raw.trim().replace(/^[「“"](.+)[」”"]$/su,'$1')
      .replace(/\s+/gu,'').replace(/,/g,'，').replace(/\?/g,'？').replace(/!/g,'！').replace(/\.$/,'。'):'';
    const copy=journalIntro(normalized);
    if(copy&&meals.some(t=>copy.includes(t)))return reply({mode:'ai',copy});
    console.warn(copy?'guide_invalid_copy':'guide_empty_copy');
  }catch{console.warn('guide_binding_failure')}
  return reply({mode:'fallback'});
}
