import {describe,it,expect} from 'vitest';
import {buildSeed,seedToDataset} from '@/data/seed';
import {buildIndex,search,dailySeed} from '@/lib/search/filter';
import {b2,review,unreliable} from '@/lib/search/menu-review';
import {energyText,withinEnergy} from '@/lib/search/meal-energy';
import {energy} from '@/lib/energy';
import {NANGANG_STATION} from '@/data/centers';
import {DEFAULT_PARAMS,parseQuery,buildQuery} from '@/lib/search/params';
import {alternatives,atSlot,covers,eligible,hours,pick,storeKey,offsetDay} from '@/lib/search/meal-picks';
import {emptyBook,loadBook,changeBook,record,week,undo,amount} from '@/lib/storage/meal-book';
import type {FoodView} from '@/types';

const day='2026-12-20';
const date=new Date(day+'T15:59Z');
const p={...DEFAULT_PARAMS,...NANGANG_STATION,budget:100,sides:false,slot:'lunch' as const};
const base=buildIndex(seedToDataset(buildSeed(),date),date)[0];
const ids=Object.keys(hours);
function dish(i:number,name='牛肉飯',price=100,id=ids[i]??String(i)):FoodView{
  return {...base,categoryName:'飯類',tagNames:[],distanceM:100,
    restaurant:{...base.restaurant,id,name:hours[id]?.name??'未核店',google_place_id:null,is_test_data:false,latitude:p.lat,longitude:p.lng},
    food:{...base.food,id:i+'-'+name,name,restaurant_id:id,price,is_available:true}};
}
describe('找餐、換一批和比較',()=>{
  it('台北跨日、一般餐期、假日、例外、宵夜及未核對',()=>{
    expect(dailySeed(date)).toBe(day);
    expect(dailySeed(new Date('2026-12-20T16:00Z'))).toBe('2026-12-21');
    const h=hours[ids[4]];
    expect(covers(h,day,'lunch')).toBe(false);
    expect(covers(h,'2026-12-21','lunch')).toBe(true);
    expect(covers(h,'2026-12-25','lunch')).toBe(false);
    expect(covers({...h,closed:['2026-12-21']},'2026-12-21','lunch')).toBe(false);
    expect(covers({...h,regular:[[1300,1400]]},'2026-12-21','lunch')).toBe(false);
    expect(atSlot(dish(0).restaurant,day,'breakfast')).toBe(false);
    expect(eligible([dish(9)],p,day,{})).toHaveLength(0);
    expect(search([dish(9)],p)).toHaveLength(1);
  });
  it('邊界、兒童餐、單點、距離與已略過都不能放寬',()=>{
    const ok=dish(0);
    const list=[ok,dish(1,'炒飯',101),dish(1,'兒童午餐'),dish(1,'蒸煮麵'),dish(1,'牛丼（迷你碗）'),{...dish(1),distanceM:501}];
    expect(eligible(list,p,day,{})).toEqual([ok]);
    expect(eligible(list,{...p,mood:'soup'},day,{})).toEqual([]);
    expect(eligible(list,{...p,cat:'早餐'},day,{})).toEqual([]);
    const skip={[storeKey(ok.restaurant)]:{name:'a',until:offsetDay(day,7)}};
    expect(eligible(list,p,'2026-12-26',skip)).toEqual([]);
    expect(eligible(list,p,'2026-12-27',skip)).toEqual([ok]);
    expect(eligible([dish(0,'名稱不明')],{...p,kcal:600},day,{})).toHaveLength(0);
  });
  it('同日排序可重現、先換店再換菜、同一地點只選一次',()=>{
    const list=Array.from({length:6},(_,i)=>dish(i));
    const a=pick(list,day);
    expect(pick(list,day)).toEqual(a);
    expect(pick(list,'next',a).every(x=>!a.includes(x))).toBe(true);
    const alias=dish(9);
    alias.restaurant.google_place_id=list[0].restaurant.google_place_id='same';
    list[1].restaurant.name=list[0].restaurant.name;
    expect(pick([list[0],alias,list[1]],day)).toHaveLength(2);
    expect(pick([dish(0)],day)).toHaveLength(1);
  });
  it('最多同店兩道和他店一道，不得超過原價',()=>{
    const original=dish(0,'炒飯',90);
    const pool=[original,dish(0,'甲飯',91),dish(0,'乙飯',90),dish(0,'丙飯',89),dish(0,'丁飯',80),dish(1,'戊飯',80),dish(2,'己飯',80)];
    const result=alternatives(pool,original);
    expect(result.map(v=>v.food.name)).toEqual(['乙飯','丙飯','戊飯']);
  });
  it('舊網址及餐期、情境往返',()=>{
    const s=parseQuery('?area=nangang&view=results&budget=100&ref=share',true);
    expect(s.params.lat).toBe(p.lat);
    const q=buildQuery({...s,params:{...s.params,slot:'dinner',mood:'light'}});
    expect(parseQuery(q,true).params).toMatchObject({budget:100,slot:'dinner',mood:'light'});
  });
});
describe('證據與分類',()=>{
  it('同名不同分處，原始資料保留，B2 不提供標示或熱量命中',()=>{
    for(const n of ['雞腿便當','排骨經典便當','植物肉蔬食便當（蛋素）','懷舊排骨菜飯','鮭魚便當','五行素便當（紫米飯）','控肉便當','蔥油鹹水雞便當','醬燒雞丁便當']){
      const v=dish(9,n);v.restaurant.name=b2;
      expect(energyText(v)).toBe('');
      expect(withinEnergy(v,1600)).toBe(false);
      expect(search([v],{...p,kcal:1600})).toHaveLength(0);
    }
    expect(energyText(dish(9,'雞腿便當'))).not.toContain('536');
    expect(energy(b2,'蔥油鹹水雞便當','便當',false,false).mid).toBe(1080);
  });
  it('熱量區間異常不顯示',()=>{
    expect(unreliable('奶油薄片',{low:200,high:710})).toBe(true);
    expect(unreliable('散壽司丼',{low:60,high:200})).toBe(true);
    expect(unreliable('雙主餐',{low:570,high:1710})).toBe(true);
  });
  it('用餐廳、單位和括號判斷',()=>{
    for(const [shop,name] of [["JIM'S PIZZA 南港",'經典美式（單片）'],['格拉比','啤酒花魷魚圈圈'],['串居留','醬燒麻糬茄串']]){
      expect(review(shop,name)?.[0]).toBe(true);
      expect(energy(shop,name,'小吃',true,false).kind).toBe('單點');
    }
    expect(review('香港茶餐廳','金牌牛乳湯（河粉）')?.[0]).toBe(false);
    expect(review('高麗園','平日午餐（兒童6~12歲）')?.[0]).toBe(true);
    expect(review('港式','滑蛋豆腐湯（生麵）')?.[0]).toBe(false);
  });
});
describe('沿用本機餐簿',()=>{
  it('整數、零及未知金額分開',()=>{
    expect(amount('')).toBeNull();expect(amount('0')).toBe(0);
    for(const bad of ['-1','1.01','100001','1e4'])expect(()=>amount(bad)).toThrow();
  });
  it('既有收藏及歷史保留，立即查帳、重載、復原、台灣週一換週',()=>{
    let json=JSON.stringify({...emptyBook(),fav:['abc'],other:42});
    const store={getItem:()=>json,setItem:(_:string,v:string)=>{json=v}};
    const b=changeBook(b=>record(b,dish(0),day,'lunch','整份','100','id'),store);
    expect(week(b,day)).toMatchObject({left:500,from:'2026-12-14',end:day});
    expect(week(loadBook(store),'2026-12-21').left).toBe(600);
    changeBook(b=>undo(b,'id'),store);
    expect(week(loadBook(store),day).left).toBe(600);
    expect(loadBook(store)).toMatchObject({fav:['abc'],other:42});
  });
  it('不明份量不推算，未填不計零',()=>{
    const b=emptyBook();
    record(b,dish(0),day,'lunch','不記份量','','a');
    record(b,dish(1),day,'dinner','有減飯或份量不同','0','b');
    expect(b.logs[0]).toMatchObject({unknown:true,p:0,portion:null});
    expect(week(b,day)).toMatchObject({spent:0,missing:1});
  });
  it('封鎖、損壞格式都不覆寫',()=>{
    expect(()=>changeBook(()=>{}, {getItem(){throw Error()}} as unknown as Storage)).toThrow();
    expect(()=>loadBook({getItem:()=>'{'})).toThrow();
    expect(()=>loadBook({getItem:()=>'{}'})).toThrow();
  });
});

import {daily,manualEntry} from '@/lib/storage/meal-day';
import {dayTrips} from '@/lib/search/day-trip';

describe('食物日誌與一日旅行誌',()=>{
  it('導覽深連結保留原搜尋條件',()=>{
    for(const view of ['diary','trip'] as const){
      expect(parseQuery(buildQuery({view,food:null,params:p}))).toMatchObject({view,params:{slot:'lunch',budget:100}});
    }
  });
  it('新舊紀錄共用；補記前一天只影響該日，0 元和未知分開',()=>{
    const b=emptyBook();
    b.goal={cash:300,heat:1800};
    const x={slot:'早餐',n:'蛋餅',actual:350,p:0};
    manualEntry(b,day,'a',x,false);
    manualEntry(b,offsetDay(day,-1),'b',{...x,p:55},false);
    expect(daily(b,day)).toMatchObject({left:300,energy:1450,caps:{budget:300,kcal:1450},unpaid:0});
    expect(daily(b,offsetDay(day,-1)).spent).toBe(55);
    expect(week(b,day).spent).toBe(55);
    manualEntry(b,day,'a',{...x,p:null,actual:0},true);
    expect(daily(b,day)).toMatchObject({left:null,energy:null,caps:null,unpaid:1,unknown:1});
    undo(b,'a');
    expect(daily(b,day).logs).toHaveLength(0);
  });
  it('調整實付保留原熱量區間；剩餘大卡按上界和 50 向下取整',()=>{
    const b=emptyBook();
    b.goal={cash:260,heat:1000};
    b.logs=[{id:'a',day,slot:'午餐',n:'牛肉飯',p:100,lo:450,hi:523,mode:'估算'}];
    manualEntry(b,day,'a',{slot:'午餐',n:'牛肉飯',p:90,actual:0},true);
    expect(daily(b,day)).toMatchObject({lo:450,hi:523,caps:{budget:170,kcal:450}});
    b.goal.heat=800;
    expect(daily(b,day).caps).toBeNull();
    b.goal={cash:90,heat:0};
    expect(daily(b,day).caps).toBeNull();
  });
  it('兩家主餐合計不超支，遇到假日、未核餐期、略過的店不能硬湊',()=>{
    const a=dish(0,'牛肉飯',105),b=dish(1,'烏龍麵',130),c=dish(9,'豬肉飯',60);
    const rows=[a,b,c,dish(0,'咖哩飯',120)];
    expect(dayTrips(rows,day,235,500,{})).toHaveLength(2);
    expect(dayTrips(rows,day,235,500,{}).every(x=>x.total===235)).toBe(true);
    expect(dayTrips(rows,day,234,500,{})).toEqual([]);
    expect(dayTrips(rows,'2026-12-25',235,500,{})).toEqual([]);
    expect(dayTrips(rows,day,235,500,{[storeKey(a.restaurant)]:{name:'a',until:'2026-12-21'}})).toEqual([]);
  });
});

import {currentPlan,menuSuggestions,planWeek,weeklyPools,resolveWeek,sourceDish,type Answers} from '@/lib/search/weekly';
import {asText,cardContent,shareable} from '@/lib/storage/journal-card';
describe('每週測驗、菜單與我的週記',()=>{
  const a:Answers={start:day,taste:'mix',budget:700,area:'nangang',dist:500};
  const rows=[dish(0,'牛丼',89),dish(1,'豆皮烏龍麵',90),dish(2,'雞肉飯',130),dish(3,'蝦仁炒飯',150),dish(4,'烤肉飯',105),dish(9,'便宜炒飯',20)];
  it('同額候選避開最近記過的同一道，保留每日預算和收藏偏好',()=>{
    const x=dish(0,'雞肉飯'),y=dish(1,'蛋炒飯');
    const pools=[{day,rows:[x,y]}];
    const first=planWeek(pools,a).picks[0].id;
    const log={day,n:'',id:'1',p:100,foodId:first,slot:'午餐'};
    expect(planWeek(pools,a,[log],[first]).picks[0].id).not.toBe(first);
    expect(planWeek(pools,{...a,budget:90},[],[first]).picks).toHaveLength(0);
  });
  it('只排已核對的門市，預留餐費，假日不排，七天後重新測驗',()=>{
    const pools=weeklyPools(rows,a,{});
    const plan=planWeek(pools,a);
    const week=resolveWeek(pools,plan);
    expect(week).toHaveLength(7);
    expect(plan.picks).toHaveLength(6);
    expect(week.find(x=>x.day==='2026-12-25')?.v).toBeUndefined();
    expect(week.every(x=>!x.v||x.v.food.name!=='便宜炒飯')).toBe(true);
    expect(week.reduce((sum,x)=>sum+(x.v?.food.price??0),0)).toBeLessThanOrEqual(a.budget);
    expect(currentPlan(plan,'2026-12-26')).toBe(true);
    expect(currentPlan(plan,'2026-12-27')).toBe(false);
    expect(planWeek(pools,a)).toEqual(plan);
    expect(planWeek(pools,{...a,budget:89}).picks).toHaveLength(1);
  });
  it('不會跨區或越過口味、熱量和略過條件，重新載入不偷換餐點',()=>{
    const noodle={...a,taste:'noodle' as const};
    const pools=weeklyPools(rows,noodle,{});
    const plan=planWeek(pools,noodle);
    expect(plan.picks.length).toBeGreaterThan(0);
    expect(plan.picks.every(x=>x.id===rows[1].food.id)).toBe(true);
    for(const change of [{area:'neihu'},{kcal:1}]){
      expect(planWeek(weeklyPools(rows,{...noodle,...change},{}),noodle).picks).toHaveLength(0);
    }
    const blocked=weeklyPools(rows,a,{[storeKey(rows[1].restaurant)]:{name:'x',until:'2026-12-28'}});
    expect(resolveWeek(blocked,plan).every(x=>!x.v)).toBe(true);
  });
  it('可由舊帳本對回餐點，優先顯示本週、剛看過、吃過、收藏；不猜同名來源',()=>{
    const b=emptyBook();
    record(b,rows[0],day,'snack','整份','89','z');
    expect(b.logs[0]).toMatchObject({foodId:rows[0].food.id,slot:'點心',area:'nangang',menuPrice:89});
    const old={...b.logs[0],foodId:undefined,k:'pilot-id'};
    expect(sourceDish(old,rows)).toBe(rows[0]);
    expect(sourceDish(old,[...rows,rows[0]])).toBeUndefined();
    const list=menuSuggestions(rows,'',[old],[rows[2].food.id],[rows[1].food.id],rows[3].food.id);
    expect(list.slice(0,4).map(x=>x.label)).toEqual(['今日安排','剛看過','吃過','收藏']);
    expect(menuSuggestions(rows,'すき家 牛丼',[],[],[])).toHaveLength(1);
  });
  it('分享只帶已選餐名、順序和心得，預設不含店址、金額、熱量或私人鏈結',()=>{
    const b=emptyBook();
    record(b,rows[0],day,'lunch','整份','89','a');
    record(b,rows[1],day,'dinner','整份','90','b');
    record(b,rows[4],offsetDay(day,-7),'lunch','整份','105','c');
    const logs=shareable(b.logs,day);
    const card=cardContent(logs,['b','c','a'],'慢慢吃',false);
    expect(asText(card)).toBe('我的美食週記\n慢慢吃\n1. 豆皮烏龍麵\n2. 牛丼\n食價登錄 PriceEats');
    expect(asText(cardContent(logs,['a'],'',true))).toContain('すき家');
    expect(asText(cardContent(logs,['a'],'',false,{a:'再訪',b:'不該匯出'}))).toContain('牛丼\n再訪');
    expect(asText(cardContent(logs,['a'],'',false,{b:'不該匯出'}))).not.toContain('不該匯出');
    expect(cardContent(logs,[],'',true).items).toEqual([]);
  });
});
