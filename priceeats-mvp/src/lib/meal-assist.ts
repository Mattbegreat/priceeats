import { energy } from './energy';

type Prediction = {name:string; score:number};
export type Guess = (img: HTMLImageElement) => Promise<Prediction[]>;
declare global { interface Window { recognizeMeal?: Guess } }

// Translate supported food names only. A prediction is never a portion or a calorie count.
const names: [RegExp,string][] = [
  [/beef noodle soup/,'牛肉麵'],[/ramen/,'拉麵'],[/udon/,'烏龍麵'],[/^pho$/,'越南河粉'],
  [/chow mein|yakisoba|fried noodles/,'炒麵'],[/noodles|lo mein/,'麵'],[/gyūdon/,'牛丼'],
  [/oyakodon/,'親子丼'],[/katsudon/,'豬排丼'],[/hainanese chicken rice/,'海南雞飯'],
  [/fried rice/,'炒飯'],[/curry rice/,'咖哩飯'],[/bibimbap/,'韓式拌飯'],[/white rice/,'白飯'],
  [/congee/,'粥'],[/onigiri/,'飯糰'],[/bento/,'便當'],[/wonton/,'餛飩'],
  [/^jiaozi$|^dumpling$|gyoza/,'水餃'],[/xiaolongbao/,'小籠包'],[/sushi|maki roll/,'壽司'],
  [/pizza/,'披薩'],[/risotto/,'燉飯'],[/spaghetti|pasta|macaroni|ravioli/,'義大利麵'],
  [/cheeseburger/,'起司牛肉堡'],[/burger/,'漢堡'],[/chicken sandwich/,'雞肉三明治'],
  [/sandwich/,'三明治'],[/^toast$|french toast/,'吐司'],[/waffle|pancake/,'鬆餅'],
  [/croissant/,'可頌'],[/bagel/,'貝果'],[/bun$|bread$/,'麵包'],[/burrito/,'捲餅'],
  [/fried egg/,'荷包蛋'],[/omelette/,'煎蛋'],[/salad/,'沙拉'],[/hot pot/,'火鍋'],
  [/chicken nugget/,'雞塊'],[/french fries/,'薯條'],[/steak/,'牛排'],[/tofu/,'豆腐'],
  [/bubble tea/,'珍珠奶茶'],[/latte/,'拿鐵'],[/coffee/,'咖啡'],[/iced tea/,'冰紅茶'],
  [/ice cream/,'冰淇淋'],[/cheesecake/,'起司蛋糕'],[/cake|tiramisu/,'蛋糕'],[/doughnut/,'甜甜圈']
];
let support:Promise<void>|undefined;
export async function suggestions(file:File){
  if(!file.type.startsWith('image/')||file.size>16*1024*1024)throw Error('請選擇 16 MB 以內的餐點照片。');
  const url=URL.createObjectURL(file);
  try {
    const img=new Image();
    img.src=url;
    try{await img.decode()}catch{throw Error('讀不到照片，請改用 JPG 或 PNG。')}
    try{
      if(!window.recognizeMeal){
        support??=new Promise<void>((ok,fail)=>{
          const s=document.createElement('script');
          s.src='/vision/local.js';s.onload=()=>ok();s.onerror=()=>fail(Error('load'));
          document.head.appendChild(s);
        });
        await support;
      }
      const guesses=await window.recognizeMeal!(img);
      const options=new Set<string>();
      for(const {name,score} of guesses){
        if(score<0.12)continue;
        const zh=names.find(([key])=>key.test(name.toLowerCase()))?.[1];
        if(zh)options.add(zh);
      }
      return Array.from(options);
    }catch{support=undefined;throw Error('此裝置目前無法辨識，請直接輸入餐名。')}
  }finally{URL.revokeObjectURL(url)}
}

export function estimateDescription(text:string,portion:number,baseName:string,base:ReturnType<typeof energy>){
  const clean=(s:string)=>s.normalize('NFKC').replace(/[\s，,。]/g,'');
  const input=clean(text).replace(/^(?:我今天|我|今天)?吃(?:了)?(?:一份|一碗)?(?=[^半])/,'');
  const exact=input===clean(baseName);
  const dish=input.replace(/飯減半|半碗飯|飯半份|半飯|飯少一半|加(?:一|1)?(?:顆|個)?蛋|吃(?:了)?一?半|半份|[+＋]/g,'');
  const known=clean(baseName);
  const suffix=input.startsWith(known)?input.slice(known.length):input;
  // Treat an existing menu title as one unit, including a '+' or an egg in its name.
  const appended=!!known&&input.startsWith(known)&&
    /^(?:飯減半|半碗飯|飯半份|半飯|飯少一半|加(?:一|1)?(?:顆|個)?蛋|吃(?:了)?一?半|半份|[+＋])+$/.test(suffix)&&
    !/^[+＋]+$/.test(suffix);
  const original=exact||dish===known||appended;
  const changes=appended?suffix:input;
  const halfRice=/飯減半|半碗飯|飯半份|半飯|飯少一半/.test(changes);
  const egg=/加(?:一|1)?(?:顆|個)?蛋/.test(changes);
  const half=/吃(?:了)?一?半|半份/.test(changes.replace('飯半份',''));
  if(!exact&&(/(?:不要|不|免|沒)加蛋|加蛋.*加蛋|(?:加|多)(?:兩|二|[2-9])(?:個|顆)?蛋/.test(changes)||/[+＋]/.test(changes.replace(/\+加(?:一|1)?(?:顆|個)?蛋/g,''))))throw Error('一次請填一道餐點，加蛋可另外勾選。');
  if(!dish||/(?:^|[^0-9])(?:0|[0-9]{3,})(?:顆|片|粒|入|貫)/.test(input)||(!original&&/[\d.]+(?:公克|克|g|公斤|份|碗)|不要|[和及]|搭配|另外|加(?:兩|2)/i.test(input)))throw Error('一次請填一道餐名，食用比例用下方選單調整。');
  if(!original&&/^\d+(?:顆|粒|貫|片|入)$/.test(dish))throw Error('請再填上餐名。');
  const e=original?base:energy('',dish,'其他',false,false);
  if(e.g==='同類粗估'||e.g==='主菜粗估'||e.g==='主食粗估'||e.g==='單點粗估'||e.g==='早餐粗估')throw Error('看不出餐點內容，請補上主食或做法，例如雞腿便當、牛肉麵。');
  const isChange=!exact;
  if(isChange&&halfRice&&!e.rice)throw Error('這道餐點無法分開估白飯，請改用整餐的食用比例。');
  const cut=isChange&&halfRice?Math.round(e.ricecal/2):0;
  const extra=isChange&&egg?75:0;
  const qty=isChange&&half?0.5:portion;
  if(isChange&&half&&portion!==1&&portion!==0.5)throw Error('文字和選單的份量不同，請保留一個。');
  // A rice change scales with the main dish. A separately added egg is counted once.
  const margin=e.brand?Math.ceil(cut*.35):0;
  const low=Math.max(0,e.low-cut-margin), high=e.high-cut+margin;
  const lo=Math.round(low*qty)+(extra?48:0),hi=Math.round(high*qty)+(extra?102:0);
  if(high<=0||high>30000||hi>30000)throw Error('請重新確認餐名和數量。');
  const name=isChange?(original?baseName:dish)+(halfRice?'・飯減半':''):baseName;
  const reasons=[e.brand?'以品牌標示為基準':e.hint,cut?'每份飯減半約減 '+cut+' 大卡':'',extra?'另加一顆蛋，約 75 大卡':''].filter(Boolean);
  return {n:name,portion:qty,low,high,lo,hi,egg:!!extra,other:!original,original:original&&!cut,why:reasons.join('。'),rough:e.rough};
}
