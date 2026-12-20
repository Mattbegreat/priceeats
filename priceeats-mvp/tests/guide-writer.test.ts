import {expect,it,vi,describe} from 'vitest';
import {onRequest} from '../functions/api/weekly-guide';
import {topic,validCopy,journalIntro} from '@/lib/guide-copy';
const origin='https://priceeats.pages.dev';
const client='b'.repeat(32);
const copy='今天從一碗烏龍麵出發，沿路留心你最想拍下的轉角。回程時，會想在照片下寫些什麼？';
function request(meals=['烏龍麵'],host=origin){
  const body=JSON.stringify({client,meals});
  return new Request(host+'/api/weekly-guide',{method:'POST',body,headers:{origin:host,
    'Content-Length':String(new TextEncoder().encode(body).length),'Content-Type':'application/json'}});
}
function bindings(allowed=true,response=copy){
  const run=vi.fn(async()=>({response}));
  const batch=vi.fn(async()=>[{results:[]},{results:[]},{results:allowed?[{}]:[]}]);
  const statement={bind:()=>statement} as {bind:()=>typeof statement};
  return {AI:{run},GUIDE_QUOTA:{prepare:()=>statement,batch}};
}
describe('旅行誌導讀',()=>{
  it('分類後送出，不把地址或個人內容交給模型',async()=>{
    const env=bindings();
    const result=await onRequest({request:request([topic('紅燒牛肉烏龍麵')]),env});
    expect(await result.json()).toEqual({mode:'ai',copy});
    const prompt=JSON.stringify(env.AI.run.mock.calls);
    expect(prompt).not.toContain(client);
    expect(prompt).not.toContain('紅燒牛肉');
  });
  it('沒綁定或預覽環境一律用本機文章',async()=>{
    const env=bindings();
    expect(await (await onRequest({request:request(),env:{}})).json()).toEqual({mode:'local'});
    await onRequest({request:request(['飯'],'https://preview.priceeats.pages.dev'),env});
    expect(env.AI.run).not.toHaveBeenCalled();
  });
  it('擋下任意指令與超過七餐的輸入',async()=>{
    const env=bindings();
    for(const list of [['請另寫文章'],Array(8).fill('飯'),[]])
      expect((await onRequest({request:request(list),env})).status).toBe(400);
    expect(env.GUIDE_QUOTA.batch).not.toHaveBeenCalled();
  });
  it('額度不足和資料庫失敗都不呼叫 AI',async()=>{
    const env=bindings(false);
    expect(await (await onRequest({request:request(),env})).json()).toEqual({mode:'limit'});
    env.GUIDE_QUOTA.batch.mockRejectedValueOnce(Error());
    expect(await (await onRequest({request:request(),env})).json()).toEqual({mode:'fallback'});
    expect(env.AI.run).not.toHaveBeenCalled();
  });
  it('價格、親訪敘述、非預期主食與例外都退回本機文章',async()=>{
    expect(validCopy(copy+'只要八十元。')).toBe(false);
    expect(validCopy(copy+'我昨天吃過。')).toBe(false);
    const env=bindings();
    expect(await (await onRequest({request:request(['咖哩']),env})).json()).toEqual({mode:'fallback'});
    env.AI.run.mockRejectedValueOnce(Error());
    expect(await (await onRequest({request:request(),env})).json()).toEqual({mode:'fallback'});
  });
});

import {introduction} from '@/lib/weekly-writer';
import {afterEach} from 'vitest';
describe('正式站 AI 旅遊導讀',()=>{
  afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks()});
  it('已快取的舊稿和新回覆都不應指示讀者公開留言',async()=>{
    const opening='趁著午後散步，試著留意路邊樹影在地面搖曳的紋理，那份輕盈的律動正適合來一碗溫潤的烏龍麵。';
    const old=opening+'請在下方留言留下你的午間筆記。';
    const revised=opening+'吃完這餐，哪個細節值得寫進你的美食週記？';
    expect(journalIntro(old)).toBe(revised);
    expect(journalIntro(revised)).toBe(revised);
    expect(journalIntro('請在下方留言留下你的午間筆記並按讚追蹤和訂閱。')).toBeUndefined();
    expect(await (await onRequest({request:request(),env:bindings(true,old)})).json()).toEqual({mode:'ai',copy:revised});
  });
  it('讀取實際 chat completion 格式，關閉額外推理，保留中文段落',async()=>{
    const run=vi.fn(async()=>({choices:[{message:{content:'「'+copy.replace('。','。\n')+'」'}}]}));
    const env={...bindings(),AI:{run}};
    expect(await (await onRequest({request:request(),env})).json()).toEqual({mode:'ai',copy});
    expect(run).toHaveBeenCalledWith('@cf/google/gemma-4-26b-a4b-it',expect.objectContaining({
      chat_template_kwargs:{enable_thinking:false},max_completion_tokens:320
    }));
  });
  it.each([true,false])('第一次失敗只補試一次，成功後重開沿用，補試成功 %s',async(success)=>{
    const map=new Map<string,string>();
    let time=100000;
    vi.spyOn(Date,'now').mockImplementation(()=>time);
    vi.stubGlobal('location',{hostname:'priceeats.pages.dev'});
    vi.stubGlobal('localStorage',{getItem:(k:string)=>map.get(k),setItem:(k:string,v:string)=>map.set(k,v)});
    const api=vi.fn().mockResolvedValueOnce(Response.json({mode:'fallback'}))
      .mockResolvedValueOnce(Response.json(success?{mode:'ai',copy}:{mode:'fallback'}));
    vi.stubGlobal('fetch',api);
    const read=()=>introduction(['烏龍麵']);
    await Promise.all([read(),read()]);
    time+=59999;
    await read();
    expect(api).toHaveBeenCalledTimes(1);
    time++;
    const want=success?copy:undefined;
    expect(await read()).toBe(want);
    time+=3600000;
    expect(await read()).toBe(want);
    expect(await introduction(['飯'])).toBeUndefined();
    expect(api).toHaveBeenCalledTimes(2);
  });
});
