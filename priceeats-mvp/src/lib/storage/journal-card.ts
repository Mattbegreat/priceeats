import type {Log} from './meal-book';
import {shopTitle} from '../search/menu-review';
import {offsetDay} from '../search/meal-picks';

export function shareable(logs:Log[],end:string,start=offsetDay(end,-6)){
  return logs.filter(x=>x.day>=start&&x.day<=end).sort((a,b)=>b.day.localeCompare(a.day));
}
// Narrow the data passed to both renderers. Do not embed the diary or deep links.
export function cardContent(logs:Log[],selection:string[],caption:string,shops:boolean,notes:Record<string,string>={}){
  return {caption:caption.trim().slice(0,60),items:selection.slice(0,7).flatMap(id=>{
    const x=logs.find(e=>e.id===id);
    return x?[{name:x.n,note:typeof notes[id]==='string'?notes[id].trim().slice(0,20):'',shop:shops&&x.shop?shopTitle(x.shop):''}]:[];
  })};
}
export function asText(card:ReturnType<typeof cardContent>){
  return ['我的美食週記',card.caption,...card.items.map(({name,shop,note},i)=>
    (i+1)+'. '+name+(shop?'｜'+shop:'')+(note?'\n'+note:'')),'食價登錄 PriceEats'].filter(Boolean).join('\n');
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
  const top=card.caption?y+54:272;
  const count=card.items.length;
  const artHeight=Math.max(0,Math.min(530,1240-top-count*168));
  // Print a small town skyline only when the post has room for it.
  if(artHeight>135){
    ctx.save();
    ctx.translate(70,top);
    const h=artHeight-22;
    ctx.beginPath();ctx.rect(0,0,940,h);ctx.clip();
    ctx.fillStyle='#d6e7e1';ctx.fillRect(0,0,940,h);
    ctx.fillStyle='#f4b755';ctx.beginPath();ctx.arc(735,h*.44,Math.min(h*.37,119),0,Math.PI*2);ctx.fill();
    const base=h*.91;
    ctx.lineWidth=4;ctx.lineJoin='round';ctx.strokeStyle=green;
    for(let i=0;i<15;i++){
      const x=i*68-24;
      const y=base-h*(.15+(i*13%8)*.052);
      ctx.fillStyle='#94b8ac';ctx.fillRect(x,y,68,h);
    }
    for(const [x,w,ratio] of [[-6,129,.34],[130,109,.46],[243,170,.28],[440,151,.4],[630,143,.29],[800,146,.39]]){
      const y=base-h*ratio;
      ctx.fillStyle='#fffaeb';ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h);
      ctx.fillStyle=green;ctx.fillRect(x-4,y-7,w+8,12);
      for(let j=x+16;j<x+w-18;j+=32)ctx.fillRect(j,y+16,16,Math.min(30,h*.11));
    }
    ctx.fillStyle=green;ctx.fillRect(0,base,940,h);
    const pin=Math.min(74,h*.21);
    ctx.translate(451,h*.28);ctx.scale(pin/74,pin/74);
    ctx.beginPath();ctx.arc(0,0,74,Math.PI*.78,Math.PI*2.22);ctx.lineTo(0,107);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff8e5';ctx.beginPath();ctx.arc(0,1,40,0,Math.PI);ctx.fill();
    ctx.lineWidth=6;ctx.strokeStyle='#fff8e5';ctx.lineCap='round';
    for(const x of [-15,4,23]){
      ctx.beginPath();ctx.moveTo(x,-11);ctx.bezierCurveTo(x+10,-21,x-10,-25,x,-36);ctx.stroke();
    }
    ctx.restore();
  }
  const start=top+(artHeight>135?artHeight:0);
  const step=(1240-start)/Math.max(1,count);
  card.items.forEach(({name,shop,note},i)=>{
    const pos=start+i*step;
    const roomy=step>155;
    const titleSize=roomy?(count<=2?62:50):39;
    const otherSize=roomy?35:27;
    const lines=[shop,note].filter(Boolean);
    const baseline=pos+(step+titleSize*.66-lines.length*(otherSize+7))/2;
    ctx.fillStyle='#c5d3c6';ctx.fillRect(70,pos,940,2);
    type(32,true);ctx.fillStyle=green;ctx.fillText('0'+(i+1),72,baseline);
    type(titleSize,true);ctx.fillStyle=ink;
    ctx.fillText(fit(name,829),168,baseline);
    lines.forEach((line,j)=>{
      type(otherSize);ctx.fillStyle=line===note?green:'#53675e';
      ctx.fillText(fit(line,829),168,baseline+(j+1)*(otherSize+7));
    });
  });
  ctx.fillStyle=green;ctx.fillRect(70,1260,940,3);type(28,true);ctx.fillText('一 週 的 味 道',70,1310);
  ctx.fillText('FOOD  JOURNAL',775,1310);
}
