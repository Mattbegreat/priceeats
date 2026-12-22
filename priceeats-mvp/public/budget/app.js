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
let dishes=[],lookup={},page='find',kind='全部',take=3,limit=0,day=today(),timer;
// A campaign may set public filters only. Diary and favorites stay local.
const query=new URLSearchParams(location.search);
// Preserve the existing tab's campaign and QA exclusion for a return to the main site.
try {
 const inbound=query.get('ref');
 if(query.getAll('ref').includes('internal_test')) sessionStorage.setItem('pe_ref','internal_test');
 else if(inbound&&/^[A-Za-z0-9_-]{1,40}$/.test(inbound)&&!sessionStorage.getItem('pe_ref')) sessionStorage.setItem('pe_ref',inbound);
} catch {}
const cash=Number(query.get('budget')), heat=Number(query.get('kcal'));
const places={nangang:['南港','南港車站'],neihu:['內湖','內湖科技園區'],xinyi:['市政府','市政府站'],songshan:['松山','松山車站'],xizhi:['汐止','汐止車站'],donghu:['東湖','東湖站'],zhongxiao:['忠孝復興','忠孝復興站'],minsheng:['民生','民生社區']};
$('area').innerHTML=Object.entries(places).map(([key,p])=>'<option value="'+key+'">'+p[1]+'</option>').join('');
if(Object.hasOwn(places,query.get('area')))db.area=places[query.get('area')][0];
if(!Object.values(places).some(p=>p[0]===db.area))db.area='南港';
function rememberArea(x){
  if(!x)return;
  db.menuArea??={};db.menuArea[x.k]=slugFor(x.area);
}
const walkText=x=>x.walk>21?'約 '+(x.walk*0.07).toFixed(1)+' 公里':'步行約 '+x.walk+' 分';
// Explicit amounts include the top of the range. Only the 'unlimited' button clears it.
let noCashCap=false;
function setCash(amount){
  noCashCap=!amount;
  $('cash').max=String(Math.max(300,amount));
  $('cash').value=amount||300;
}
if(Number.isSafeInteger(cash)&&cash>=1&&cash<=100000)setCash(cash);
if(query.get('kcal')==='0'||(heat>=300&&heat<=1600&&heat%50===0))limit=heat;
if (query.get('rice')==='half' && !query.has('kcal')) limit=600;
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
const price=x=>x==null?'實付未填':'$'+x.toLocaleString('zh-TW');
// All suggestions use the same selection rules as the visible list.
function criteria(){
  return {area:db.area, cap:noCashCap?Infinity:+$('cash').value, heat:limit,
    term:$('q').value.trim(), category:kind, labeled:$('official').checked,
    includeExtra:!!$('includeExtra').checked,includeBorder:$('maybe').checked, reducedOnly:half};
}
const normalize=s=>s.toLowerCase().replaceAll('鷄','雞').replaceAll('魯肉','滷肉');
function groupsFor(c) {
  const term=normalize(c.term);
  const matching=dishes.filter(x=>(c.category==='全部'||x.kind===c.category)&&
    (!term||normalize(x.s+x.n+x.area+x.g).includes(term)));
  if(page==='saved')return {full:matching.filter(x=>db.fav.includes(x.k))
    .sort((a,b)=>db.fav.indexOf(a.k)-db.fav.indexOf(b.k)),border:[],reduced:[]};
  const pool=matching.filter(x=>(!x.hiddenEnergy||!c.heat)&&x.area===c.area&&(!x.extraItem||c.includeExtra||c.term||x.kind===c.category)&&x.p<=c.cap&&(!c.labeled||x.brand));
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
$('half').closest('.riceSwitch').hidden=$('half').disabled;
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
<div class="line"><span class="store">${esc(x.s)}</span><span class="walk">${icon('walk')}${walkText(x)}</span></div>
<div class="badges">${x.hiddenEnergy?'<span class="pill">品項或熱量待核對</span>':''}${x.brand&&!reduce?'<span class="pill checked">品牌標示</span>':''}${cross?'<span class="pill caution">可能超出</span>':''}${x.multi?'<span class="pill">可能多人份</span>':''}</div>
${reduce?'<p class="was">整份 '+range(x.low,x.high)+' 大卡・減飯約少 '+Math.round(x.ricecal/2)+' 大卡</p>':''}
<div class="metric"><div><strong>${price(x.p)}</strong>${x.rough&&!reduce&&(!limit||page==='saved')?'':`<p>${reduce?'半飯約 ':x.brand?'':x.rough?'粗估 ':'約 '}${range(shown.lo,shown.hi)} 大卡</p>`}</div><button class="add" data-meal="${x.k}">${icon('plus')}記一餐</button></div></article>`
}
// Compare the upper end of each estimate. A missing cap is Infinity, never zero.
function capsFor(c, dayKey) {
  const goal=db.goal, used=totals(dayKey);
  const dayCash=goal.cash&&!used.unpaid ? goal.cash-used.p : Infinity;
  const dayHeat=goal.heat && !used.unknown ? goal.heat-used.hi : Infinity;
  return {cash:Math.min(c.cap,dayCash), heat:Math.min(c.heat||Infinity,dayHeat),
    dailyCash:dayCash<c.cap, dailyHeat:dayHeat<(c.heat||Infinity),
    missing:!!(goal.heat&&used.unknown)};
}
function overBudget(cost, lo, hi, caps) {
  const notes=[];
  if(cost>caps.cash) notes.push(caps.cash<0?'今日餐費已超出預算':
    '超出'+(caps.dailyCash?'今日餘額':'這餐預算')+' '+(cost-caps.cash)+' 元');
  if(hi>caps.heat) notes.push(caps.heat<0?'今日熱量可能已超過上限':
    (lo<=caps.heat?'可能超過':'超過')+(caps.dailyHeat?'今日剩餘熱量':'這餐熱量上限')+
    (lo<=caps.heat?'，最多約 ':'約 ')+(hi-caps.heat)+' 大卡');
  return notes;
}
function baseName(n){return normalize(n).replace(/[（(].*?[)）]/g,'').trim()}
// Match explicit menu wording only. "No meat pieces" can still mean meat broth.
function matchesDiet(name,candidate){
  if(/全素|純素|vegan/i.test(name))return /全素|純素|vegan/i.test(candidate);
  if(/素|蔬食|植物肉/.test(name))return /素|蔬食|植物肉/.test(candidate);
  if(/無肉/.test(name))return /素|蔬食|植物肉|無肉/.test(candidate);
  return true;
}
function alternative(source,c,caps,draft={}){
  if(caps.missing || caps.cash<=0 || caps.heat<=0)return null;
  const {portion=1,rice=false,egg=false,drink=0,actual=0,p=source?.p}=draft;
  const extraCost=(egg||drink)&&source?Math.max(0,p-source.p):0;
  const candidates=[];
  for(const item of dishes){
    if(item.rough||item.extraItem||item.multi||(item.walk>22&&item.s!==source?.s))continue;
    if(item.parts&&(draft.drink||draft.egg))continue;
    if(item.area!==c.area || (c.labeled&&!item.brand))continue;
    if(c.category!=='全部'&&item.kind!==c.category)continue;
    const same=item.k===source?.k;
    if(same && (draft.adjusted||actual||rice||!item.rice||p>caps.cash))continue;
    if(!same&&source&&!matchesDiet(source.n,item.n))continue;
    const cost=same?p:item.p*Math.ceil(portion)+extraCost;
    if(cost>caps.cash)continue;
    const full=calc(item,portion,false,egg,drink);
    const halfRice=same||full.hi>caps.heat||!!(rice&&item.rice);
    if(halfRice&&(!item.rice||c.labeled))continue;
    const val=halfRice?calc(item,portion,true,egg,drink):full;
    if(val.hi>caps.heat)continue;
    const sameShop=source?.s===item.s;
    const similar=source&&baseName(source.n)===baseName(item.n);
    // Serving change, like-for-like in the same shop, then nearby equivalents.
    const rank=same?0:sameShop&&similar?1:sameShop&&source.g===item.g?2:
      similar?3:sameShop&&source.kind===item.kind?4:source?.g===item.g?5:
      source?.kind===item.kind?6:sameShop?7:8;
    candidates.push({item,cost,halfRice,same,sameShop,rank,...val,
      extraCost:same?0:extraCost, marked:item.brand&&!halfRice&&portion===1&&!egg&&!drink});
  }
  return candidates.sort((a,b)=>a.rank-b.rank||Number(a.halfRice)-Number(b.halfRice)||
    Number(a.item.u.includes('舊資料'))-Number(b.item.u.includes('舊資料'))||
    a.item.walk-b.item.walk||b.item.u.localeCompare(a.item.u)||a.cost-b.cost)[0]||null;
}
function proposalCard(offer, action, reason, detail=''){
  const {item,cost,halfRice,same,sameShop,lo,hi,marked}=offer;
  const label=same?'飯減半，價格不變':(sameShop?'同店・':'')+item.n+(halfRice?'（半飯）':'');
  const line=price(cost)+' · '+(marked?'標示 ':'約 ')+range(lo,hi)+' 大卡';
  return '<div class="advice"><div class="guide"><img src="/inspector.webp" width="40" height="37" alt=""><div>'+
    '<strong>食價稽查員</strong><div>'+esc(reason)+'</div></div></div>'+
    '<button class="proposal" type="button" data-proposal="'+action+'"><span><b>'+esc(label)+'</b>'+
    (!same?'<small>'+esc(item.s)+' · '+walkText(item)+'</small>':'')+
    '<span>'+esc(line)+'</span></span><b class="try">'+(same?'試算半飯':action==='find'?'看餐點':'試換這道')+' ›</b></button>'+
    (detail?'<small>'+esc(detail)+'</small>':'')+'</div>';
}
function emptyAlternative(c){
  // Use the requested dish as the reference when a name search is blocked.
  const matching=groupsFor({...c,cap:Infinity,heat:0}).full;
  if(!matching.length||c.reducedOnly||!c.term)return null;
  const caps=capsFor(c,today());
  const target=matching.find(x=>x.k===query.get('dish')&&normalize(x.n)===normalize(c.term));
  const source=target||matching.slice().sort((a,b)=>Number(normalize(b.n)===normalize(c.term))-
    Number(normalize(a.n)===normalize(c.term))||Number(b.p<=caps.cash)-Number(a.p<=caps.cash)||
    a.p-b.p||a.high-b.high)[0];
  const notes=overBudget(source.p,source.low,source.high,caps);
  if(!notes.length||source.hiddenEnergy)return null;
  if(source.multi||source.extraItem)return null;
  const offer=alternative(source,c,caps);
  if(!offer)return null;
  return {offer,reason:source.n+'・'+notes.join('，')};
}

// First offer a single reversible change. Never silently loosen either budget.
function clue(c){
  const choices=[];
  if(page==='find'&&c.heat&&!c.labeled){
    choices.push(c.reducedOnly?['full',{reducedOnly:false},'看整份']:['half',{reducedOnly:true},'看飯減半']);
  }
  if(c.term)choices.push(['term',{term:''},'清除關鍵字']);
  if(c.category!=='全部')choices.push(['kind',{category:'全部'},'看所有類別']);
  for(const [key,patch,label] of choices){
    const alt={...c,...patch};
    const {full,border,reduced}=groupsFor(alt);
    const count=page==='saved'?full.length:alt.reducedOnly?reduced.length:
      full.length+(alt.includeBorder?border.length:0);
    if(count)return {key,patch,label,count};
  }
  return null;
}
let suggestion=null, emptyOffer=null;
function emptyPanel(){
  emptyOffer=page==='find'?emptyAlternative(criteria()):null;
  if(emptyOffer){
    const {offer,reason}=emptyOffer;
    return proposalCard(offer,'find',reason,offer.same?'只減飯量，配菜照吃。':'保留原預算，點開查看替代餐點。');
  }
  const saved=page==='saved'&&!db.fav.length;
  suggestion=saved?null:clue(criteria());
  const c=criteria();
  const floor=page==='find'&&!suggestion ? Math.min(...groupsFor({...c,cap:Infinity}).full.map(x=>x.p)) : Infinity;
  const gap=Number.isFinite(floor)&&floor>c.cap;
  const line=gap?'符合其他條件的整份餐點從 '+floor+' 元起，還差 '+(floor-c.cap)+' 元。':saved?'點一下餐點旁的愛心，下次就能直接回來找。':
    suggestion?'改一個條件，就有其他選擇。':
    page==='saved'?'試著清除關鍵字或類別。':'本區目前沒有符合的餐點，試試其他關鍵字或類別。';
  const action=saved?'data-tab="find"':suggestion?'data-clue':page==='saved'?'data-reset':'data-adjust';
  const title=saved?'先收藏第一道餐點':page==='saved'?'收藏裡沒找到這道餐點':'這次沒找到符合的餐點';
  return '<div class="empty case"><img class="case-icon" src="/inspector.webp" alt="" width="76" height="69">'+
    '<h3>'+title+'</h3><p>'+line+'</p><button class="primary" '+action+'>'+
    (saved?'去找餐點':suggestion?esc(suggestion.label):page==='saved'?'清除篩選':'回到篩選條件')+'</button></div>';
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
if(loading&&page!=='log'){sliders();return}
const summary=totals(today());$('spent').textContent=price(summary.p)+(summary.unpaid?' · '+summary.unpaid+' 筆未填':'');
if(page==='log'){diary();return}
if(reset)take=3;sliders();$('options').textContent=$('options').getAttribute('aria-expanded')==='true'?'收起篩選':kind==='全部'?'更多篩選':kind;const list=filterDishes();
$('cards').innerHTML=list.slice(0,take).map(dishCard).join('')||emptyPanel();
$('more').hidden=list.length<=take;$('more').textContent='再看 '+Math.min(3,list.length-take)+' 道';
}
function tab(t){
page=t;kind='全部';$('q').value='';$('browse').hidden=t==='log';$('diary').hidden=t!=='log';$('saveTitle').hidden=t!=='saved';$('criteria').hidden=$('finder').hidden=t==='saved';
if(t==='log')day=today();selectBtns('nav button',d=>d.tab===page);render();window.scrollTo(0,0)
}
function modal(title,html){
sheet.innerHTML='<div class="modal"><div class="line"><h2>'+esc(title)+'</h2><button class="close" data-close aria-label="關閉">'+icon('close')+'</button></div>'+html+'</div>';sheet.setAttribute('aria-label',title);if(!sheet.open)sheet.showModal();sheet.scrollTop=0
}
function totals(date){return db.logs.filter(x=>x.day===date).reduce((a,x)=>({lo:a.lo+x.lo,hi:a.hi+x.hi,p:a.p+(x.p??0),unpaid:a.unpaid+Number(x.p==null),unknown:a.unknown+Number(x.unknown)}),{lo:0,hi:0,p:0,unpaid:0,unknown:0})}
function calc(x,portion,rice,egg,drink){
const cut=rice&&x.rice?Math.round(x.ricecal/2):0,margin=x.brand?Math.ceil(cut*.35):0;
const step=(n,addon)=>Math.max(0,Math.round((n-cut)*portion))+(egg?addon:0)+drink;
return {lo:step(x.low-margin,48),hi:step(x.high+margin,102)}
}
// A one-shot draft travels inside this tab. Nothing from the photo goes into the URL.
function pendingEstimate(k){
  if(query.get('draft')!=='1')return null;
  try{
    const raw=sessionStorage.getItem('pe-assist');
    sessionStorage.removeItem('pe-assist');
    const v=JSON.parse(raw||'null');
    if(v?.k!==k||!Number.isFinite(v.time)||Math.abs(Date.now()-v.time)>600000)return null;
    if(typeof v.n!=='string'||!v.n.trim()||v.n.length>100||![0.25,0.5,0.75,1,1.5,2].includes(v.portion))return null;
    if(![v.low,v.high].every(Number.isSafeInteger)||v.low<0||v.high<v.low||v.high>30000)return null;
    return {adjusted:v.original===true?null:{n:v.n,low:v.low,high:v.high,other:v.other===true},portion:v.portion,egg:v.egg===true};
  }catch{return null}
}
function meal(k,edit,copy,original=null){
const row=lookup[k];
const x=row?.hiddenEnergy||(edit||copy)?.portion===null||(edit||copy)?.unknown?undefined:row,pre=edit||copy||(row?.hiddenEnergy?{n:row.n,shop:row.s}:null)||{rice:page==='find'&&half&&!!x?.rice},isNew=!edit,unit=x?.units||[],custom=!x;
const adjusted=x&&pre.adjusted, estimateRow=adjusted?{...x,...adjusted,rice:false,ricecal:0,brand:false}:x;
let body=custom?'':`<p class="gray meal-store">${esc(x.s)}</p>
<details class="evidence"><summary>菜單與熱量依據</summary>
<p>菜單 ${esc(x.u)} · ${price(x.p)} · ${walkText(x)}</p>
<div class="box"><span class="muted">${x.brand?'品牌標示・每份':x.multi?'粗估・可能多人份，請確認食用比例':x.rough?'粗估・份量或內容待確認':x.parts?'單品加總・已含飲料':'依菜名估算・每份'}</span><strong class="summary">${range(x.low,x.high)} 大卡</strong>
${x.brand?'<a href="'+esc(x.url)+'" rel="noopener noreferrer" target="_blank">'+esc(x.src)+'</a> · 2026/12/19 查核':`<details><summary>份量與估算依據</summary><p>${esc(x.hint)}。${unit.length?`主食 ${unit[0]} 份、豆魚蛋肉 ${unit[1]} 份、油脂 ${unit[2]} 份、蔬菜 ${unit[3]} 份。</p><p>蛋白質食物每份按 ${x.coef} 大卡，另計炸衣或醬汁 ${x.extra} 大卡。`:''}${x.parts?x.parts.map(part=>'<a target="_blank" rel="noreferrer" href="'+esc(part.url)+'">'+esc(part.name)+' '+part.kcal+' 大卡</a>').join(' ＋ '):'中心值約 '+x.mid+' 大卡，按 ±'+x.d+'% 向外取整。份量未秤重。'}</p>${x.ref?'<p>另有<a href="'+esc(x.url)+'" rel="noreferrer" target="_blank">'+esc(x.src)+'</a> '+Math.round(x.ref)+' 大卡，因版本或通路不同未直接套用。</p>':''}</details>`}</div></details>`;
if(adjusted){
  body=adjusted.other?'<p class="gray">已更換餐點，請填實付金額。</p>':'<p class="gray">'+esc(x.s)+' · 菜單品項 '+esc(x.n)+'</p><p class="box">依確認的內容估算，每份 '+range(adjusted.low,adjusted.high)+' 大卡。加購另計。</p>';
}
modal(adjusted?adjusted.n:x?x.n:edit?'編輯紀錄':'自訂一餐',body+`<form id="entry">
${custom?'<label for="title">餐點名稱</label><input id="title" required maxlength="60" value="'+esc(pre.n)+'" placeholder="例如：早上的豆漿">':''}
<div class="fields main-fields">${custom?`<div><label for="actual">自填整餐大卡</label><input type="number" min="1" max="30000" id="actual" inputmode="numeric" placeholder="${custom?'可以留空':'取代試算'}" value="${pre.actual||''}"></div>`:`<div><label for="portion">吃了多少</label><select id="portion"><option value="1">整份</option><option value=".75">四分之三</option><option value=".5">半份</option><option value=".25">四分之一</option><option value="1.5">一份半</option><option value="2">兩份</option></select></div>`}<div><label for="cost">實付金額（元）</label><input id="cost" type="number" required min="0" max="100000" inputmode="numeric" value="${'p' in pre?(pre.p??''):(adjusted?.other?'':x?.p)??''}"></div>
</div>
${custom?'':`<details class="entry-more" id="extras" ${pre.rice||pre.egg||pre.drink||pre.actual?'open':''}><summary>${x.rice&&!adjusted?'飯量、':''}加購與自填熱量</summary>
<div class="modes">${x.rice&&!adjusted?'<label><input type="checkbox" id="rice" '+(pre.rice?'checked':'')+'>飯減半</label>':''}<label><input type="checkbox" id="egg" ${pre.egg?'checked':''}>多一顆蛋</label></div>
<p class="gray" id="adjust"></p><div class="fields"><div><label for="drink">飲料大卡</label><input type="number" min="0" max="5000" id="drink" inputmode="numeric" value="${pre.drink||0}"></div><div><label for="actual">自填整餐大卡</label><input type="number" min="1" max="30000" id="actual" inputmode="numeric" placeholder="${custom?'可以留空':'取代試算'}" value="${pre.actual||''}"></div></div></details>`}
<details class="entry-more"><summary id="when">用餐時間</summary><div class="fields"><div><label for="date">用餐日期</label><input type="date" id="date" required value="${pre.day||(page==='log'?day:today())}" max="${today()}"></div><div><label for="slot">餐別</label><select id="slot"><option>早餐</option><option>午餐</option><option>晚餐</option><option>點心</option></select></div></div>
</details>
<div id="guide" aria-live="polite" hidden></div>
<div id="exceed" hidden class="caution"></div>
${original?'<button type="button" id="undoMeal">還原原餐點與輸入</button>':''}
<div class="entry-action">
<div class="box" id="amount" aria-live="polite"></div>
<button class="primary" type="submit">${edit?'儲存修改':'加入用餐紀錄'}</button></div></form>`);
if(original)$('undoMeal').onclick=()=>meal(original.k,null,original);
if(x)$('portion').value=String(pre.portion||1).replace(/^0\./,'.');
const hr=Number(new Intl.DateTimeFormat('en-US',{hour:'numeric',hourCycle:'h23',timeZone:'Asia/Taipei'}).format(new Date()));
$('slot').value=pre.slot||(hr<10?'早餐':hr<15?'午餐':hr<21?'晚餐':'點心');
function read(){
let portion=+($('portion')?.value||1),rice=!!$('rice')?.checked,egg=!!$('egg')?.checked,drink=+($('drink')?.value||0),actual=+$('actual').value,p=$('cost').value===''?null:+$('cost').value;
let val=actual?{lo:actual,hi:actual}:x?calc(estimateRow,portion,rice,egg,drink):{lo:0,hi:0};
let mode=actual?'自填':custom?'熱量待補':adjusted?'份量估算':x.brand&&portion===1&&!rice&&!egg&&!drink?'品牌標示':x.rough?'粗估':'估算';
if(x)$('adjust').textContent=(rice?'每份少約 '+Math.round(x.ricecal/2)+' 大卡，再乘食用比例。':'')+(egg?'加蛋另估約 75 大卡。':'')+'飲料與加蛋各計一次，實付金額含加購。';
$('when').textContent=($('date').value===today()?'今天':$('date').value||'請選日期')+' · '+$('slot').value+'　更改';
const notes=[];
const draft={portionNote:custom?pre.portionNote||'':undefined,shop:pre.shop||row?.s||'',k:k||'',adjusted:adjusted||null,n:x?estimateRow.n:$('title').value.trim(),day:$('date').value,slot:$('slot').value,p,portion:custom&&k?null:portion,rice,egg,drink,actual,...val,mode,unknown:custom&&!actual};
if(actual&&!custom)notes.push('自填熱量已包含整餐與加項');
const guide=$('guide');
guide.innerHTML='';
if(isNew && x && !adjusted?.other && draft.day===today() && $('cost').value!=='' && $('entry').checkValidity()){
  const c=criteria();
  c.area=x.area;
  if(page!=='find'){
    c.category='全部'; c.labeled=false;
    if(page==='log'){c.cap=Infinity;c.heat=0}
  }
  const caps=capsFor(c,draft.day);
  const reasons=overBudget(p,val.lo,val.hi,caps);
  const option=reasons.length&&!x.extraItem&&!x.multi?alternative(estimateRow,c,caps,draft):null;
  if(option){
    let detail='';
    if(!option.same){
      if(actual)detail='換餐後改用新餐點的熱量。';
      if(egg||drink)detail+='保留加項，暫計加購 '+option.extraCost+' 元，請核對實付金額。';
      else detail+='換餐依菜單價試算，請核對實付金額。';
      if(portion!==1)detail+='沿用 '+portion+' 份，按 '+Math.ceil(portion)+' 份計價。';
    }
    guide.innerHTML=proposalCard(option,'meal',reasons.join('，'),detail);
    guide.querySelector('button').onclick=()=>{
      const replacement={...draft,adjusted:null,k:option.item.k,p:option.cost,rice:option.halfRice,actual:0};
      meal(option.item.k,null,replacement,original||draft);
      $('undoMeal').focus({preventScroll:true});
      $('undoMeal').scrollIntoView({block:'nearest'});
    };
  }else if(reasons.length){
    notes.push(...reasons);
    if(caps.missing)notes.push('有餐點熱量待補，暫不推薦');
    else notes.push('目前沒有符合條件的替代餐點');
  }
}
guide.hidden=!guide.firstChild;
$('exceed').hidden=!notes.length;$('exceed').textContent=notes.join('，');
const paid=$('cost').value===''?'金額待填':$('cost').validity.valid?price(p):'請確認金額';
$('amount').textContent=mode+'　'+(custom&&!actual?'':range(val.lo,val.hi)+' 大卡　')+paid;
return draft;

}
$('entry').addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true},true);
read();$('entry').oninput=read;$('entry').onsubmit=e=>{e.preventDefault();let v=read();if(!v.n){$('title').focus();return}if(isNew){rememberArea(x);v.id=crypto.randomUUID();db.logs.unshift(v)}else Object.assign(edit,v);save();sheet.close();
if(isNew&&page!=='log')tab('log');
day=v.day;render(false);
msg(readOnly?'僅暫存在此分頁':isNew?'已記錄 '+v.n+' · '+price(v.p):'已更新紀錄')}
}
function repeatChoice(x){
 const buttons=[true,false].map(value=>`<button type="button" data-repeat="${esc(x.id)}" data-value="${value}" aria-pressed="${x.wouldEatAgain===value}">${x.wouldEatAgain===value?'✓ ':''}${value?'會再吃':'不會再吃'}</button>`).join('');
 return `<div class="eat-again" role="group" aria-label="${esc(x.n)}，這餐還會再吃嗎？"><div>這餐還會再吃嗎？</div>${buttons}</div>`;
}
function diary(){
const v=totals(day),r=db.logs.filter(x=>x.day===day),goal=db.goal;
const remain=(amount)=>amount<0?'超過 '+Math.abs(amount):'剩餘 '+amount;
const balance=()=>!goal.heat?'未設每日上限':v.unknown?'有餐點待補，暫不計餘額':v.lo>goal.heat?'超過 '+range(v.lo-goal.heat,v.hi-goal.heat)+' 大卡':v.hi>goal.heat?'可能已超過上限':'剩餘 '+range(goal.heat-v.hi,goal.heat-v.lo)+' 大卡';
const canSearch=!(goal.cash&&v.unpaid)&&day===today()&&(goal.cash||goal.heat)&&(!goal.cash||goal.cash-v.p>=1)&&(!goal.heat||(!v.unknown&&goal.heat-v.hi>=300));
$('diary').innerHTML=`<div class="line wrapline"><h1>用餐紀錄</h1><input aria-label="檢視日期" type="date" id="browseDay" value="${day}" max="${today()}"></div>
<div class="totals"><div class="panel"><div class="row">${icon('wallet')}已花費</div><strong class="summary">${price(v.p)}</strong><p class="gray">${v.unpaid?'已知花費 · '+v.unpaid+' 筆未填':goal.cash?remain(goal.cash-v.p)+' 元':'未設每日上限'}</p></div>
<div class="panel"><div class="row">${icon('flame')}已知熱量</div><strong class="summary">${v.unknown&&v.unknown===r.length?'待補':range(v.lo,v.hi)+' 大卡'}</strong><p class="gray">${balance()}</p></div></div>
<div class="line wrapline"><button class="add" id="goals">每日預算設定</button>${canSearch?'<button id="fromGoal" class="primary">用剩餘預算找餐</button>':''}</div>
${v.unknown?'<p class="muted">'+v.unknown+' 筆未計入熱量。</p>':''}
${canSearch?'<p class="muted">找餐依剩餘預算下限篩選。</p>':''}
<div class="line"><h2>${day===today()?'今天':day} · ${r.length} 筆</h2><button data-custom class="primary">${icon('plus')}自訂一餐</button></div>
<div class="records">${r.map((x,i)=>`<article><small>${esc(x.slot)} · ${esc(x.mode)}</small><h3>${esc(x.n)}</h3><p class="gray">${esc(x.adjusted?.other?'自訂餐點':x.shop||lookup[x.k]?.s||'自訂餐點')} ${x.portionNote?'・'+esc(x.portionNote):x.k&&x.portion?'・'+x.portion+' 份':''}${x.rice?'・半飯':''}${x.egg?'・加蛋':''}${x.drink?'・含飲料':''}</p><div class="line wrapline"><strong>${price(x.p)}${x.unknown?'':' · '+range(x.lo,x.hi)+' 大卡'}</strong><div class="row"><button data-again="${x.id}">再記</button><button data-edit="${x.id}">編輯</button><button data-del="${x.id}" class="danger">移除</button></div></div>${i===0?repeatChoice(x):`<details><summary>${typeof x.wouldEatAgain==='boolean'?(x.wouldEatAgain?'會再吃':'不會再吃'):'這餐還會再吃嗎？'}</summary>${repeatChoice(x)}</details>`}</article>`).join('')||'<div class="empty">這天還沒有紀錄。<button class="add" data-tab="find">到附近找餐</button></div>'}</div>
<details class="entry-more"><summary>歷史紀錄與匯出</summary><div class="line wrapline"><h2>最近有紀錄的日期</h2><button class="add" id="export" ${db.logs.length?'':'disabled'}>匯出全部紀錄</button></div>
${[...new Set(db.logs.map(x=>x.day))].sort().reverse().slice(0,7).map(d=>{let a=totals(d);return '<button class="line wrapline" style="width:100%" data-day="'+d+'"><span>'+d+'</span><span>'+price(a.p)+(a.unpaid?' · '+a.unpaid+' 筆未填':'')+' · '+(a.hi?range(a.lo,a.hi)+' 大卡':'')+(a.unknown?' 待補 '+a.unknown+' 筆':'')+'</span></button>'}).join('')}
<p class="tinted gray">紀錄與收藏只存在這個瀏覽器。換裝置不會同步，清除網站資料前請先匯出。</p></details>`;
$('browseDay').onchange=e=>{if(e.target.value&&e.target.value<=today()){day=e.target.value;diary()}};
$('goals').onclick=()=>{modal('每日預算設定',`<form id="budgetForm"><p>自訂每天的預算。留空即可取消該項上限。</p><label for="maxCash">金額（元）</label><input id="maxCash" type="number" min="1" max="100000" value="${goal.cash||''}"><label for="maxHeat">熱量（大卡）</label><input id="maxHeat" type="number" min="1" max="30000" value="${goal.heat||''}"><div class="actions"><button class="primary">儲存設定</button></div></form>`);$('budgetForm').onsubmit=e=>{e.preventDefault();db.goal={cash:+$('maxCash').value,heat:+$('maxHeat').value};save();sheet.close();diary()}};
if(canSearch)$('fromGoal').onclick=()=>{reset();setCash(goal.cash?goal.cash-v.p:0);limit=goal.heat?Math.min(1600,Math.floor((goal.heat-v.hi)/50)*50):0;tab('find');msg('已套用剩餘預算')};
$('export').onclick=()=>{const lines=[['日期','餐別','店名','品項','實付金額','大卡下限','大卡上限','依據','食用份數','半飯','加蛋','飲料大卡','再吃意願'],...db.logs.map(x=>[x.day,x.slot,x.adjusted?.other?'':x.shop||lookup[x.k]?.s||'',x.n,x.p??'',x.unknown?'':x.lo,x.unknown?'':x.hi,x.mode,x.portionNote||(x.k?x.portion??'':''),x.rice?'是':'否',x.egg?'是':'否',x.drink,typeof x.wouldEatAgain==='boolean'?(x.wouldEatAgain?'會再吃':'不會再吃'):''])];const csv=lines.map(r=>r.map(v=>'"'+String(v).replace(/^([\s]*[+@=\-])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.download='食價登錄-'+today()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
}
function reset(){$('includeExtra').checked=false;setCash(0);half=false;kind='全部';$('q').value='';limit=0;$('maybe').checked=$('official').checked=false;$('order').value='walk'}
function expandCap(which){
  for(const key of ['Cash','Heat']){
    const open=key===which;
    $('pick'+key).setAttribute('aria-expanded',String(open));
    $(key.toLowerCase()+'Panel').hidden=!open;
  }
}
for(const key of ['Cash','Heat']){
  const btn=$('pick'+key);
  btn.onclick=()=>expandCap(btn.getAttribute('aria-expanded')==='true'?'':key);
}
$('options').onclick=()=>{let open=$('options').getAttribute('aria-expanded')==='false';$('options').setAttribute('aria-expanded',open);$('browse').classList.toggle('expanded',open);render(false)};
$('cash').oninput=()=>{noCashCap=false;render()};$('heat').oninput=e=>{limit=+e.target.value;render()};
['q','official','maybe','order','includeExtra'].forEach(id=>$(id).oninput=()=>render());
$('more').onclick=()=>{take+=3;render(false)};
$('kinds').innerHTML=['全部','便當','飯類','麵餃','早餐輕食','單點','飲料甜點','其他'].map(k=>'<button data-kind="'+k+'">'+k+'</button>').join('');
document.addEventListener('click',e=>{
const btn=e.target.closest('button');if(!btn)return;const d=btn.dataset;
if(d.repeat){
  const x=db.logs.find(item=>item.id===d.repeat);if(!x)return;
  const value=d.value==='true';
  if(x.wouldEatAgain===value)delete x.wouldEatAgain;else x.wouldEatAgain=value;
  save();
  const group=btn.closest('.eat-again');
  for(const item of group.querySelectorAll('button')){
    const yes=item.dataset.value==='true',selected=x.wouldEatAgain===yes;
    item.setAttribute('aria-pressed',String(selected));
    item.textContent=(selected?'✓ ':'')+(yes?'會再吃':'不會再吃');
  }
  const summary=group.closest('details')?.querySelector('summary');
  if(summary)summary.textContent=typeof x.wouldEatAgain==='boolean'?(x.wouldEatAgain?'會再吃':'不會再吃'):'這餐還會再吃嗎？';
  return;
}
if(d.proposal==='find'&&emptyOffer){
  const {item,halfRice}=emptyOffer.offer;
  return meal(item.k,null,{rice:halfRice});
}
if(d.adjust!==undefined){expandCap('Cash');$('cash').focus();return $('cash').scrollIntoView({block:'center'})}
if(d.tab)return tab(d.tab);
if(d.clue!==undefined)return applyClue();
if(d.close!==undefined)return sheet.close();
if(d.kind)kind=d.kind;
else if(d.p){setCash(+d.p);expandCap('');}
else if(d.h){limit=+d.h;expandCap('');}
else if(d.reset!==undefined){if(page==='saved'){kind='全部';$('q').value=''}else reset()}
else if(d.fav){rememberArea(lookup[d.fav]);let had=db.fav.includes(d.fav);db.fav=had?db.fav.filter(k=>k!==d.fav):[d.fav,...db.fav];save();msg(had?'已移除收藏':'已加入收藏');return render(false)}
else if(d.meal)return meal(d.meal);
else if(d.custom!==undefined)return meal('');
else if(d.again){let x=db.logs.find(x=>x.id===d.again);return meal(x.k,null,{...x,day:today(),slot:''})}
else if(d.edit){let x=db.logs.find(x=>x.id===d.edit);return meal(x.k,x)}
else if(d.day){day=d.day;diary();return window.scrollTo(0,0)}
else if(d.del){let x=db.logs.find(x=>x.id===d.del);modal('移除這筆紀錄？','<p>'+esc(x.n)+' · '+price(x.p)+'</p><div class="actions"><button data-close>取消</button><button class="danger" id="yes">確認移除</button></div>');$('yes').onclick=()=>{db.logs=db.logs.filter(y=>y.id!==x.id);save();sheet.close();render();msg('已移除紀錄')};return}
else return;
render()
});
$('about').onclick=()=>modal('資料與估算方式',`<p>${esc($('coverage').textContent)}</p><p>每次正式部署重新彙整供應中的公開餐點。按最近區域中心歸類，步行時間以該中心起算。售價及供應以現場為準。</p>
<p>品牌標示採核對過的標準單品。其他餐點依名稱、大小、顆數及烹調方式試算，參考<a href="https://www.cmuh.cmu.edu.tw/HealthEdus/Detail?no=4799" target="_blank" rel="noreferrer">食物代換表</a>。部分餐點按常見單份概估。估算上下限為份量情境，非實測或保證。粗估品項的不確定性較大，請優先使用餐盒標示修正。</p><p>稽查員會先試算減飯，再找同區可替換的餐點，優先考慮同店及類似品項。已設定每日預算時，記餐建議也會參考當日剩餘額度。替代選項仍須自行核對食材、價格與份量。</p><p>顯示的上下限為中心值加減 20% 至 65% 的情境估算，並非實測值或保證。飯減半只列額外符合的選擇，價格不變，調整後一律屬估算。炒飯、拌飯不套用。修改飯量時只扣推估米飯，食用比例則套用至整份主餐。自填熱量會覆蓋所有加項。</p><p>預設只列標示或估算上限符合的餐點。開啟「含可能超出」會加列橫跨門檻者。</p><p><a href="validation.html">查看估算誤差</a></p>`);
const cache=new Map();
const slugFor=area=>Object.keys(places).find(k=>places[k][0]===area);
let coverage, revision=0, loading=false;
const dataFile=async path=>{
  const res=await fetch(path,{cache:'no-cache'});
  if(!res.ok)throw Error('menu');
  return res.json();
};
async function getMenu(slug){
  if(!cache.has(slug))cache.set(slug,(async()=>{
    const meta=coverage.areas.find(x=>x.slug===slug);
    if(!meta)throw Error('area');
    const rows=await dataFile('menu-'+slug+'.json?v='+encodeURIComponent(coverage.date));
    if(rows.length!==meta.total)throw Error('incomplete');
    for(const x of rows)x.area=places[slug][0];
    return rows;
  })().catch(e=>{cache.delete(slug);throw e}));
  return cache.get(slug);
}
async function loadMenu(focusKey){
  const seq=++revision;
  const area=db.area,slug=slugFor(area);
  loading=true;sliders();
  $('area').value=slug;
  $('areaCount').textContent='讀取菜單中…';
  $('cards').innerHTML='<p role="status">讀取餐點中…</p>';
  $('more').hidden=true;
  $('num').textContent='讀取中';
  $('fullCount').textContent=$('halfCount').textContent='…';
  try{
    coverage??=await dataFile('coverage.json');
    const need=new Set([slug]);
    for(const id of [...db.fav,...db.logs.map(x=>x.k)]){
      const areaSlug=db.menuArea?.[id]||(id?.startsWith('N')?'nangang':id?.startsWith('H')?'neihu':null);
      if(areaSlug&&places[areaSlug])need.add(areaSlug);
    }
    const lists=await Promise.all(Array.from(need,getMenu));
    if(seq!==revision)return;
    // Keep one full menu plus just the rows referenced by the local journal.
    const retained=new Set([...db.fav,...db.logs.map(x=>x.k)]);
    dishes=lists[0].concat(...lists.slice(1).map(list=>list.filter(row=>retained.has(row.k))));
    for(const id of cache.keys())if(!need.has(id))cache.delete(id);
    lookup=Object.fromEntries(dishes.map(x=>[x.k,x]));
    $('areaCount').textContent=lists[0].length.toLocaleString('zh-TW')+' 道';
    $('coverage').textContent=coverage.date+' 菜單快照，按距離最近的區域中心分組。全站 '+coverage.areas.length+' 區共 '+coverage.total.toLocaleString('zh-TW')+' 筆，含單點與可能多人份。'+coverage.labels+' 筆按品牌標示，其餘依菜名和份量估算，其中 '+coverage.rough.toLocaleString('zh-TW')+' 筆為粗估。';
    $('sample').hidden=false;
    if(coverage.review){
      const r=coverage.review;
      $('review').textContent='校對方式：把 '+r.n+' 個已有標示的品項暫時當成一般餐點推估。中心值平均相差 '+r.mae+' 大卡，平均絕對百分比誤差 '+r.mape+'%。區間平均寬 '+r.width+' 大卡，其中 '+r.within+' 筆涵蓋標示。這組資料以便當與漢堡為主，無法代表全站。';
    }
    loading=false;
    const focus=lists[0].find(x=>x.k===focusKey);
    if(focus){
      $('q').value=focus.n;
      if(focus.extraItem)$('includeExtra').checked=true;
    }
    render();
    if(seq===1&&!focus&&query.get('tab')==='log')tab('log');
    if(focus&&query.get('open')==='1'&&page==='find'){
      const draft=pendingEstimate(focus.k);
      const clean=new URL(location.href);
      for(const field of ['dish','draft','open'])clean.searchParams.delete(field);
      history.replaceState(history.state,'',clean);
      meal(focus.k,null,draft);
      if(!draft&&query.get('draft')==='1')msg('試算已失效，已還原原餐點，請確認份量。');
    }
    if(focusKey&&!focus)msg('本次菜單找不到這個品項，請搜尋店名確認');
  }catch{
    if(seq!==revision)return;
    loading=false;dishes=[];lookup={};coverage=null;
    $('areaCount').textContent='載入失敗';
    $('num').textContent='暫時無法讀取';
    $('cards').innerHTML='<div class="empty">餐點載入失敗。<button id="retry" class="primary">重新讀取</button></div>';
    $('retry').onclick=()=>loadMenu(focusKey);
  }
}
$('area').onchange=()=>{
  const pick=places[$('area').value];
  if(!pick)return;
  db.area=pick[0];save();$('q').value='';half=false;
  const next=new URL(location.href);
  next.searchParams.set('area',$('area').value);
  for(const field of ['open','dish','rice'])next.searchParams.delete(field);
  history.replaceState(null,'',next);
  loadMenu();
};
window.addEventListener('storage',e=>{
  if(e.key===key&&e.newValue&&!sheet.open){
    const area=db.area;
    db=JSON.parse(e.newValue);db.area=area;
    loadMenu();
  }
});
loadMenu(query.get('dish'));
