// Run before enabling the override. Use the unchanged base ref for a repeatable diff.
import {readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {review} from '../src/lib/search/menu-review.ts';
import {stripTypeScriptTypes} from 'node:module';
const src=execFileSync('git',['show',(process.argv[2]||'68495bf')+':priceeats-mvp/src/lib/search/side-dish.ts'],{encoding:'utf8'});
const baseline=Function(stripTypeScriptTypes(src).replaceAll('export ','')+';return isSideDish')();
const changes=new Set();
for(const dir of readdirSync('data').filter(s=>/^menus(?:$|-(maps2|maps3|pos|chain)$)/.test(s))){
 for(const file of readdirSync('data/'+dir).filter(s=>s.endsWith('.json'))){
  const d=JSON.parse(readFileSync('data/'+dir+'/'+file,'utf8'));
  if(!d.restaurant?.name || !Array.isArray(d.items))continue;
  for(const food of d.items){
   if(!food.name)continue;
   const r=review(d.restaurant.name,food.name);
   if(!r)continue;
   const old=baseline({food,categoryName:food.category});
   if(old!==r[0])changes.add([d.restaurant.name,food.name,old?'單點':'主餐',r[0]?'單點':'主餐',r[1],dir+'/'+file].join('\t'));
  }
 }
}
console.log('店點\t品項\t原分類\t新分類\t原因\t來源');
console.log([...changes].sort().join('\n'));
