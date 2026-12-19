// Run against a locally built site or a preview. No third-party page or uploaded image.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const host=process.env.PRICEEATS_BASE||'http://127.0.0.1:8291';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
   const page=await browser.newPage({viewport:{width:390,height:844},locale:'zh-TW'});
   const vision=[];
   page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/vision/'))vision.push(r.method())});
   for(const width of [320,360,390,1280]){
     await page.setViewportSize({width,height:844});
     await page.goto(host+'/?ref=internal_test');
     await page.locator('.brand-hero').waitFor();
     assert((await page.locator('.brand-hero').innerText()).includes('食價登錄'));
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   assert.deepEqual(vision,[]);
   await page.setViewportSize({width:360,height:820});
   await page.goto(host+'/?ref=internal_test&view=results&area=nangang&budget=100&kcal=600');
   await page.getByRole('button',{name:/雞腿便當.*查看詳情/}).first().click();
   await page.getByText('拍照或輸入餐名估熱量',{exact:true}).click();
   await page.getByLabel('餐名或描述').fill('雞腿便當，飯減半，加蛋');
   await page.getByRole('button',{name:'確認餐名與份量，試算'}).click();
   const answer=await page.locator('.meal-assist strong').innerText();
   assert.match(answer,/約 [0-9]+–[0-9]+ 大卡/);
   assert.deepEqual(vision,[]);
   await page.getByRole('button',{name:'帶入用餐紀錄'}).click();
   await page.locator('#entry').waitFor();
   assert((await page.locator('#amount').innerText()).includes(answer.slice(2)));
   assert(!page.url().includes(encodeURIComponent('飯減半')));
   await page.locator('#entry .primary').click();
   await page.click('nav [data-tab="log"]');
   assert.match(await page.locator('#diary').innerText(),/雞腿便當・飯減半[\s\S]*加蛋/);
   await page.click('[data-edit]');
   assert((await page.locator('#amount').innerText()).includes(answer.slice(2)));
   await page.locator('#cost').fill('');
   assert((await page.locator('#amount').innerText()).includes('金額待填'));
   await page.locator('#entry .primary').click();
   assert(await page.locator('#entry').isVisible());
   await page.locator('#cost').fill('0');
   assert((await page.locator('#amount').innerText()).includes('$0'));
   console.log('Brand widths, conditional loading, confirmation, transfer, logging and edit passed');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
