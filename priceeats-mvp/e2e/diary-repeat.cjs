// Run with PRICEEATS_BASE pointing to a local build or branch preview.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.PRICEEATS_BASE||'http://127.0.0.1:8291';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:360,height:800},locale:'zh-TW'});
  const button=name=>page.getByRole('button',{name,exact:true}).click();
  const logs=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('pe-meal-budget-v1')).logs);
  await page.goto(base+'/?view=diary&ref=internal_test');
  await button('記一餐');
  await button('找不到？只填餐名也能記');
  await page.locator('input[name=name]').fill('測試午餐');
  await button('儲存這一餐');
  await button('會再吃');
  assert.equal((await logs())[0].wouldEatAgain,true);
  await page.reload();
  await page.locator('.eat-again [aria-pressed=true]').click();
  assert.equal((await logs())[0].wouldEatAgain,undefined);
  await button('不會再吃');
  await page.goto(base+'/budget/?tab=log&ref=internal_test');
  await page.waitForSelector('[data-repeat][data-value=false][aria-pressed=true]');
  await page.click('[data-again]');
  await button('加入用餐紀錄');
  const [latest,previous]=await logs();
  assert.equal(latest.wouldEatAgain,undefined);
  assert.equal(previous.wouldEatAgain,false);
  await page.locator('[data-repeat][data-value=true]').first().click();
  await page.getByText('歷史紀錄與匯出').click();
  const download=page.waitForEvent('download');
  await page.click('#export');
  const csv=require('node:fs').readFileSync(await(await download).path(),'utf8');
  assert(csv.includes('再吃意願')&&csv.includes('不會再吃')&&csv.includes('"會再吃"'));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
