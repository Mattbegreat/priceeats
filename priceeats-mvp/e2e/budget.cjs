const {chromium}=require("playwright");
const assert=require('node:assert/strict');
const url=process.env.BUDGET_BASE||'http://127.0.0.1:8291/budget/';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
 try {
 const page=await b.newPage({viewport:{width:390,height:844}});
 const errors=[];
 page.setDefaultTimeout(15000);
 page.on('pageerror',e=>errors.push(e.message));
 const data=await (await page.request.get(new URL('coverage.json',url).href)).json();
 assert.equal(data.areas.length,8);
 assert.equal(data.total,data.areas.reduce((a,b)=>a+b.total,0));
 for(const {slug:area,under:n,half:k} of data.areas){
 await page.goto(url+'?area='+area+'&ref=internal_test&budget=100&kcal=600');
 await page.waitForSelector('#cards article');
 assert.equal(await page.inputValue('#area'),area);
 assert.equal(await page.innerText('#fullCount'),n+' 道');
 assert.equal(await page.innerText('#halfCount'),k+' 道');
 }
 for(const {slug:area,under:n,half:k} of data.areas.slice(0,2)){
 await page.goto(url+'?ref=internal_test&area='+area+'&budget=100&kcal=600');
 await page.waitForSelector('#cards article');
 assert.equal(await page.innerText('#fullCount'),n+' 道');
 assert.equal(await page.innerText('#halfCount'),k+' 道');
 await page.click('#half');assert.equal(await page.locator('article').count(),Math.min(k,3));
 assert.equal(await page.locator('#maybe').isVisible(),false);
 const labels=await page.locator('.name').allTextContents();
 assert(!labels.some(n=>/炒飯|拌飯/.test(n)));
 for(const width of [320,390,768,1280]){
 await page.setViewportSize({width,height:840});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await page.setViewportSize({width:390,height:844});
 const label=await page.locator('.metric p').first().innerText();
 await page.locator('button.add').first().click();
 assert(await page.isChecked('#rice'));assert((await page.innerText('#amount')).includes(label.replace('半飯約 ','')));
 await page.uncheck('#rice');assert(await page.isVisible('#guide')||await page.isVisible('#exceed'));await page.check('#rice');
 await page.click('#entry .primary');
 await page.click('nav [data-tab="log"]');assert((await page.innerText('#diary')).includes('半飯'));
 await page.click('[data-edit]');assert(await page.isChecked('#rice'));await page.fill('#actual','497');await page.click('#entry .primary');
 await page.reload();await page.waitForSelector('#cards article');await page.click('#today');assert((await page.innerText('#diary')).includes('497 大卡'));
 await page.click('[data-del]');await page.click('#yes');assert.equal(await page.locator('[data-edit]').count(),0);
 await page.click('nav [data-tab=find]');await page.click('#half');await page.click('#options');await page.check('#official');
 assert(await page.isDisabled('#half'));await page.click('#pickHeat');await page.click('[data-h="0"]');await page.click('#pickCash');await page.click('[data-p="0"]');
 assert(await page.locator('.pill.checked').count()>0);
 console.log(area,n,'full +',k,'half, logging, edit, reload, remove, label and viewport checks passed');
 }
 await page.goto(url+'?area=nangang&budget=100&kcal=600&rice=half&ref=internal_test');
 await page.waitForSelector('.was');assert.equal(await page.locator('article').count(),Math.min(3,data.areas[0].half));
 await page.click('#pickHeat');await page.click('[data-h="0"]');assert.equal(await page.locator('.was').count(),0);
 await page.click('#accuracy a');await page.locator('summary').filter({hasText:'11 道餐盒'}).click();assert.equal(await page.locator('tbody tr:visible').count(),11);
 await page.click('header a');await page.waitForSelector('#cards article');
 await page.goto(url+'?area=nangang&budget=100&kcal=600&ref=internal_test&dish=N119');
 await page.click('[data-proposal=find]');
 assert.equal(await page.inputValue('#cost'),'99');
 await page.click('#extras summary');await page.fill('#drink','100');
 await page.click('[data-proposal=meal]');
 assert(await page.isChecked('#rice'));
 assert.equal(await page.inputValue('#drink'),'100');
 await page.click('#undoMeal');
 assert(!await page.isChecked('#rice'));
 assert.equal(await page.inputValue('#drink'),'100');
 assert.deepEqual(errors,[]);
 console.log('Deep links, validation and return passed. No JS errors.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
