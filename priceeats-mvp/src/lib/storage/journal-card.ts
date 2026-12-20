import type {Log} from './meal-book';
import {shopTitle} from '../search/menu-review';
import {offsetDay} from '../search/meal-picks';

export function shareable(logs:Log[],end:string,start=offsetDay(end,-6)){
  return logs.filter(x=>x.day>=start&&x.day<=end).sort((a,b)=>b.day.localeCompare(a.day));
}
// Narrow the data passed to both renderers. Do not embed the diary or deep links.
export function cardContent(logs:Log[],selection:string[],caption:string,shops:boolean){
  return {caption:caption.trim().slice(0,60),items:selection.slice(0,7).flatMap(id=>{
    const x=logs.find(e=>e.id===id);
    return x?[{name:x.n,shop:shops&&x.shop?shopTitle(x.shop):''}]:[];
  })};
}
export function asText(card:ReturnType<typeof cardContent>){
  return ['我的美食週記',card.caption,...card.items.map(({name,shop},i)=>
    (i+1)+'. '+name+(shop?'｜'+shop:'')),'食價登錄 PriceEats'].filter(Boolean).join('\n');
}
export function drawCard(canvas:HTMLCanvasElement,card:ReturnType<typeof cardContent>){
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  canvas.width=1080;canvas.height=1350;
  function type(size:number,bold=false){
    ctx!.font=(bold?'700 ':'400 ')+size+'px "PingFang TC","Noto Sans TC",sans-serif';
  }
  function fit(s:string,width:number){
    const letters=Array.from(s);
    if(ctx!.measureText(s).width<=width)return s;
    while(letters.length&&ctx!.measureText(letters.join('')+'…').width>width)letters.pop();
    return letters.join('')+'…';
  }
  const green='#0b614e',ink='#16392f';
  ctx.fillStyle='#faf6ea';ctx.fillRect(0,0,1080,1350);
  ctx.fillStyle=green;ctx.fillRect(0,0,1080,24);
  type(30,true);ctx.fillText('P R I C E E A T S    /    食 價 登 錄',70,101);
  type(82,true);ctx.fillStyle=ink;ctx.fillText('我的美食週記',64,213);
  ctx.strokeStyle=green;ctx.lineWidth=5;
  ctx.beginPath();ctx.arc(908,154,81,0,2*Math.PI);ctx.stroke();
  type(52,true);ctx.fillStyle=green;ctx.fillText(String(card.items.length)+' 餐',858,171);
  type(36);ctx.fillStyle='#475b54';
  let line='',y=302;
  for(const ch of card.caption){
    if(ctx.measureText(line+ch).width>934){ctx.fillText(line,70,y);y+=51;line=''}
    line+=ch;
  }
  ctx.fillText(line,70,y);
  const top=card.caption?Math.max(y+50,385):295;
  const step=Math.min(238,(1240-top)/Math.max(1,card.items.length));
  const start=top+Math.max(0,1240-top-step*card.items.length)*0.37;
  card.items.forEach(({name,shop},i)=>{
    const pos=start+i*step;
    ctx.fillStyle='#c5d3c6';ctx.fillRect(70,pos,940,2);
    type(32,true);ctx.fillStyle=green;ctx.fillText('0'+(i+1),72,pos+step*.5+10);
    type(step>145?54:43,true);ctx.fillStyle=ink;
    ctx.fillText(fit(name,829),168,pos+step*.5+(shop?-1:16));
    if(shop){type(30);ctx.fillStyle='#53675e';ctx.fillText(fit(shop,829),168,pos+step*.5+42)}
  });
  ctx.fillStyle=green;ctx.fillRect(70,1260,940,3);type(28,true);ctx.fillText('一 週 的 味 道',70,1310);
  ctx.fillText('FOOD  JOURNAL',775,1310);
}
