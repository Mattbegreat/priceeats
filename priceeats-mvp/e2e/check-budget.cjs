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
dishes=food;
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
  assert.equal(more.length,pool.filter(x=>x.rice&&x.high>cal&&x.high-Math.round(x.ricecal/2)<=cal).length);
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

console.log(checks,'filter combinations passed');
`;
eval(source+tests);
