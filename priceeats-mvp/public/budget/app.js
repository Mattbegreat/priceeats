'use strict';
const $=id=>document.getElementById(id),all=s=>Array.from(document.querySelectorAll(s));
const shapes={wallet:'M4 6h15a2 2 0 0 1 2 2v11H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2l13-2v4M21 11h-6v4h6',flame:'M13 2c2 8 7 7 7 13a8 8 0 0 1-16 0c0-4 2-7 4-8 0 3 1 4 2 4 3-3 3-6 3-9zM9 19q0-3 3-5 3 2 3 5',pin:'M20 10c0 6-8 12-8 12S4 16 4 10A8 8 0 1 1 20 10zM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',heart:'M12 21C-8 8 7-3 12 6c5-9 20 2 0 15Z',find:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',book:'M5 3h15v18H5Q3 21 3 19V5Q3 3 5 3ZM7 3v18m4-13h5m-5 4h5',walk:'M14 5a1.5 1.5 0 1 0-.1 0M6 14l1-4 5-2 4 5h4m-8-5-2 7 5 2v5M10 15l-2 4-4 3',plus:'M12 4v16M4 12h16',close:'M5 5l14 14M5 19 19 5'};
function icon(k){return '<i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="'+shapes[k]+'"/></svg></i>'}
all('[data-i]').forEach(n=>n.outerHTML=icon(n.dataset.i));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const time=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}),today=()=>time.format(new Date());
const key='pe-meal-budget-v1',sheet=$('sheet');
let db={fav:[],logs:[],goal:{cash:0,heat:0},area:'南港'},readOnly=false;
function warn(){readOnly=true;$('notice').hidden=false;$('notice').textContent='目前無法寫入裝置，這次變更只會保留到關閉分頁。請先匯出紀錄。'}
try{const old=JSON.parse(localStorage.getItem(key)||'null');if(old){if(!Array.isArray(old.fav)||!Array.isArray(old.logs)||!old.goal)throw Error();db=old}}catch{warn()}
function save(){if(!readOnly)try{localStorage.setItem(key,JSON.stringify(db))}catch{warn()}}
let dishes=[],lookup={},page='find',kind='全部',take=12,limit=600,day=today(),timer;
// A campaign may set public filters only. Diary and favorites stay local.
const query=new URLSearchParams(location.search);
// Preserve the existing tab's campaign and QA exclusion for a return to the main site.
try {
 const inbound=query.get('ref');
 if(query.getAll('ref').includes('internal_test')) sessionStorage.setItem('pe_ref','internal_test');
 else if(inbound&&/^[A-Za-z0-9_-]{1,40}$/.test(inbound)&&!sessionStorage.getItem('pe_ref')) sessionStorage.setItem('pe_ref',inbound);
} catch {}
const cash=Number(query.get('budget')), heat=Number(query.get('kcal'));
if(query.get('area')==='neihu') db.area='內湖';
if(query.get('area')==='nangang') db.area='南港';
// Explicit amounts include the top of the range. Only the 'unlimited' button clears it.
let noCashCap=false;
function setCash(amount){
  noCashCap=!amount;
  $('cash').max=String(Math.max(300,amount));
  $('cash').value=amount||300;
}
if(Number.isSafeInteger(cash)&&cash>=1&&cash<=100000)setCash(cash);
if(query.get('kcal')==='0'||(heat>=300&&heat<=1600&&heat%50===0))limit=heat;
let half=query.get('rice')==='half'&&!!limit;
$('full').onclick=()=>{half=false;render()};
$('half').onclick=()=>{half=true;$('official').checked=false;$('maybe').checked=false;render()};
function msg(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,2600)}
function selectBtns(q,fn){all(q).forEach(b=>{let yes=fn(b.dataset);b.classList.toggle('on',yes);b.setAttribute('aria-pressed',yes)})}
function sliders(){
const p=+$('cash').value;
$('money').textContent=noCashCap?'不限金額':p+' 元';$('limit').textContent=limit?limit+' 大卡':'不限';
for(const [id,val] of [['cash',p],['heat',limit||1600]]){const e=$(id);e.value=val;e.style.setProperty('--progress',100*(val-e.min)/(e.max-e.min)+'%');e.setAttribute('aria-valuetext',id==='heat'?$('limit').textContent:$('money').textContent)}
selectBtns('[data-p]',d=>+d.p===(noCashCap?0:p));selectBtns('[data-h]',d=>+d.h===limit);selectBtns('[data-area]',d=>d.area===db.area);selectBtns('[data-kind]',d=>d.kind===kind);
$('maybe').disabled=!limit;
if(!limit)$('maybe').checked=false;
}
const range=(l,h)=>l===h?String(l):l+'–'+h;
const price=x=>'$'+x.toLocaleString('zh-TW');
// All suggestions use the same selection rules as the visible list.
function criteria(){
  return {area:db.area, cap:noCashCap?Infinity:+$('cash').value, heat:limit,
    term:$('q').value.trim(), category:kind, labeled:$('official').checked,
    includeBorder:$('maybe').checked, reducedOnly:half};
}
const normalize=s=>s.toLowerCase().replaceAll('鷄','雞').replaceAll('魯肉','滷肉');
function groupsFor(c) {
  const matching=dishes.filter(x=>(c.category==='全部'||x.kind===c.category)&&
    normalize(x.s+x.n+x.area+x.g).includes(normalize(c.term)));
  if(page==='saved')return {full:matching.filter(x=>db.fav.includes(x.k))
    .sort((a,b)=>db.fav.indexOf(a.k)-db.fav.indexOf(b.k)),border:[],reduced:[]};
  const pool=matching.filter(x=>x.area===c.area&&x.p<=c.cap&&(!c.labeled||x.brand));
  const full=pool.filter(x=>!c.heat||x.high<=c.heat);
  const border=c.heat?pool.filter(x=>x.low<=c.heat&&x.high>c.heat):[];
  const reduced=c.heat&&!c.labeled?pool.filter(x=>x.rice&&x.high>c.heat&&
    calc(x,1,true,false,0).hi<=c.heat):[];
  return {full,border,reduced};
}
function filterDishes(){
const sort=$('order').value;
const {full,border,reduced}=groupsFor(criteria());
if(page==='saved')return full;
if(!limit||$('official').checked)half=false;
let list;
$('fullCount').textContent=full.length+' 道';
$('halfCount').textContent=reduced.length+' 道';
$('half').disabled=!limit||$('official').checked;
$('half').title=!limit?'請先選擇熱量上限':$('official').checked?'減飯後為估算，請先取消只看品牌標示':'查看半飯新選擇';
$('half').setAttribute('aria-pressed',String(half));
$('full').setAttribute('aria-pressed',String(!half));
$('riceNote').hidden=!half;
$('maybe').closest('label').hidden=half;
if(half)$('maybe').checked=false;
list=half?reduced:$('maybe').checked?full.concat(border):full;
$('num').textContent=half?reduced.length+' 道半飯試算':full.length+' 道符合'+(border.length&&$('maybe').checked?' ＋ '+border.length+' 道待確認':'');
$('amb').textContent='('+border.length+')';
const upper=x=>half?calc(x,1,true,false,0).hi:x.high;
const f={walk:(a,b)=>a.walk-b.walk,price:(a,b)=>a.p-b.p,low:(a,b)=>upper(a)-upper(b),new:(a,b)=>b.u.localeCompare(a.u)}[sort];
return list.sort((a,b)=>(limit?Number(upper(a)>limit)-Number(upper(b)>limit):0)||f(a,b)||Number(b.brand)-Number(a.brand)||b.u.localeCompare(a.u)||b.p-a.p);
}
function dishCard(x){
const reduce=page==='find'&&half, shown=calc(x,1,reduce,false,0);
let fav=db.fav.includes(x.k),cross=page==='find'&&!reduce&&limit&&x.high>limit;
return `<article><div class="line"><button class="name" data-meal="${x.k}">${esc(x.n)}</button><button class="favorite" data-fav="${x.k}" aria-pressed="${fav}" aria-label="${fav?'取消收藏':'收藏'}${esc(x.n)}">${icon('heart')}</button></div>
<div class="line"><span class="store">${esc(x.s)}</span><span class="walk">${icon('walk')}${x.walk} 分</span></div>
<div class="badges"><span class="pill ${x.brand&&!reduce?'checked':''}">${reduce?'半飯估算':x.brand?'品牌標示':'份量估算'}</span>${cross?'<span class="pill caution">可能超出</span>':''}<span>${page==='saved'?x.area+' · ':''}菜單 ${esc(x.u)}</span></div>

${reduce?'<p class="was">整份 '+range(x.low,x.high)+' 大卡・減飯約少 '+Math.round(x.ricecal/2)+' 大卡</p>':''}
<div class="metric"><div><strong>${price(x.p)}</strong><p>${reduce?'半飯約 ':x.brand?'':'約 '}${range(shown.lo,shown.hi)} 大卡</p></div><button class="add" data-meal="${x.k}">${icon('plus')}記一餐</button></div></article>`
}
// First offer a single reversible change. Never silently loosen either budget.
function clue(c){
  const choices=[];
  if(page==='find'&&c.heat&&!c.labeled){
    choices.push(c.reducedOnly?['full',{reducedOnly:false},'看整份']:['half',{reducedOnly:true},'看飯減半']);
  }
  if(c.term)choices.push(['term',{term:''},'清除關鍵字']);
  if(c.category!=='全部')choices.push(['kind',{category:'全部'},'看所有類別']);
  if(page==='find'){
    if(c.labeled)choices.push(['estimate',{labeled:false},'也看估算餐點']);
    const area=c.area==='南港'?'內湖':'南港';
    choices.push(['area',{area},'改看'+area]);
    if(c.cap<200){
      const alt={...c,cap:Infinity};
      const {full,reduced,border}=groupsFor(alt);
      const options=c.reducedOnly?reduced:c.includeBorder?full.concat(border):full;
      const next=Math.min(...options.map(x=>x.p));
      if(Number.isFinite(next)&&next>c.cap)choices.push(['price',{cap:next},'預算調到 '+next+' 元']);
    }
  }
  for(const [key,patch,label] of choices){
    const alt={...c,...patch};
    const {full,border,reduced}=groupsFor(alt);
    const count=page==='saved'?full.length:alt.reducedOnly?reduced.length:
      full.length+(alt.includeBorder?border.length:0);
    if(count)return {key,patch,label,count};
  }
  return null;
}
let suggestion=null;
function emptyPanel(){
  const saved=page==='saved'&&!db.fav.length;
  suggestion=saved?null:clue(criteria());
  const line=saved?'點一下餐點旁的愛心，下次就能直接回來找。':
    suggestion?'試試只改一個條件，能找到 '+suggestion.count+' 道餐點。':
    page==='saved'?'試著清除關鍵字或類別。':'試著放寬篩選，或改用其他關鍵字。';
  const action=saved?'data-tab="find"':suggestion?'data-clue':'data-reset';
  const title=saved?'先收藏第一道餐點':page==='saved'?'收藏裡沒找到這道餐點':'這次沒找到符合的餐點';
  return '<div class="empty case"><img class="case-icon" src="/inspector.webp" alt="" width="76" height="69">'+
    '<h3>'+title+'</h3><p>'+line+'</p><button class="primary" '+action+'>'+
    (saved?'去找餐點':suggestion?esc(suggestion.label):'清除篩選')+'</button></div>';
}
function applyClue(){
  if(!suggestion)return;
  const patch=suggestion.patch;
  if('area' in patch){db.area=patch.area;save()}
  if('category' in patch)kind=patch.category;
  if('term' in patch)$('q').value=patch.term;
  if('labeled' in patch)$('official').checked=patch.labeled;
  if('cap' in patch)setCash(patch.cap);
  if('reducedOnly' in patch)half=patch.reducedOnly;
  render();
  $('cards').querySelector('.name')?.focus({preventScroll:true});
  $('cards').scrollIntoView({block:'nearest'});
}
function render(reset=true){
$('spent').textContent=price(totals(today()).p);
if(page==='log'){diary();return}
if(reset)take=12;sliders();$('options').textContent=$('options').getAttribute('aria-expanded')==='true'?'收起篩選':kind==='全部'?'更多篩選':kind;const list=filterDishes();
$('cards').innerHTML=list.slice(0,take).map(dishCard).join('')||emptyPanel();
$('more').hidden=list.length<=take;$('more').textContent='再看 '+Math.min(12,list.length-take)+' 道';
}
function tab(t){
page=t;kind='全部';$('q').value='';$('browse').hidden=t==='log';$('diary').hidden=t!=='log';$('saveTitle').hidden=t!=='saved';$('criteria').hidden=$('finder').hidden=t==='saved';
if(t==='log')day=today();selectBtns('nav button',d=>d.tab===page);render();window.scrollTo(0,0)
}
function modal(title,html){
sheet.innerHTML='<div class="modal"><div class="line"><h2>'+esc(title)+'</h2><button class="close" data-close aria-label="關閉">'+icon('close')+'</button></div>'+html+'</div>';sheet.setAttribute('aria-label',title);if(!sheet.open)sheet.showModal();sheet.scrollTop=0
}
function totals(date){return db.logs.filter(x=>x.day===date).reduce((a,x)=>({lo:a.lo+x.lo,hi:a.hi+x.hi,p:a.p+x.p,unknown:a.unknown+Number(x.unknown)}),{lo:0,hi:0,p:0,unknown:0})}
function calc(x,portion,rice,egg,drink){
let cut=rice&&x.rice?Math.round(x.ricecal/2):0,add=(egg?75:0)+drink;
const step=n=>Math.max(0,Math.round((n-cut)*portion+add));
return {lo:step(x.low),hi:step(x.high)}
}
function meal(k,edit,copy){
const x=lookup[k],pre=edit||copy||{rice:page==='find'&&half&&!!x?.rice},isNew=!edit,unit=x?.units||[],custom=!x;
let body=custom?'':`<p class="gray">${esc(x.s)} · ${x.area} · 步行約 ${x.walk} 分</p><div class="line wrapline"><small>菜單 ${esc(x.u)} · ${price(x.p)}</small><a class="link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('台北市'+x.area+' '+x.s)}" rel="noopener noreferrer" target="_blank">${icon('pin')}地圖找店</a></div>
<div class="box"><span class="muted">${x.brand?'品牌標示・每份':'依菜名估算・每份'}</span><strong class="summary">${range(x.low,x.high)} 大卡</strong>
${x.brand?'<a href="'+esc(x.url)+'" rel="noopener noreferrer" target="_blank">'+esc(x.src)+'</a> · 2026/12/19 查核':`<details><summary>份量與估算依據</summary><p>${esc(x.hint)}。主食 ${unit[0]} 份、豆魚蛋肉 ${unit[1]} 份、油脂 ${unit[2]} 份、蔬菜 ${unit[3]} 份。</p><p>蛋白質食物每份按 ${x.coef} 大卡，另計炸衣或醬汁 ${x.extra} 大卡。中心值約 ${x.mid} 大卡，按 ±${x.d}% 向外取整。份量未秤重。</p>${x.ref?'<p>另有<a href="'+esc(x.url)+'" rel="noreferrer" target="_blank">'+esc(x.src)+'</a> '+Math.round(x.ref)+' 大卡，因版本或通路不同未直接套用。</p>':''}</details>`}</div>`;
modal(x?x.n:edit?'編輯紀錄':'自訂一餐',body+`<form id="entry">
${custom?'<label for="title">餐點名稱</label><input id="title" required maxlength="60" value="'+esc(pre.n)+'" placeholder="例如：早上的豆漿">':`<div class="fields"><div><label for="portion">吃了多少</label><select id="portion"><option value="1">整份</option><option value=".75">四分之三</option><option value=".5">半份</option><option value=".25">四分之一</option><option value="1.5">一份半</option><option value="2">兩份</option></select></div><div><label for="drink">飲料大卡</label><input type="number" min="0" max="5000" id="drink" inputmode="numeric" value="${pre.drink||0}"></div></div>
<div class="modes">${x.rice?'<label><input type="checkbox" id="rice" '+(pre.rice?'checked':'')+'>飯減半</label>':''}<label><input type="checkbox" id="egg" ${pre.egg?'checked':''}>多一顆蛋</label></div>
<p class="gray" id="adjust"></p>`}
<div class="fields"><div><label for="cost">實付金額（元）</label><input id="cost" type="number" required min="0" max="100000" inputmode="numeric" value="${pre.p??x?.p??''}"></div>
<div><label for="actual">自填整餐大卡</label><input type="number" min="1" max="30000" id="actual" inputmode="numeric" placeholder="${custom?'可以留空':'取代試算'}" value="${pre.actual||''}"></div></div>
<div class="fields"><div><label for="date">用餐日期</label><input type="date" id="date" required value="${pre.day||(page==='log'?day:today())}" max="${today()}"></div><div><label for="slot">餐別</label><select id="slot"><option>早餐</option><option>午餐</option><option>晚餐</option><option>點心</option></select></div></div>
<div id="exceed" hidden class="caution"></div><div class="box" id="amount" aria-live="polite"></div>
<button class="primary">${edit?'儲存修改':'加入用餐紀錄'}</button></form>`);
if(x)$('portion').value=String(pre.portion||1).replace(/^0\./,'.');
const hr=Number(new Intl.DateTimeFormat('en-US',{hour:'numeric',hourCycle:'h23',timeZone:'Asia/Taipei'}).format(new Date()));
$('slot').value=pre.slot||(hr<10?'早餐':hr<15?'午餐':hr<21?'晚餐':'點心');
function read(){
let portion=+($('portion')?.value||1),rice=!!$('rice')?.checked,egg=!!$('egg')?.checked,drink=+($('drink')?.value||0),actual=+$('actual').value,p=+$('cost').value;
let val=actual?{lo:actual,hi:actual}:x?calc(x,portion,rice,egg,drink):{lo:0,hi:0};
let mode=actual?'自填':custom?'熱量待補':x.brand&&portion===1&&!rice&&!egg&&!drink?'品牌標示':'估算';
if(x)$('adjust').textContent=(rice?'每份少約 '+Math.round(x.ricecal/2)+' 大卡，再乘食用比例。':'')+(egg?'加蛋另計 75 大卡。':'')+'飲料與加蛋各計一次，實付金額含加購。';
const notes=[];if(actual)notes.push('已用自填熱量取代整餐與加項');
if(isNew&&page==='find'){if(!noCashCap&&p>+$('cash').value)notes.push('金額已超出這餐預算');if(limit&&val.hi>limit)notes.push(val.lo>limit?'超過這餐熱量上限':'可能超過這餐熱量上限')}
$('exceed').hidden=!notes.length;$('exceed').textContent=notes.join('，');
$('amount').textContent=mode+'　'+(custom&&!actual?'':range(val.lo,val.hi)+' 大卡　')+price(p);
return {k:k||'',n:x?x.n:$('title').value.trim(),day:$('date').value,slot:$('slot').value,p,portion,rice,egg,drink,actual,...val,mode,unknown:custom&&!actual}
}
read();$('entry').oninput=read;$('entry').onsubmit=e=>{e.preventDefault();let v=read();if(!v.n){$('title').focus();return}if(isNew){v.id=crypto.randomUUID();db.logs.unshift(v)}else Object.assign(edit,v);save();sheet.close();day=v.day;render(false);msg(isNew?'已記錄 '+v.n+' · '+price(v.p):'已更新紀錄')}
}
function diary(){
const v=totals(day),r=db.logs.filter(x=>x.day===day),goal=db.goal;
const remain=(amount)=>amount<0?'超過 '+Math.abs(amount):'剩餘 '+amount;
const balance=()=>!goal.heat?'未設每日上限':v.unknown?'有餐點待補，暫不計餘額':v.lo>goal.heat?'超過 '+range(v.lo-goal.heat,v.hi-goal.heat)+' 大卡':v.hi>goal.heat?'可能已超過上限':'剩餘 '+range(goal.heat-v.hi,goal.heat-v.lo)+' 大卡';
const canSearch=day===today()&&(goal.cash||goal.heat)&&(!goal.cash||goal.cash-v.p>=1)&&(!goal.heat||(!v.unknown&&goal.heat-v.hi>=300));
$('diary').innerHTML=`<div class="line wrapline"><h1>用餐紀錄</h1><input aria-label="檢視日期" type="date" id="browseDay" value="${day}" max="${today()}"></div>
<div class="totals"><div class="panel"><div class="row">${icon('wallet')}已花費</div><strong class="summary">${price(v.p)}</strong><p class="gray">${goal.cash?remain(goal.cash-v.p)+' 元':'未設每日上限'}</p></div>
<div class="panel"><div class="row">${icon('flame')}已知熱量</div><strong class="summary">${v.unknown&&v.unknown===r.length?'待補':range(v.lo,v.hi)+' 大卡'}</strong><p class="gray">${balance()}</p></div></div>
<div class="line wrapline"><button class="add" id="goals">每日預算設定</button>${canSearch?'<button id="fromGoal" class="primary">用剩餘預算找餐</button>':''}</div>
<p class="muted" style="margin:12px 0 24px">依已記錄餐點計算。${v.unknown?v.unknown+' 筆未計入熱量。':''}熱量餘額以範圍呈現，找餐採剩餘下限，向下取至可選刻度。</p>
<div class="line"><h2>${day===today()?'今天':day} · ${r.length} 筆</h2><button data-custom class="primary">${icon('plus')}自訂一餐</button></div>
<div class="records">${r.map(x=>`<article><small>${esc(x.slot)} · ${esc(x.mode)}</small><h3>${esc(x.n)}</h3><p class="gray">${esc(lookup[x.k]?.s||'自訂餐點')} ${x.k?'・'+x.portion+' 份':''}${x.rice?'・半飯':''}${x.egg?'・加蛋':''}${x.drink?'・含飲料':''}</p><div class="line wrapline"><strong>${price(x.p)}${x.unknown?'':' · '+range(x.lo,x.hi)+' 大卡'}</strong><div class="row"><button data-again="${x.id}">再記</button><button data-edit="${x.id}">編輯</button><button data-del="${x.id}" class="danger">移除</button></div></div></article>`).join('')||'<div class="empty">這天還沒有紀錄。<button class="add" data-tab="find">到附近找餐</button></div>'}</div>
<div class="line wrapline" style="margin-top:25px"><h2>最近有紀錄的日期</h2><button class="add" id="export" ${db.logs.length?'':'disabled'}>匯出全部紀錄</button></div>
${[...new Set(db.logs.map(x=>x.day))].sort().reverse().slice(0,7).map(d=>{let a=totals(d);return '<button class="line wrapline" style="width:100%" data-day="'+d+'"><span>'+d+'</span><span>'+price(a.p)+' · '+(a.hi?range(a.lo,a.hi)+' 大卡':'')+(a.unknown?' 待補 '+a.unknown+' 筆':'')+'</span></button>'}).join('')}
<p class="tinted gray">紀錄與收藏只存在這個瀏覽器。換裝置不會同步，清除網站資料前請先匯出。</p>`;
$('browseDay').onchange=e=>{if(e.target.value&&e.target.value<=today()){day=e.target.value;diary()}};
$('goals').onclick=()=>{modal('每日預算設定',`<form id="budgetForm"><p>自訂每天的預算。留空即可取消該項上限。</p><label for="maxCash">金額（元）</label><input id="maxCash" type="number" min="1" max="100000" value="${goal.cash||''}"><label for="maxHeat">熱量（大卡）</label><input id="maxHeat" type="number" min="1" max="30000" value="${goal.heat||''}"><div class="actions"><button class="primary">儲存設定</button></div></form>`);$('budgetForm').onsubmit=e=>{e.preventDefault();db.goal={cash:+$('maxCash').value,heat:+$('maxHeat').value};save();sheet.close();diary()}};
if(canSearch)$('fromGoal').onclick=()=>{reset();setCash(goal.cash?goal.cash-v.p:0);limit=goal.heat?Math.min(1600,Math.floor((goal.heat-v.hi)/50)*50):0;tab('find');msg('已套用剩餘預算')};
$('export').onclick=()=>{const lines=[['日期','餐別','店名','品項','實付金額','大卡下限','大卡上限','依據','食用份數','半飯','加蛋','飲料大卡'],...db.logs.map(x=>[x.day,x.slot,lookup[x.k]?.s||'',x.n,x.p,x.unknown?'':x.lo,x.unknown?'':x.hi,x.mode,x.k?x.portion:'',x.rice?'是':'否',x.egg?'是':'否',x.drink])];const csv=lines.map(r=>r.map(v=>'"'+String(v).replace(/^([\s]*[+@=\-])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.download='食價登錄-'+today()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
}
function reset(){setCash(0);half=false;kind='全部';$('q').value='';limit=0;$('maybe').checked=$('official').checked=false;$('order').value='walk'}
$('options').onclick=()=>{let open=$('options').getAttribute('aria-expanded')==='false';$('options').setAttribute('aria-expanded',open);$('browse').classList.toggle('expanded',open);render(false)};
$('cash').oninput=()=>{noCashCap=false;render()};$('heat').oninput=e=>{limit=+e.target.value;render()};
['q','official','maybe','order'].forEach(id=>$(id).oninput=()=>render());
$('more').onclick=()=>{take+=12;render(false)};
$('kinds').innerHTML=['全部','便當','飯類','麵餃','早餐輕食'].map(k=>'<button data-kind="'+k+'">'+k+'</button>').join('');
document.addEventListener('click',e=>{
const btn=e.target.closest('button');if(!btn)return;const d=btn.dataset;
if(d.tab)return tab(d.tab);
if(d.clue!==undefined)return applyClue();
if(d.close!==undefined)return sheet.close();
if(d.area){db.area=d.area;save()}
else if(d.kind)kind=d.kind;
else if(d.p){setCash(+d.p);}
else if(d.h)limit=+d.h;
else if(d.reset!==undefined){if(page==='saved'){kind='全部';$('q').value=''}else reset()}
else if(d.fav){let had=db.fav.includes(d.fav);db.fav=had?db.fav.filter(k=>k!==d.fav):[d.fav,...db.fav];save();msg(had?'已移除收藏':'已加入收藏');return render(false)}
else if(d.meal)return meal(d.meal);
else if(d.custom!==undefined)return meal('');
else if(d.again){let x=db.logs.find(x=>x.id===d.again);return meal(x.k,null,{...x,day:today(),slot:''})}
else if(d.edit){let x=db.logs.find(x=>x.id===d.edit);return meal(x.k,x)}
else if(d.day){day=d.day;diary();return window.scrollTo(0,0)}
else if(d.del){let x=db.logs.find(x=>x.id===d.del);modal('移除這筆紀錄？','<p>'+esc(x.n)+' · '+price(x.p)+'</p><div class="actions"><button data-close>取消</button><button class="danger" id="yes">確認移除</button></div>');$('yes').onclick=()=>{db.logs=db.logs.filter(y=>y.id!==x.id);save();sheet.close();render();msg('已移除紀錄')};return}
else return;
render()
});
$('about').onclick=()=>modal('資料與估算方式',`<p>2026/12/12 食價登錄菜單快照，南港車站與內湖科技園區各選 100 道，含早餐及小份單品。步行時間從區域中心估算，店家售價及供應以現場為準。</p>
<p>10 道依 12/19 品牌公開標示取整數。其餘 190 道依菜名推估份量，參考<a href="https://www.cmuh.cmu.edu.tw/HealthEdus/Detail?no=4799" target="_blank" rel="noreferrer">食物代換表</a>。豆魚蛋肉每份依類型計 55、75 或 120 大卡，混合餡料暫以 90 大卡估計。炸衣、醬汁另作假設。</p><p>顯示的上下限為中心值加減 20% 至 30% 的情境估算，並非實測值或保證。飯減半只列額外符合的選擇，價格不變，調整後一律屬估算。炒飯、拌飯不套用。修改飯量時只扣推估米飯，食用比例則套用至整份主餐。自填熱量會覆蓋所有加項。</p><p>預設只列標示或估算上限符合的餐點。開啟「含可能超出」會加列橫跨門檻者。</p><p><a href="validation.html">查看第二輪獨立對照</a></p>`);
window.addEventListener('storage',e=>{if(e.key===key&&e.newValue&&!sheet.open){db=JSON.parse(e.newValue);render(false)}});
fetch('dishes.json').then(r=>r.json()).then(a=>{dishes=a;lookup=Object.fromEntries(a.map(x=>[x.k,x]));render()}).catch(()=>{$('cards').innerHTML='<div class="empty">餐點載入失敗，請檢查連線後重新整理。</div>'})
