const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'../public/budget/',name),'utf8');
const food=JSON.parse(read('dishes.json'));
assert.equal(food.length,200);
assert.equal(new Set(food.map(x=>x.k)).size,200);
assert.equal(new Set(food.map(x=>x.n+x.s)).size,200);
assert.equal(food.filter(x=>x.brand).length,10);
assert(food.every(x=>x.low>0&&x.high>=x.mid&&x.mid>=x.low&&x.p<=200&&x.p>0&&(!x.brand||x.low===x.high)));
const els={};
const document={getElementById:id=>els[id]??={value:'',getAttribute:()=>null,setAttribute(){},style:{setProperty(){}},closest:()=>({})},querySelectorAll:()=>[],addEventListener(){}};
const window={addEventListener(){}},location={search:''},localStorage={getItem(){return null}},fetch=()=>new Promise(()=>{});
const source=read('app.js');
const tests=`
loading=false;dishes=food;
$('order').value='walk';
let checks=0;
for(const [area,n,k] of [['南港',34,3],['內湖',37,10]]){
 db.area=area; assert.equal(food.filter(x=>x.area===area).length,100);
 for(let p=25;p<=200;p+=5)for(let cal=300;cal<=1600;cal+=50){
  $('cash').value=p;limit=cal;half=false;
  const whole=filterDishes();half=true;
  const more=filterDishes();
  const pool=food.filter(x=>x.area===area&&x.p<=p);
  assert.equal(whole.length,pool.filter(x=>x.high<=cal).length);
  assert.equal(more.length,pool.filter(x=>x.rice&&x.high>cal&&x.high-Math.round(x.ricecal/2)+(x.brand?Math.ceil(Math.round(x.ricecal/2)*.35):0)<=cal).length);
  assert(more.every(x=>x.rice&&!/炒飯|拌飯/.test(x.n)&&!whole.includes(x)&&calc(x,1,true,false,0).hi<=cal&&x.high>cal&&x.p<=p&&x.area===area));
  if(p===100&&cal===600){assert.equal(whole.length,n);assert.equal(more.length,k);console.log(area,n,k)}
  checks++;
 }
 $('official').checked=true;filterDishes();assert.equal(half,false);$('official').checked=false;
 limit=0;half=true;filterDishes();assert.equal(half,false);
}
$('cash').value=200;sliders();assert.equal($('money').textContent,'200 元');
reset();sliders();assert.equal($('money').textContent,'不限金額');
$('cash').value=150;$('cash').oninput();assert.equal($('money').textContent,'150 元');
for(const exact of [1,24,79,99,156,200,299,400]){
 setCash(exact);sliders();assert.equal($('money').textContent,exact+' 元');
 assert(filterDishes().every(x=>x.p<=exact));
}
console.log('cash cap checks passed');
let suggested=0;
for(const area of ['南港','內湖'])for(const cap of [10,50,100,150])for(const heat of [350,500,600,800])
for(const term of ['','鐵路滷肉飯','雞胸','牛','不存在的測試品名'])for(const category of ['全部','飯類','便當'])
for(const labeled of [true,false])for(const reducedOnly of [false,true]){
  if(labeled&&reducedOnly)continue;
  const c={area,cap,heat,term,category,labeled,reducedOnly,includeBorder:false};
  let visible=q=>{const g=groupsFor(q);return q.reducedOnly?g.reduced:g.full};
  if(visible(c).length)continue;
  const hint=clue(c);
  if(!hint)continue;
  assert.equal(Object.keys(hint.patch).length,1);
  assert.equal(visible({...c,...hint.patch}).length,hint.count);
  assert(hint.count>0);
  suggested++;
}
assert(suggested>0);
console.log(suggested,'single-step suggestions verified');

const c={area:'南港',cap:100,heat:600,term:'泡菜牛丼（中碗）',category:'全部',labeled:false,reducedOnly:false};
const item=id=>food.find(x=>x.k===id);
const caps=capsFor(c,today());
assert(!matchesDiet('五行素便當','紅燒牛湯麵（無肉）'));
assert(!matchesDiet('全素','植物肉蔬食便當（蛋素）'));
assert(!matchesDiet('梅鰻素宴','懷舊排骨菜飯'));
assert.equal(alternative(item('N102'),c,{cash:100,heat:Infinity}).item.k,'N63');
const trial=emptyAlternative(c);
assert.equal(trial.offer.item.k,'N82');
assert.equal(trial.offer.cost,99);
assert.equal(trial.offer.hi,520);
assert.match(trial.reason,/19 元/);
assert.equal(emptyAlternative({...c,term:'未知品項'}),null);
assert.equal(emptyAlternative({...c,cap:1}),null);
assert.equal(emptyAlternative({...c,term:'鐵路滷肉飯'}).offer.hi,550);
const drinkSwap=alternative(item('N82'),c,caps,{drink:100,p:99});
assert(drinkSwap.same&&drinkSwap.halfRice&&drinkSwap.hi<=600);
assert(!alternative(item('N82'),c,caps,{actual:800})?.same);
assert.equal(alternative(item('N119'),c,caps,{drink:3000}),null);
assert.equal(alternative(item('N119'),c,caps,{egg:true,p:250}),null);
db.goal={cash:200,heat:1200};
db.logs=[{day:today(),p:120,lo:500,hi:720,unknown:false}];
const daily=capsFor(c,today());
assert.equal(daily.cash,80);assert.equal(daily.heat,480);
assert(daily.dailyCash&&daily.dailyHeat);
db.logs[0].unknown=true;assert.equal(emptyAlternative(c),null);
db.logs=[];db.goal={cash:0,heat:0};
let offered=0,checked=0;
for(const x of food)for(const cash of [1,80,100,150,Infinity])for(const heat of [300,500,600,Infinity])
for(const labeled of [true,false]){
  if(x.p<=cash&&x.high<=heat)continue;
  checked++;
  const offer=alternative(x,{...c,area:x.area,labeled},{cash,heat});
  if(!offer)continue;
  assert(offer.cost<=cash && offer.hi<=heat && offer.item.area===x.area);
  if(offer.same)assert(offer.halfRice&&x.rice&&offer.cost===x.p);
  if(labeled)assert(offer.marked);
  offered++;
}
assert(offered>0);console.log(checked,'over-limit cases,',offered,'offers passed');
console.log(checks,'filter combinations passed');
`;
eval(source+tests);
