const fs=require('node:fs');
const assert=require('node:assert/strict');
const samples=require('../public/budget/dishes.json');
const src=fs.readFileSync(__dirname+'/../src/lib/energy.ts','utf8');
const body=require('node:module').stripTypeScriptTypes(src).replace(/import samples .*?;/,'').replaceAll('export ','');
const energy=Function('samples',body+';return energy')(samples);
for(const x of samples){
 const v=energy(x.s,x.n,x.kind,false,false);
 assert.equal(v.high,x.high,x.n);assert.equal(v.low,x.low,x.n);
}
for(const [n,rule] of [
 ['招牌水餃(10顆)',v=>v.mid===550],['豬肉炒飯',v=>!v.rice],['大碗牛肉麵',v=>!v.rice],
 ['雙人套餐',v=>v.rough&&v.high>=2000],['鐵板牛排飯',v=>v.rice],['香菇素肉拌飯',v=>!v.rice],
 ['鮪魚蛋餅',v=>v.kind==='早餐輕食'],['大杯珍珠奶茶',v=>v.kind==='飲料甜點'],
 ['炸雞排便當',v=>v.rice],['無飯餐盒',v=>!v.rice],['10顆水餃',v=>v.mid>energy('','5顆水餃','小吃',true,false).mid]
])assert(rule(energy('',n,'其他',false,n==='雙人套餐')),n);
assert(energy('摩斯漢堡 信義','摩斯豬排堡','早餐',false,false).brand);
assert(!energy('其他','摩斯豬排堡','早餐',false,false).brand);
console.log('Pilot and serving checks passed');
module.exports=energy;
assert.notEqual(energy('','咖哩可樂餅','小吃',true,false).g,'飲料');
assert.equal(energy('','牛肉堡+可樂（中）','早餐',false,false).g,'漢堡');
assert.equal(energy('摩斯漢堡 民生店','火腿歐姆蛋堡+方塊薯餅(3個)+冰紅茶(L)','早餐',false,false).mid,691);
assert.equal(energy('','加蛋','早餐',true,false).mid,80); // 75 rounded to tens
assert(!energy('','牛肉燴飯','飯類',false,false).rice);
