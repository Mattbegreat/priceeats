// Menu estimates use serving equivalents, not a nutrient assay. Never price -> calories.
import samples from '../../public/budget/dishes.json';

type Original = typeof samples[number];
const exact = new Map(samples.map(x=>[x.s+'|'+x.n,x]));
export const pilot = (shop:string,name:string) => exact.get(shop+'|'+name);
const labels: [RegExp,string,number,string,string][] = [
  [/台鐵便當.*南港/,'雞腿便當',536,'台鐵','https://www.railway.gov.tw/tra-tip-web/tip/tip004/tip421/dishes/35'],
  [/台鐵便當.*南港/,'蔥油鹹水雞便當',1080,'台鐵','https://www.railway.gov.tw/tra-tip-web/tip/tip004/tip421/dishes/1565'],
  [/台鐵便當.*南港/,'醬燒雞丁便當',975,'台鐵','https://www.railway.gov.tw/tra-tip-web/tip/tip004/tip421/dishes/3919'],
  [/摩斯漢堡|MOS BURGER/i,'摩斯豬排堡',336,'摩斯漢堡','https://www.mos.com.tw/menu/breakfast_detail.aspx?id=M001002'],
  [/摩斯漢堡|MOS BURGER/i,'火腿歐姆蛋堡',310,'摩斯漢堡','https://www.mos.com.tw/menu/breakfast_detail.aspx?id=M000040']
];
for(const x of samples.filter(x=>x.brand && /麥當勞|蛋白盒子/.test(x.s))){
  labels.push([x.s.includes('麥當勞')?/麥當勞/:/蛋白盒子/,x.n,x.mid,x.src!,x.url!]);
}

// Source pages checked 2026-12-19. Exact single-item matches only.
// Preserve portion and flavour markers. Never assign a single item's label to a combo.
const proteinBox: [string,number][] = [
  ['四川麻辣雞胸',597],['青蔥海鹽雞胸',581],['漢方藥膳嫩雞腿',602],
  ['檸檬雞腿排',565],['紐奧良雞腿排',540],['青花椒雞腿排',591],['醬濃香烤雞腿排',594],
  ['打拋豬',570],['正韓泡菜豬',534],['松阪豬',657],['燒肉店漢堡排',712],
  ['板腱牛排',709],['減鹽味噌烤鱸魚',592],['素排骨',722]
];
for(const [dish,kcal] of proteinBox){
  labels.push([/蛋白盒子/,dish+'餐盒',kcal,'蛋白盒子','https://theproteinbox.com.tw/menu']);
}
const mos: [string,number,string][] = [
  ['海洋珍珠堡',404,'M000974'],['超級大麥海洋珍珠堡',374,'M000849'],
  ['超級大麥燒肉珍珠堡',436,'M000851'],['超級大麥薑燒珍珠堡',342,'M000850'],
  ['薑燒珍珠堡',372,'M000975'],['燒肉珍珠堡(牛)',474,'M000973'],
  ['摩斯吉士漢堡(原味/辣味)(牛)',479,'M000202'],['摩斯漢堡(原味/辣味)(牛)',434,'M000203']
];
const breakfast: [string,number,string][] = [
  ['雞肉三明治',355,'M000045'],['雞肉三明治(亞麻玄米吐司)',366,'M001128'],
  ['日式豬排三明治',303,'M000047'],['日式豬排三明治(亞麻玄米吐司)',281,'M001129'],
  ['火腿蛋三明治',423,'M000048'],['培根雞蛋堡',411,'M000039'],
  ['凱薩嫩雞三明治(亞麻玄米)',294,'M001253']
];
for(const list of [mos,breakfast]){
  for(const [dish,kcal,id] of list){
    const path=list===mos?'set':'breakfast';
    labels.push([/摩斯漢堡|MOS BURGER/i,dish,kcal,'摩斯漢堡','https://www.mos.com.tw/menu/'+path+'_detail.aspx?id='+id]);
  }
}
const norm=(s:string)=>s.normalize('NFKC').replace(/\s/g,'').replace(/鷄/g,'雞');
const byItem=new Map<string,typeof labels>();
for(const row of labels){
  const key=norm(row[1]);
  byItem.set(key,[...(byItem.get(key)??[]),row]);
}

export function energy(shop:string,name:string,category:string,side:boolean,multi:boolean,prior?:Original){
  const n=name.normalize('NFKC').replace(/\s/g,'').replace(/麪/g,'麵').replace(/鷄/g,'雞');
  if(/摩斯漢堡|MOS BURGER/i.test(shop)){
    const combos=[
      {name:'火腿歐姆蛋堡+方塊薯餅(3個)+冰紅茶(L)',parts:[['火腿歐姆蛋堡',310,'breakfast_detail.aspx?id=M000040'],['方塊薯餅',227,'Detail.aspx?id=M000095'],['冰紅茶',154,'Detail.aspx?id=M000077']]},
      {name:'咖哩雞腿珍珠堡+冰紅茶(L)',parts:[['咖哩雞腿珍珠堡',555,'set_detail.aspx?id=M001247'],['冰紅茶',154,'Detail.aspx?id=M000077']]}
    ];
    const set=combos.find(x=>x.name===n);
    if(set){
      const mid=set.parts.reduce((sum,p)=>sum+Number(p[1]),0);
      return {g:'漢堡套餐',kind:'早餐輕食',low:mid-150,high:mid+10,mid,brand:false,rough:false,d:0,rice:false,ricecal:0,
        hint:'按標準單品標示加總，已含飲料。下限考慮無糖冰紅茶，實際依糖量而異',
        parts:set.parts.map(([name,kcal,url])=>({name,kcal,url:'https://www.mos.com.tw/menu/'+url}))};
    }
  }
  const label=multi?undefined:byItem.get(norm(name))?.find(([brand])=>brand.test(shop));
  const original=prior??pilot(shop,name);
  if(original&&!label)return {...original,rough:false};
  if(label){
    const [, ,kcal,src,url]=label;
    const rice=/便當|餐盒/.test(name);
    return {g:rice?'便當':name.includes('三明治')?'三明治':'漢堡',kind:rice?'便當':'早餐輕食',low:kcal,high:kcal,mid:kcal,
      brand:true,src,url,rice,ricecal:rice?(original?.ricecal||280):0,rough:false,hint:'標準份量'};
  }
  const has=(re:RegExp)=>re.test(n);
  // Recognize common Chinese counters without reading a restaurant name as a quantity.
  const digits='零一二三四五六七八九';
  const counted=n.replace(/([一二兩三四五六七八九]?十[一二三四五六七八九]?|[一二兩三四五六七八九])(?=顆|粒|貫|入|片|個|隻|枚)/g,token=>{
    const [a,b]=token.replace('兩','二').split('十');
    return String(b===undefined?digits.indexOf(a):(a?digits.indexOf(a):1)*10+(b?digits.indexOf(b):0));
  });
  const count=Math.min(100,Number(counted.match(/(\d{1,3})(?:顆|粒|個|貫|片|入|支|串|隻|件|塊|只|枚|pcs)/i)?.[1]||0));
  const people=Number(n.match(/(\d{1,2})人/)?.[1]||0)||(has(/雙人|兩人|二人/)?2:has(/三人/)?3:has(/四人/)?4:has(/五人/)?5:has(/六人/)?6:0);
  const size=has(/特大|超大|加大|大碗|大份|\(大\)|大杯/)?1.3:has(/迷你|小碗|小份|\(小\)|小杯|兒童/)?0.72:1;
  const fried=has(/炸|酥|天婦羅|唐揚|卡啦|脆皮|雞排|排骨|椒麻|豬排/);
  const fatty=has(/(?<!舒)肥|五花|控肉|爌肉|焢肉|滷肉|魯肉|肉燥|油雞|松阪|培根|香腸/);
  const rich=has(/奶油|起司|焗|芝士|奶酥|美乃滋|麻醬|濃湯|花生|白醬|巧克力|塔塔|沙茶/);
  const meat=has(/雞|牛|羊|豬|肉|魚|蝦|鴨|鵝|排骨|海鮮|叉燒|里肌|鮪|鮭|鯖|小卷|蛤|鰻|火腿|培根|香腸|燒臘|豆腐|豆皮|豆包|排飯|豚/)&&!has(/無肉|肉湯麵|清湯麵|雞湯麵/);
  const combo=has(/套餐|超值餐|附飲料|附湯|附餐|附紅茶|兒童餐|超值雙主餐|\+.*(茶|飲|湯|薯|蛋|飯|麵|堡|可樂|奶|咖啡|果汁)/);
  const staple=has(/飯|餃|鍋貼|麵|米粉|粉絲|冬粉|河粉|米線|粿條|粄條|烏龍(?!茶)|丼|便當|弁當|餐盒|蛋餅|漢堡|三明治|吐司|定食|鍋物|拉麵|粥|主餐|堡|厚片|鬆餅|可樂餅|貝果|西多士|潛艇|土司|餅乾|燒餅/);
  const drink=!/啤酒花魷魚|單片|披薩|茄串/.test(n)&&!staple&&!combo&&has(/鮮奶|咖啡|拿鐵|可樂|美式咖啡|美式\(|雪碧|汽水|豆漿|米漿|可可|奶茶|紅茶|綠茶|青茶|烏龍茶|果汁|汁飲|冰沙|多多|檸檬水|柳橙汁|冬瓜茶|珍奶|氣泡水|礦泉水|啤酒|豆奶|燕麥奶|抹茶歐蕾|茶飲|茶$|茶\((冰|熱|大|中|小)\)/)&&!has(/茶葉蛋|茶泡|茶碗|茶凍|鬆餅|厚片|奶酥|蛋糕|冰淇淋|布丁/);
  const small=side||drink;
  const coef=fatty?120:has(/雞胸|魚片|蝦仁|白肉|鮪魚/)?55:75;
  const protein=meat?2.5:has(/蛋|豆|素|菇|蔬/)?1.5:0.7;
  let group='其他',kind='其他',base=0,ricecal=0,rough=multi||combo,spread=35,note='';
  function portion(type:string,family:string,grain:number,pro:number,oil:number,veg:number,canReduce=false,sauce=0){
    group=type;kind=family;
    if(family==='便當'||(family==='飯類'&&canReduce)){
      if(has(/無飯|不含飯|去飯|不附飯|不要飯|無米飯|無澱粉|菜代飯|飯換菜|不加飯|無白飯|不含白飯/)){
        grain=0;canReduce=false;rough=true;
      }else if(has(/半飯|飯半份|飯減半|飯量減半|半碗飯/)){
        grain/=2;canReduce=false;
      }
    }
    const fat=oil+(fried?1:0)+(rich?1:0);
    const extra=sauce+(fried?45:0);
    base=grain*70+pro*coef+fat*45+veg*25+extra;
    ricecal=canReduce?grain*70:0;
    note=(grain===0&&family==='便當'?'未計白飯，替換配菜份量待確認。':'')+'主食 '+grain+' 份、豆魚蛋肉 '+pro+' 份、油脂 '+fat+' 份、蔬菜 '+veg+' 份'+(extra?'，醬汁或炸衣另估 '+extra+' 大卡':'');
  }
  function item(type:string,family:string,kcal:number,why:string){group=type;kind=family;base=kcal;note=why}
  if((/pizza|披薩/i.test(shop)&&has(/單片/))||has(/茄串|魷魚圈/)&&!staple){
    item('單點','單點',200,'份量待查');rough=true;
  }else if(has(/^(加購|加點|加價|升級|加料|加一份|加大份量|單加|加肉|加菜|加蛋|加麵|加飯)/)&&!has(/套餐|組合/)){
    item('加購','單點',has(/飯|麵/)?165:has(/蛋/)?75:has(/肉/)?175:95,'按單一加購品項推估，不含主餐');rough=true;
  }else if(drink){
    const ml=Number(n.match(/(\d{2,4})(?:ml|毫升|cc)/i)?.[1]||0);
    const volume=(ml>0&&ml<=3000?ml:0)||Math.round(400*size);
    const plain=has(/礦泉水|白開水|無糖|美式|黑咖啡|氣泡水|零卡/)&&!has(/奶|漿|汁|啤酒|拿鐵|可可|珍珠/);
    const per=plain?0:has(/奶|珍|可可|拿鐵|冰沙/)?65:has(/豆漿|豆奶/)?40:38;
    item('飲料','飲料甜點',volume*per/100+(has(/珍珠|波霸|椰果|珍奶/)?100:0),'按 '+volume+' ml 試算，糖量、冰量與配料可能不同');
    spread=55;rough=true;
  }else if(!staple&&!has(/茄串|魷魚圈/)&&has(/冰淇淋|霜淇淋|甜甜圈|布丁|蛋糕|豆花|仙草|愛玉|剉冰|雪花冰|甜湯|紅豆湯|綠豆湯|湯圓|西米露|奶酪|可麗露|派$|麻糬|冰棒/)){
    item('甜點','飲料甜點',has(/冰棒|布丁|愛玉/)?145:320,'一般單份甜品，糖量、餡料與配料未明');rough=true;
  }else if(has(/水餃|鍋貼|煎餃|蒸餃|湯餃|小籠包|小籠湯包|湯包/)&&!has(/麵|飯|冬粉/)){
    const pieces=count||(has(/每顆|單顆|一顆|每粒|一粒/)?1:side?3:8);
    item('餃類','麵餃',(has(/鍋貼|煎餃/)?66:55)*pieces+(has(/湯餃/)?80:0),'假設 '+pieces+' 顆，依餡料及煎油浮動，不含沾醬');rough=rough||!count;
  }else if(has(/壽司|軍艦|握鮨|散壽司|手卷|握壽司|花壽司|握り|海苔卷/)){
    const pcs=count||(has(/手卷/)?1:has(/盛合|拼盤|組合/)?8:2);
    item('壽司','飯類',pcs*(has(/手卷/)?165:fried||rich?95:66),'按 '+pcs+' 件估，醋飯、醬料和配料浮動');rough=rough||!count;
  }else if(has(/可樂餅/)){
    item('可樂餅','單點',(count||1)*195,'按 '+(count||1)+' 塊油炸可樂餅試算');rough=true;
  }else if(has(/義大利[麵面]|焗烤麵|筆管麵|燉飯|披薩|比薩|pizza/i)){
    if(has(/披薩|比薩|pizza/i)){
      const inches=Math.min(24,Number(n.match(/(\d+)吋/)?.[1]||8));
      item('披薩','其他',has(/片/) ? 280*(count||1):Math.round(820*(inches/8)**2),'按片數或整張直徑約 '+inches+' 吋估計');rough=true;
    }else portion('義式主食',has(/飯/)?'飯類':'麵餃',5,protein,3,1,false,110);
  }else if(has(/麵|冬粉|米粉|板條|粄條|河粉|米線|粿條|烏龍(?!茶)|粉絲|寬粉|涼皮|意粉|螺螄粉/) && !has(/麵包|麵茶|麵衣|麵糊|麵筋|加麵$|麵疙瘩湯底/)){
    const dry=has(/炒|拌|乾|涼|麻醬|炸醬/);
    portion(dry?'乾拌或炒麵':'湯麵','麵餃',4.5,protein,dry?2.5:1,0.5,false,has(/豚骨|拉麵|麻辣|濃厚|叻沙/)?140:35);
  }else if(has(/珍珠堡/)){
    portion('米漢堡','早餐輕食',2.5,1.6,1.7,0.25,false,25);
  }else if(has(/蛋餅|蔥抓餅|蔥油餅|抓餅|捲餅/)){
    portion('蛋餅與抓餅','早餐輕食',has(/抓餅|捲餅/)?3.5:2.5,meat?2:1,2,0);
  }else if(has(/漢堡|堡|吐司|土司|三明治|總匯|厚片|鬆餅|貝果|可頌|潛艇堡|西多士|歐包|菠蘿麵包|麵包|丹麥|帕尼尼|燒餅|饅頭/) && !has(/漢堡排飯|漢堡排定食|堡排便當|漢堡排餐盒|漢堡排飯盒/)){
    // A regular two-slice sandwich uses less bread than a club sandwich.
    if(has(/三明治/)&&!has(/總匯|雙層|厚片|雙拼|潛艇|可頌|貝果/)){
      portion('三明治','早餐輕食',2,meat?(has(/蛋/)?2:1.5):1,1.5,.3,false,20);
    }else portion(has(/堡/)?'漢堡':'麵包與輕食','早餐輕食',has(/總匯|鬆餅|潛艇/)?4:3,meat?2:has(/蛋/)?1:0,1.5,0.3,false,has(/奶酥|鬆餅|果醬|總匯|雙層/)?100:20);
  }else if(has(/飯糰|飯團|粽子|肉粽|米糕|(?<!雞|豬|鵝|蔥)油飯|筒仔米糕/)){
    portion('糯米主食','飯類',4,meat?1.5:1,1.5,0.3);
  }else if(has(/粥|泡飯/)){
    portion('粥品','飯類',2.7,protein,1,0.5);
  }else if(has(/炒飯|拌飯|燴飯|焗飯|蛋包飯|炊飯|煲仔飯/)){
    portion('炒拌飯類','飯類',5,protein,has(/炒飯/)?3:2,0.8,false,has(/蛋包|咖哩/)?100:20);
  }else if(has(/^(白飯|白米飯|糙米飯|紫米飯|加飯|加麵|白米|白粥|王子麵|米飯)(\(|$)/)){
    portion('單份主食','單點',3,0,0,0);
  }else if(has(/便當|弁當|餐盒|定食|飯盒|飯包|盒餐|健康餐|自助餐|特餐/) || (!side&&category==='便當'&&!has(/單點|單品|湯$|加購/))){
    // Keep traditional/fried lunches separate from ordinary individual meal boxes.
    const box=has(/餐盒|健康餐|低脂餐|輕食餐/)&&!has(/特大|加大|雙主|雙拼|雙享|排骨|油炸|炸雞|雞排|控肉|焢肉|酥炸|三寶/);
    portion('便當','便當',box?4:4.5,meat?3:2,box?1.5:2.5,1.5,!has(/無飯|不含飯|去飯|無米|低碳|減醣|沙拉|無澱粉|不要飯|菜代飯/),has(/雙拼|雙主|雙享/)?180:box?20:40);
  }else if(has(/飯|丼|咖哩|蓋澆|鰻重|滷肉飯/)&&!has(/飯後|飯店|加飯/)){
    const braised=has(/滷肉飯|魯肉飯|肉燥飯|雞肉飯|火雞飯|瓜仔肉飯/);
    portion(has(/丼/)?'丼飯':'飯類','飯類',braised?3.5:4.5,braised?1.3:protein,1.5,braised?0.3:1,!has(/燴|拌|炒飯|壽司|捲|咖哩醬/),has(/咖哩|雙拼/)?140:40);
  }else if(has(/火鍋|小鍋|鍋物|涮涮|石頭鍋|壽喜燒|鍋$|麻辣燙|鍋\(/)){
    portion('鍋物','其他',3.5,4,3,2,false,140);rough=true;
  }else if(has(/湯|羹|清燉|餛飩|抄手|雲吞/)&&!has(/湯匙/)){
    portion('湯羹與餛飩','單點',has(/餛飩|抄手|雲吞/)?2:has(/羹|濃湯/)?1:0,meat?1.8:1,1,0.5);rough=rough||!meat;
  }else if(has(/沙拉|沙律|生菜碗/)){
    portion('沙拉','早餐輕食',1,meat?2.5:0.5,1.5,2,false,35);
  }else if(has(/牛排|豬排|雞排|排餐|羊排/)&&!small&&category!=='早餐'){
    portion('排餐','其他',3,5,3,1,false,70);rough=true;
  }else if(!combo&&has(/雞塊|薯條|薯餅|雞翅|雞柳|花枝丸|貢丸|魚丸|肉丸|香腸|熱狗|水煎包|肉包|菜包|蘿蔔糕/)){
    const each=has(/雞塊|花枝丸|貢丸|魚丸|肉丸/)?52:has(/薯條|肉包|菜包/)?270:140;
    const pcs=count||(has(/雞塊/)?5:1);
    item('小點','單點',each*pcs,'以 '+pcs+' 個或份估計，實際大小依店家');rough=rough||!count;
  }else if(has(/蛋$|加蛋|茶葉蛋|滷蛋|荷包蛋/)&&!meat){
    item('蛋類','單點',(count||1)*(has(/煎|荷包|炒/)?115:75),'以一般雞蛋及烹調油估算');
  }else if(!staple&&!combo&&has(/豆干|豆乾|豆腐|豆皮|素雞|油豆腐|百頁|百葉|豆包/)){
    const pcs=count||1;
    const piece=has(/豆干|豆乾/)?55:has(/百頁|百葉|油豆腐|豆皮|豆包/)?125:85;
    item('豆製品','單點',pcs*piece+(fried?75:15),'以 '+pcs+' 塊或小份配滷汁試算，大小與吸油量有差異');
    spread=45;
  }else if(!staple&&!combo&&has(/豬耳|嘴邊肉|頭骨肉|豬肝|雞胗|雞心|大腸|粉腸|肝連|豬舌|豬頭皮|三層肉|白切肉|豬心|豬腸|鴨血|豬血|滷牛腱|牛肚|牛筋|隔間肉|豬頭肉/)){
    portion('肉類小菜','單點',0,2.5,0.8,0,false,has(/大腸|頭皮|三層/)?100:0);spread=45;
  }else if(!staple&&!combo&&has(/米血|豬血糕|甜不辣|黑輪|魚板|糯米腸|銀絲卷|芋頭糕|米腸/)){
    item('澱粉小點','單點',(count||1)*(fried?220:150),'按 '+(count||1)+' 件或小份，含少量醬汁');spread=45;
  }else if(has(/青菜|菠菜|地瓜葉|高麗菜|空心菜|花椰菜|豆芽|小白菜|時蔬|燙菜|筍絲|山蘇|大陸妹|海帶|青江菜|小黃瓜|大白菜|水蓮|綠花椰|龍鬚菜|筊白筍|茭白筍|川七|娃娃菜|韭菜花|四季豆|過貓|芥藍|高麗苗|油菜|豆苗|菜心|炒野菜|金針菇|杏鮑菇|空芯菜|黑木耳|冬瓜|茄子|花椰|菜脯|長豆|小松菜|燙時蔬|番薯葉|蘆筍/)&&!meat){
    portion('蔬菜','單點',0,0,1.5,1.5);
  }else{
    rough=true;
    if(small)portion('單點粗估','單點',0.8,meat?2:1,1.5,0.5);
    else if(category==='早餐')portion('早餐粗估','早餐輕食',3,1.5,2,0.5);
    else if(category==='飯類'||category==='麵食')portion('主食粗估',category==='飯類'?'飯類':'麵餃',4.5,protein,2,0.5);
    else if(category==='肉類'||category==='海鮮'||meat)portion('主菜粗估','其他',1,3.5,2,0.5);
    else portion('同類粗估','其他',3,2,2,1);
    note='僅按菜單分類「'+category+'」與單點或主餐推算。'+note;
  }
  const scale=drink||count?1:size;
  base*=scale;
  if(scale!==1)note+='，份量乘 '+scale;
  if(combo){base+=180;note+='，套餐另預留約 180 大卡，配餐內容待確認'}
  if(people>1){base=people*(combo?800:Math.max(560,base));note='按整組 '+people+' 人份概估，內容及配菜不明'}
  if(multi&&!people){note+='。可能為多人份，按一份菜單品項估，分食請另調整'}
  if(multi&&people<=1&&has(/全家|分享桶|歡樂桶|派對桶/)&&!count){base=Math.max(1800,base);note='假設為整桶或整組分享餐，配餐與件數不明'}
  if(rough)spread=Math.max(spread,multi?65:50);
  const low=Math.max(0,Math.floor(base*(100-spread)/1000)*10);
  const high=Math.max(10,Math.ceil(base*(100+spread)/1000)*10);
  const rice=ricecal>0&&!multi&&!combo&&!side&&!has(/無米|炒飯|拌飯|飯糰|飯團|飯捲|飯卷|壽司|燴飯|粥|焗烤|低醣|生菜|花椰菜米|半飯|飯半|少飯|無澱粉/);
  return {g:group,kind,low,high,mid:Math.round(base/10)*10,brand:false,hint:note,d:spread,
    rice,ricecal:rice?Math.round(ricecal*scale):0,rough};
}
