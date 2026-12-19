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
// Direct links, including a brand-supplied table hosted by CSU. Aliases must
// preserve the exact portion. An add-on or a full set needs its own evidence.
const labelKinds=new Map<string,[string,string]>();
const halfLabels=new Map<string,number>();
function register(shop:RegExp,names:string[],value:number,src:string,url:string,g:string,kind:string,half?:number){
  for(const n of names){
    labels.push([shop,n,Math.round(value),src,url]);
    const id=src+'|'+norm(n);
    labelKinds.set(id,[g,kind]);
    if(half)halfLabels.set(id,half);
  }
}
const missEnergy:[string,number,number,number][]=[["香滷雞腿",602,488,51],["鹽烤鯖魚",542,429,316],["泡菜豬里肌",469,355,321],["水煮嫩雞胸",546,432,154],["蒜泥豬里肌",470,357,178],["麻香口水雞",578,465,250],["清滷牛腱",527,413,262],["日式壽喜牛便當",686,572,63],["照燒雞腿排",632,518,202],["鷹嘴豆咖哩",624,510,214],["菜飯餐盒",350,237,238]];
for(const [name,full,half,id] of missEnergy){
  register(/能量小姐|miss\s*energy/i,[...new Set([name,name.replace(/便當$/,'')])],full,'能量小姐',
    'https://www.missenergy.com.tw/product_d.php?id='+id+'&lang=tw&tb=2','便當','便當',half);
}
const salt:[string,number,number][]=[
  ['台式香蒜嫩雞胸',488,74],['迷香梅林嫩雞腿',520,69],['起司炙燒嫩雞胸',560,73],
  ['泰味墨香嫩雞腿',520,108],['鐵板舒肥板腱牛',627.1,151],['經典泰式打拋豬',495,149],
  ['義式香檸台灣鯛',459,62],['法式櫻桃嫩鴨胸',635.5,130],['台式蔥香手撕雞',509,65],
  ['韓式泡菜梅花豬',550,64],['蔥香椒鹽松阪豬',495,58]
];
for(const [name,kcal,id] of salt){
  register(/少點鹽/,[name,name+'餐盒'],kcal,'少點鹽','https://www.healthittaipei.com.tw/page/product/show.aspx?lang=TW&num='+id,'便當','便當');
}
const duck:[string,number][]=[["法式舒肥嫩雞胸餐盒",587],["醬烤無骨嫩雞腿餐盒",730],["超頂脆皮櫻桃鴨胸餐盒",601],["炙燒鮭魚菲力餐盒",555],["玉露清蒸鱸魚餐盒",480],["鴨男秘製紅燒牛腩餐盒",625],["鮮味鹽烤魷魚餐盒",473],["鴨男元氣紅燒嫩雞腿餐盒",730],["菇菇蔬食餐盒",315],["纖食能量餐盒",315]];
for(const [name,kcal] of duck)register(/鴨男|duckman/i,[name],kcal,'鴨男','https://www.duckman.com.tw/menu','便當','便當');
const subs:[string,number][]=[["嫩切雞肉",300],["照燒雞肉",362],["鮮嫩雞柳",324],["香烤雞肉",331],["火腿",317],["義大利牛肉丸",383],["燒烤牛肉",346],["墨西哥辣牛",320],["義大利經典",409],["百味俱樂部",325],["哈燒起司總匯",321],["鮪魚",507],["蛋沙拉",421],["素食蔬菜",250],["厚切嫩牛",366],["鷹嘴豆泥餅",425],["辣豆瓣嫩牛",460],["雙重起司厚牛",347],["墨西哥手撕豬",321]];
for(const [name,kcal] of subs)register(/\bsubway\b/i,[name+'(6吋)'],kcal,'SUBWAY 台灣','https://subway.com.tw/GoWeb2/include/meals-nutrition.html','潛艇堡','早餐輕食');
for(const [brand,n,kcal,src,url] of [...labels]){
  if(/麥當勞|摩斯漢堡/.test(brand.source))labels.push([brand,n+'(單點)',kcal,src,url]);
  if(/蛋白盒子/.test(brand.source)&&n.endsWith('餐盒')){
    register(brand,[n.slice(0,-2)],kcal,src,url,'便當','便當');
  }
}
const eight:[string,number][]=[["燙青菜",111.6],["黃金豆腐",101.6],["滷蛋",68],["涼拌豆腐(蠔油)",118.7],["涼拌豆腐(麻醬)",251],["古早味乾麵",353.6],["招牌乾麵",461],["麻醬乾麵",523.1],["紹辣乾麵",389.5],["古早味湯麵",273.6],["酸辣湯麵",447.4],["紅燒牛肉麵",512.8],["清燉牛肉麵",401.3],["麻辣牛肉湯麵",436.3],["旗魚花枝丸湯",92.7],["珍珠餛飩湯",157.5],["菜肉大餛飩湯",268.3],["酸辣湯",142.4],["玉米濃湯",181.5]];
const eightUrl='https://osa.csu.edu.tw/var/file/69/1069/img/110/561214703.pdf';
function eightLabels(names:string[],kcal:number){
  const main=/麵|餃|牛湯/.test(names[0]);
  register(/八方雲集/,names,kcal,'八方雲集（正修科大刊載）',eightUrl,main?'麵餃':'單點',main?'麵餃':'單點');
}
for(const [name,kcal] of eight)eightLabels(name==='招牌乾麵'?[name,name+'(微辣)']:[name],kcal);
for(const [prefix,small,big,dumpling] of [['紅燒',247.8,326.8,519.6],['麻辣',240.5,319.5,512.3]] as const){
  for(const [suffix,kcal,counts] of [
    ['珍珠餛飩',small,['小顆10顆','10顆','珍珠10顆']],
    ['菜肉大餛飩',big,['大顆6顆','6顆']],
    ['餃',dumpling,['8顆招牌','8顆招']]
  ] as const){
    const title='牛湯'+suffix;
    eightLabels(counts.flatMap(c=>[prefix+title+'('+c+')',title+'('+c+')('+prefix+')',title+'('+c+'/'+prefix+')']),kcal);
  }
}
eightLabels(['酸辣湯餃(8顆招牌)','酸辣湯餃(8顆招)'],596.2);
eightLabels(['玉米湯餃(8顆招牌)','玉米湯餃(8顆招)'],635.3);
// A different university's table only lists single pieces. Keep these estimates
// separate from directly published per-dish values.
const perPiece:Record<string,number>={'招牌鍋貼':63.5,'韭菜鍋貼':59.5,'韓式辣味鍋貼':68.6,'咖哩鍋貼':67.2,'玉米鍋貼':58.8,
  '招牌水餃':56.5,'韭菜水餃':52.4,'韓式辣味水餃':60.5,'咖哩水餃':60.2,'鮮蝦水餃':60.5,'玉米水餃':49.7};
const pieceUrl='https://cmuhc.cmu.edu.tw/sites/cmuhc.cmu.edu.tw/files/imce/u184/%E4%B8%AD%E5%9C%8B%E9%86%AB%E8%97%A5%E5%A4%A7%E5%AD%B8%E5%93%A1%E7%94%9F%E9%A4%90%E5%BB%B3%E7%87%9F%E9%A4%8A%E6%A8%99%E7%A4%BA20240528.pdf#page=2';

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
    const publishedHalf=halfLabels.get(src+'|'+norm(name));
    const [g,kind]=labelKinds.get(src+'|'+norm(name))??[/便當|餐盒/.test(name)?'便當':name.includes('三明治')?'三明治':'漢堡',/便當|餐盒/.test(name)?'便當':'早餐輕食'];
    const rice=kind==='便當'&&!(src==='鴨男'&&kcal<=315);
    return {g,kind,low:kcal,high:kcal,mid:kcal,
      brand:true,src,url,rice,publishedHalf,ricecal:publishedHalf?2*(kcal-publishedHalf):rice?(original?.ricecal||280):0,rough:false,hint:'標準份量'};
  }
  const byPiece=/八方雲集/.test(shop)&&!multi&&/^(.+?(?:鍋貼|水餃))\((\d{1,2})顆(?:,每顆\d+元)?\)$/.exec(n);
  if(byPiece&&perPiece[byPiece[1]]&&Number(byPiece[2])>0){
    const pcs=Number(byPiece[2]),each=perPiece[byPiece[1]],mid=Math.round(each*pcs);
    return {g:'餃類',kind:'麵餃',low:Math.floor(mid*.8),high:Math.ceil(mid*1.2),mid,
      brand:false,rough:false,rice:false,ricecal:0,d:20,src:'中國醫藥大學員生餐廳',url:pieceUrl,perPiece:true,
      hint:'校園單顆參考值 '+each+' 大卡 × '+pcs+' 顆，不含沾醬。分店大小與用油可能不同'};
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
  const combo=/(?:套餐|超值餐|附飲料|附湯|附餐|附紅茶|兒童餐|超值雙主餐|\+.*(茶|飲|湯|薯|蛋|飯|麵|堡|可樂|奶|咖啡|果汁))/.test(n.replace(/\+白飯\d+(?:克|公克|g)/ig,''));
  const staple=has(/飯|餃|鍋貼|麵|米粉|粉絲|冬粉|河粉|米線|粿條|粄條|烏龍(?!茶)|丼|便當|弁當|餐盒|蛋餅|漢堡|三明治|吐司|定食|鍋物|拉麵|粥|主餐|堡|厚片|鬆餅|可樂餅|貝果|西多士|潛艇|土司|餅乾|燒餅/);
  const drink=!staple&&!combo&&has(/鮮奶|咖啡|拿鐵|可樂|美式咖啡|美式\(|雪碧|汽水|豆漿|米漿|可可|奶茶|紅茶|綠茶|青茶|烏龍茶|果汁|汁飲|冰沙|多多|檸檬水|柳橙汁|冬瓜茶|珍奶|氣泡水|礦泉水|啤酒|豆奶|燕麥奶|抹茶歐蕾|茶飲|茶$|茶\((冰|熱|大|中|小)\)/)&&!has(/茶葉蛋|茶泡|茶碗|茶凍|鬆餅|厚片|奶酥|蛋糕|冰淇淋|布丁/);
  const small=side||drink;
  const coef=fatty?120:has(/雞胸|魚片|蝦仁|白肉|鮪魚/)?55:75;
  const protein=meat?2.5:has(/蛋|豆|素|菇|蔬/)?1.5:0.7;
  let group='其他',kind='其他',base=0,ricecal=0,rough=multi||combo,spread=35,note='';
  // Cooked plain rice in exchange portions. Only read weights attached to rice.
  // https://www.cmuh.org.tw/HealthEdus/Detail?no=4799
  const explicit=/(?:白飯|米飯|飯量|飯重|白米飯|配飯|附飯|飯[:約為(]|(?:便當|餐盒|[,、])飯|^飯)(?:約|為|重|:|\()?(\d{1,3})(?:公克|克|g)(?![a-z])/i.exec(n)
    ??/(\d{1,3})(?:公克|克|g)(?:白飯|米飯|白米飯)/i.exec(n);
  const grams=Number(explicit?.[1]);
  const noRice=has(/無飯|不含飯|去飯|不附飯|不要飯|無米飯|無澱粉|菜代飯|飯換菜|不加飯|無白飯|不含白飯|飯換生菜|花椰菜米|去白飯|不要白飯/);
  function riceUnits(grain:number){
    if(noRice)return 0;
    if(grams>=10&&grams<=800)return grams/50;
    if(has(/半碗(?:白|米)?飯|飯半碗|飯量半碗|0\.5碗飯|1\/2碗飯/))return 2;
    if(has(/四分之一碗飯|1\/4碗飯/))return 1;
    if(has(/四分之三碗飯|3\/4碗飯/))return 3;
    if(has(/一碗半飯|1\.5碗飯|飯一碗半/))return 6;
    if(has(/半飯|飯半份|飯減半|飯量減半|飯少一半/))return grain/2;
    if(has(/少飯|飯少|減飯|少一點飯/))return grain*.75;
    if(has(/飯加量|飯加大|大飯|加飯|多飯|飯多/))return grain+1;
    return grain;
  }
  const sizeRice=has(/飯加大|大碗白飯|小碗白飯/);
  const soup=has(/玉米濃?湯|奶油濃湯/)?180:has(/酸辣湯|酸辣.*湯餃/)?140:
    has(/豚骨|濃厚|叻沙|牛奶鍋|白湯|椰奶/)?190:has(/牛肉?湯|牛湯餃|紅燒|麻辣/)?100:
    has(/清湯|清燉|蔬菜湯|昆布|清雞湯/)?40:80;
  const broth=has(/不喝湯|沒喝湯|去湯|湯分開不喝/)?0:has(/湯喝一半|半份湯|半湯|喝半碗湯/)?soup/2:soup;
  const brothNote='，湯底另估 '+broth+' 大卡';
  function portion(type:string,family:string,grain:number,pro:number,oil:number,veg:number,canReduce=false,sauce=0){
    group=type;kind=family;
    let riceNote='';
    if(family==='便當'||(family==='飯類'&&canReduce)){
      const units=riceUnits(grain);
      if(noRice||units!==grain||grams>0||has(/半碗|半飯|減半|少飯|飯少/))canReduce=false;
      grain=units;
      if(noRice)rough=true;
      else riceNote='飯量按熟飯約 '+Math.round(grain*50)+' 克。';
    }
    const fat=oil+(fried?1:0)+(rich?1:0);
    const extra=sauce+(fried?45:0);
    base=grain*70+pro*coef+fat*45+veg*25+extra;
    ricecal=canReduce?grain*70:0;
    note=riceNote+(grain===0&&noRice?'未計白飯，替換配菜份量待確認。':'')+'主食 '+grain+' 份、豆魚蛋肉 '+pro+' 份、油脂 '+fat+' 份、蔬菜 '+veg+' 份'+(extra?'，醬汁或炸衣另估 '+extra+' 大卡':'');
  }
  function item(type:string,family:string,kcal:number,why:string){group=type;kind=family;base=kcal;note=why}
  if(has(/^(加購|加點|加價|升級|加料|加一份|加大份量|單加|加肉|加菜|加蛋|加麵|加飯)/)&&!has(/套餐|組合/)){
    item('加購','單點',has(/飯|麵/)?165:has(/蛋/)?75:has(/肉/)?175:95,'按單一加購品項推估，不含主餐');rough=true;
  }else if(drink){
    const ml=Number(n.match(/(\d{2,4})(?:ml|毫升|cc)/i)?.[1]||0);
    const volume=(ml>0&&ml<=3000?ml:0)||Math.round(400*size);
    const plain=has(/礦泉水|白開水|無糖|美式|黑咖啡|氣泡水|零卡/)&&!has(/奶|漿|汁|啤酒|拿鐵|可可|珍珠/);
    const per=plain?0:has(/奶|珍|可可|拿鐵|冰沙/)?65:has(/豆漿|豆奶/)?40:38;
    item('飲料','飲料甜點',volume*per/100+(has(/珍珠|波霸|椰果|珍奶/)?100:0),'按 '+volume+' ml 試算，糖量、冰量與配料可能不同');
    spread=55;rough=true;
  }else if(!staple&&has(/冰淇淋|霜淇淋|甜甜圈|布丁|蛋糕|豆花|仙草|愛玉|剉冰|雪花冰|甜湯|紅豆湯|綠豆湯|湯圓|西米露|奶酪|可麗露|派$|麻糬|冰棒/)){
    item('甜點','飲料甜點',has(/冰棒|布丁|愛玉/)?145:320,'一般單份甜品，糖量、餡料與配料未明');rough=true;
  }else if(has(/水餃|鍋貼|煎餃|蒸餃|湯餃|小籠包|小籠湯包|湯包/)&&!has(/麵|飯|冬粉/)){
    const pieces=count||(has(/每顆|單顆|一顆|每粒|一粒/)?1:side?3:8);
    const inSoup=has(/湯餃|水餃湯/);
    const filling=n.replace(/玉米濃?湯/,'');
    const each=has(/鍋貼|煎餃/)?66:!inSoup?55:/韭菜/.test(filling)?58:/玉米|咖哩/.test(filling)?47:/鮮蝦/.test(filling)?52:55;
    item('餃類','麵餃',each*pieces+(inSoup?broth:0),'按 '+pieces+' 顆、每顆約 '+each+' 大卡'+(inSoup?brothNote:'')+'，不含沾醬');
    rough=rough||!count;
  }else if(has(/湯底|鍋底/)&&!has(/套餐|附飯|附麵|附肉|含肉|火鍋料|麵|餃|飯|冬粉|米粉/)){
    item('湯底','單點',broth,'按一人份湯汁估算，不含另點的肉菜與主食');rough=true;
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
    if(dry)portion('乾拌或炒麵','麵餃',4.5,protein,2.5,0.5,false,has(/豚骨|拉麵|麻辣|濃厚|叻沙/)?140:35);
    else{
      const plain=has(/牛肉?湯麵|清湯麵|雞湯麵|陽春麵|酸辣湯麵|古早味湯麵/);
      const add=has(/拉麵/)&&soup===80?broth*2:broth;
      portion('湯麵','麵餃',plain?4:4.5,plain?0.5:protein,.5,.5);
      base+=add;note+='，湯底另估 '+add+' 大卡';
    }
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
  }else if(has(/^(?:(?:半|一|小|大|1|1\.5|0\.5|1\/4|1\/2|3\/4)碗|\d{1,3}(?:克|公克|g))?(?:白飯|米飯|白米飯|(?<=碗)飯|^飯(?=\d))(?:$|\(|\d|半碗|一碗|加大)/i)){
    const units=riceUnits(has(/小碗/)?3:has(/大碗/)?6:4);
    item('單份主食','單點',units*70,'白飯約 '+Math.round(units*50)+' 克，每 50 克約 70 大卡，含水量會影響熱量');
    spread=grams>0?25:35;
  }else if(has(/^(白飯|白米飯|糙米飯|紫米飯|加飯|加麵|白米|白粥|王子麵|米飯)(\(|$)/)){
    portion('單份主食','單點',3,0,0,0);
  }else if(has(/便當|弁當|餐盒|定食|飯盒|飯包|盒餐|健康餐|自助餐|特餐/) || (!side&&category==='便當'&&!has(/單點|單品|湯$|加購/))){
    // Keep traditional/fried lunches separate from ordinary individual meal boxes.
    const box=has(/餐盒|健康餐|低脂餐|輕食餐/)&&!has(/特大|加大|雙主|雙拼|雙享|排骨|油炸|炸雞|雞排|控肉|焢肉|酥炸|三寶/);
    const vegBox=has(/蔬食|素食|全素|蛋奶素|奶蛋素|純素|蔬菜|時蔬|鮮蔬|菜菜|菇菇|綜合菇|野菇|田園|菜飯餐盒|無肉|纖食/)
      &&!has(/雞|鴨|鵝|牛|豬|羊|魚|蝦|海鮮|排骨|肉排|素肉|素排|素肚|植物肉|叉燒|火腿|香腸|控肉|炸|酥|油豆腐|百頁|百葉|天婦羅|雙拼|雙主|咖哩|焗烤/)&&!n.replace(/無肉/g,'').includes('肉');
    if(vegBox){
      const tofu=has(/豆腐|豆包|豆皮|豆干|豆乾|毛豆|豆類|豆排|杏鮑菇排/);
      const light=has(/餐盒|健康餐|輕食|纖食|低脂|低醣|減醣|低碳/);
      const eggs=has(/水煮蛋|煎蛋|炒蛋|滷蛋|溏心蛋/);
      portion('蔬食餐盒','便當',light?3:4,(tofu?2:.5)+(eggs?1:0),light?1.5:2.5,2,!has(/低碳|減醣|低醣|沙拉/),15);
    }else portion('便當','便當',box?4:4.5,meat?3:2,box?1.5:2.5,1.5,!has(/無飯|不含飯|去飯|無米|低碳|減醣|沙拉|無澱粉|不要飯|菜代飯/),has(/雙拼|雙主|雙享/)?180:box?20:40);
  }else if(has(/飯|丼|咖哩|蓋澆|鰻重|滷肉飯/)&&!has(/飯後|飯店|加飯/)){
    const braised=has(/滷肉飯|魯肉飯|肉燥飯|雞肉飯|火雞飯|瓜仔肉飯/);
    portion(has(/丼/)?'丼飯':'飯類','飯類',braised?3.5:4.5,braised?1.3:protein,1.5,braised?0.3:1,!has(/燴|拌|炒飯|壽司|捲|咖哩醬/),has(/咖哩|雙拼/)?140:40);
  }else if(has(/火鍋|小鍋|鍋物|涮涮|石頭鍋|壽喜燒|鍋$|麻辣燙|鍋\(/)){
    portion('鍋物','其他',3.5,4,3,2,false,140);rough=true;
  }else if(has(/^(?:玉米濃湯|酸辣湯|清湯|昆布湯|蔬菜湯|豚骨湯|玉米湯|奶油濃湯)(?:$|\(|不喝湯|湯喝一半)/)){
    item('湯品','單點',broth,'按一碗湯估算，濃稠度與實際喝湯量會影響熱量');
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
  const scale=drink||count||sizeRice||grams>0||group==='單份主食'&&has(/白飯|米飯/)?1:size;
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
