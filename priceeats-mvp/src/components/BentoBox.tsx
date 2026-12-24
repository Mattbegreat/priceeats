'use client';
import {useId,useLayoutEffect,useRef,type CSSProperties,type ReactNode,type Ref} from 'react';
import styles from './BentoBox.module.css';

export type BentoPhase='closed'|'opening'|'open'|'empty';
export type BentoSpeed='full'|'daily'|'fast'|'none';
export const BENTO_MS:Record<BentoSpeed,number>={full:4000,daily:2200,fast:800,none:0};
/** 一週七種包裝，索引＝星期 (0 是星期日) */
export const WRAPS=['磨石子','茄芷袋','花磚','鐵窗花','木片','花布','帆布'] as const;
export interface BentoResult{name:string;price:number;shop:string;walk:number}

const INK='#073F31';

function Wrap({day,id}:{day:number;id:string}){
  const tile=(w:number,h:number,children:ReactNode)=>
    <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">{children}</pattern>;
  switch(day){
    case 0:return tile(96,96,<>
      <rect width="96" height="96" fill="#1F9C8E"/>
      <path d="M8 10l15-4 6 11-13 7z M58 4l12 6-5 13-10-7z M37 33l18-3 3 13-14 8z M6 55l11-6 8 14-14 5z M70 46l17 5-8 14-12-6z M30 72l13 4-3 14-15-5z M62 76l16-3 2 12-12 6z" fill="#FFF6E3"/>
      <path d="M33 9l9 4-7 8z M76 28l11-4 1 12z M18 36l8 5-9 7z M49 62l10-4 2 10z M86 82l8-6v13z M4 82l9 2-6 9z" fill="#F2B829"/>
      <path d="M23 27l9-2-2 10z M64 30l7 7-9 4z M42 54l6 6-9 3z M14 74l9-3 0 10z M90 8l5 9-10 1z" fill="#F0654A"/>
      <g fill={INK}><circle cx="49" cy="17" r="3"/><circle cx="68" cy="68" r="4"/><circle cx="4" cy="30" r="3"/><circle cx="53" cy="87" r="2.5"/></g>
    </>);
    case 1:return tile(72,72,<>
      <rect width="72" height="72" fill="#1E8A4F"/>
      <path d="M8 0h14v72H8z" fill="#D9342B"/><path d="M40 0h14v72H40z" fill="#1D5DB8"/>
      <path d="M0 8h72v14H0z" fill="#D9342B"/><path d="M0 40h72v14H0z" fill="#1D5DB8"/>
      <path d="M8 8h14v14H8z M40 40h14v14H40z" fill="#F5F1E6"/>
      <path d="M40 8h14v14H40z M8 40h14v14H8z" fill="#7A2E86"/>
      <path d="M0 3h72M0 31h72M0 63h72M3 0v72M31 0v72M63 0v72" stroke="#F2B829" strokeWidth="2.5" strokeDasharray="6 3"/>
    </>);
    case 2:return tile(70,70,<>
      <rect width="70" height="70" fill="#FFFDF7"/>
      <g fill="#1D5DB8" stroke={INK} strokeWidth="2" strokeLinejoin="round">
        <path d="M35 35C22 26 24 10 35 4c11 6 13 22 0 31z"/><path d="M35 35C48 44 46 60 35 66c-11-6-13-22 0-31z"/>
        <path d="M35 35C26 48 10 46 4 35c6-11 22-13 31 0z"/><path d="M35 35C44 22 60 24 66 35c-6 11-22 13-31 0z"/>
      </g>
      <circle cx="35" cy="35" r="8" fill="#F2B829" stroke={INK} strokeWidth="2"/>
      <g fill="#1E8A4F"><circle cx="0" cy="0" r="15"/><circle cx="70" cy="0" r="15"/><circle cx="0" cy="70" r="15"/><circle cx="70" cy="70" r="15"/></g>
      <g fill="#F0654A"><circle cx="0" cy="0" r="7"/><circle cx="70" cy="0" r="7"/><circle cx="0" cy="70" r="7"/><circle cx="70" cy="70" r="7"/></g>
      <path d="M0 0h70v70H0z" fill="none" stroke={INK} strokeWidth="1.5"/>
    </>);
    case 3:return tile(64,64,<>
      <rect width="64" height="64" fill="#62C6A8"/>
      <g fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round">
        <path d="M0 0h64M0 0v64"/>
        <circle cx="32" cy="32" r="13"/>
        <path d="M32 0v19M32 45v19M0 32h19M45 32h19"/>
        <path d="M0 18C10 18 18 10 18 0M46 0c0 10 8 18 18 18M64 46c-10 0-18 8-18 18M18 64c0-10-8-18-18-18"/>
      </g>
      <circle cx="32" cy="32" r="5" fill="#FFF6E3" stroke={INK} strokeWidth="3"/>
    </>);
    case 4:return tile(350,125,<>
      <rect width="350" height="125" fill="#EBBE7E"/>
      <path d="M0 44h350v41H0z" fill="#E0AC66"/>
      <path d="M0 1h350M0 44h350M0 85h350" stroke="#8D5527" strokeWidth="3"/>
      <g fill="none" stroke="#B97A3C" strokeWidth="2.2" strokeLinecap="round">
        <path d="M-4 14c60-8 90 9 150 1s120-6 208 2M-4 31c40 5 70-6 118-1 24 3 40 4 62 0 50-9 110 6 178-2M-4 57c70 8 130-7 196 0 60 6 100-4 162 0M-4 72c50-5 84 5 140 1 70-5 140 7 218-1M-4 99c80-7 150 8 210 1 50-6 90 3 148-1M-4 113c60 6 140-5 200 0 60 5 100-6 158 0"/>
        <ellipse cx="238" cy="23" rx="15" ry="5"/><ellipse cx="238" cy="23" rx="6" ry="1.5"/>
        <ellipse cx="92" cy="106" rx="13" ry="4.5"/><ellipse cx="92" cy="106" rx="5" ry="1.5"/>
      </g>
    </>);
    case 5:return tile(100,100,<>
      <rect width="100" height="100" fill="#D62839"/>
      <g fill="#1E8A4F" stroke={INK} strokeWidth="2" strokeLinejoin="round">
        <path d="M44 40c10-14 24-14 30-12-4 12-16 18-30 12z"/><path d="M16 56C2 62 0 76 2 82c12 0 20-10 14-26z"/>
        <path d="M78 96c-2-12 6-20 18-22 0 14-8 22-18 22z"/>
      </g>
      {[[30,36,1],[76,70,.75]].map(([x,y,k])=><g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
        <g fill="#FF8FB0" stroke={INK} strokeWidth="2.5">
          {[0,72,144,216,288].map(a=><circle key={a} cy="-14" r="11.5" transform={`rotate(${a})`}/>)}
        </g>
        <circle r="10" fill="#FFF0F4"/><circle r="6" fill="#F2B829" stroke={INK} strokeWidth="2"/>
      </g>)}
      <g fill="#FFF0F4"><circle cx="82" cy="14" r="4"/><circle cx="90" cy="22" r="3"/><circle cx="40" cy="82" r="4"/><circle cx="30" cy="90" r="3"/></g>
    </>);
    default:return tile(48,48,<>
      <rect width="48" height="48" fill="#FFFDF7"/>
      <path d="M0 0h24v48H0z" fill="#1D5DB8"/>
      <path d="M5 0v48M19 0v48" stroke="#FFFDF7" strokeWidth="1.5" strokeDasharray="7 5"/>
      <path d="M29 0v48M43 0v48" stroke="#1D5DB8" strokeWidth="1.5" strokeDasharray="7 5"/>
    </>);
  }
}

function Lid({day}:{day:number}){
  const id='wrap'+useId().replace(/\W/g,'');
  return <svg className={styles.lidArt} viewBox="0 0 350 250" aria-hidden="true">
    <defs>
      <Wrap day={day} id={id}/>
      <clipPath id={id+'c'}><rect x="3" y="3" width="344" height="244" rx="32"/></clipPath>
    </defs>
    <g clipPath={`url(#${id}c)`}>
      <rect width="350" height="250" fill={`url(#${id})`}/>
      <rect x="-4" y="90" width="358" height="72" fill="#fff" stroke={INK} strokeWidth="3.5"/>
      <text x="178" y="139" textAnchor="middle" fontSize="34" fontWeight="900" letterSpacing="5" fill={INK}>食價登錄</text>
      <g className={styles.band}>
        <rect x="286" y="-6" width="15" height="262" fill="#E0352B" stroke={INK} strokeWidth="3"/>
        <path d="M290 6v236" stroke="#FF8A7A" strokeWidth="2.5" strokeLinecap="round"/>
      </g>
    </g>
    <rect x="2" y="2" width="346" height="246" rx="33" fill="none" stroke={INK} strokeWidth="4"/>
    <circle cx="54" cy="126" r="34" fill="#fff" stroke={INK} strokeWidth="3.5"/>
    <image href="/icon.svg" x="28" y="100" width="52" height="52"/>
  </svg>;
}

/** 分享圖的底紋：和當天盒蓋同一張包裝 */
export function WrapSheet({day,ref}:{day:number;ref:Ref<SVGSVGElement>}){
  const id='sheet'+useId().replace(/\W/g,'');
  return <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 350 437.5" style={{display:'none'}} aria-hidden="true">
    <defs><Wrap day={day} id={id}/></defs><rect width="350" height="438" fill={`url(#${id})`}/>
  </svg>;
}

/** 餐名超過三行或格子裝不下時逐級縮小 */
function Dish({name}:{name:string}){
  const ref=useRef<HTMLSpanElement>(null);
  useLayoutEffect(()=>{
    const el=ref.current,box=el?.parentElement;
    if(!el||!box)return;
    function fit(){
      el!.style.fontSize='';
      let size=parseFloat(getComputedStyle(el!).fontSize);
      const s=getComputedStyle(box!),room=box!.clientHeight-parseFloat(s.paddingTop)-parseFloat(s.paddingBottom);
      while(size>15&&(el!.offsetHeight>Math.min(room,size*1.2*3+2)||el!.scrollWidth>el!.clientWidth+1)){
        size-=1;el!.style.fontSize=size+'px';
      }
    }
    fit();
    window.addEventListener('resize',fit);
    return ()=>window.removeEventListener('resize',fit);
  },[name]);
  return <span ref={ref} className={styles.dish}>{name}</span>;
}

export function BentoBox({phase,speed,weekday,result,caption}:{
  phase:BentoPhase;speed:BentoSpeed;weekday:number;result?:BentoResult;caption:string;
}){
  const lid=phase==='closed'||phase==='opening';
  const show=phase==='open'||phase==='opening';
  return <div className={[styles.wrap,styles[phase],phase==='opening'?styles[speed]:''].join(' ')}
    style={{'--u':BENTO_MS[speed]/100+'ms'} as CSSProperties} data-testid="bento-box" data-phase={phase} data-speed={speed} data-wrap={weekday}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {phase==='opening'&&speed!=='fast'&&<div className={styles.inspector} aria-hidden="true"><img src="/inspector.webp" alt=""/></div>}
    <div className={styles.box}>
      <div className={styles.tray} aria-hidden={lid||undefined}>
        <div className={styles.main}>
          {phase==='empty'?<span className={styles.hollow}>空便當盒</span>:show&&result&&<Dish name={result.name}/>}
        </div>
        <div className={`${styles.cell} ${styles.price}`}>{show&&result&&<span><b>{result.price}</b>元</span>}</div>
        <div className={`${styles.cell} ${styles.shop}`}>{show&&result&&<span className={styles.shopName}>{result.shop}</span>}</div>
        <div className={`${styles.cell} ${styles.walk}`}>{show&&result&&<span>走<b>{result.walk}</b>分</span>}</div>
      </div>
      {lid&&<div className={styles.lid}><Lid day={weekday}/></div>}
      {phase==='opening'&&<>
        <div className={styles.steam} aria-hidden="true">{[0,1,2].map(i=><svg key={i} viewBox="0 0 40 90">
          <path d="M20 82C2 66 36 50 20 34 8 22 18 12 24 8" fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round"/>
          <path d="M20 82C2 66 36 50 20 34 8 22 18 12 24 8" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round"/>
        </svg>)}</div>
        {speed!=='fast'&&<svg className={styles.lens} viewBox="0 0 100 100" aria-hidden="true">
          <path d="M62 62l26 26" stroke={INK} strokeWidth="18" strokeLinecap="round"/>
          <path d="M62 62l26 26" stroke="#007454" strokeWidth="10" strokeLinecap="round"/>
          <path d="M64 64l5 5" stroke="#F2B829" strokeWidth="12"/>
          <circle cx="40" cy="40" r="32" fill="rgb(255 255 255 / .35)" stroke={INK} strokeWidth="12"/>
          <circle cx="40" cy="40" r="32" fill="none" stroke="#007454" strokeWidth="5"/>
          <path d="M23 34q4-12 17-14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round"/>
        </svg>}
      </>}
      {show&&<div className={styles.stamp}>預算合格</div>}
    </div>
    <p className={styles.caption}>{caption}</p>
  </div>;
}
