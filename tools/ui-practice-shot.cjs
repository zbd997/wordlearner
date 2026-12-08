const {chromium}=require('playwright');
const {pathToFileURL}=require('url');
const path=require('path');
(async()=>{
  const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve('index.html')).href);
  await page.waitForTimeout(1500);
  await page.evaluate(()=>{
    AppState.wordList=[
      {id:1,word:'deliver',translation:'递送，交付',phonetic:'/dɪˈlɪvə/',selected:true},
      {id:2,word:'undertake',translation:'承担，从事',phonetic:'/ˌʌndəˈteɪk/',selected:true},
      {id:3,word:'thrive',translation:'茁壮成长',phonetic:'/θraɪv/',selected:true}
    ];
    AppState.groups=[{id:1,name:'高考3500词',wordIndexes:[0,1,2],createdAt:new Date().toISOString()}];
    AppState.currentGroupId=1;
  });
  await page.locator('.right-column .tab-link[data-tab="practice"]').click().catch(()=>{});
  await page.waitForTimeout(400);
  await page.locator('#startPracticeBtn').click().catch(e=>console.log('start fail',e.message));
  await page.waitForTimeout(1200);
  // 触发一次错误回答，展示反馈态
  await page.locator('#answerInput').fill('错误答案').catch(()=>{});
  await page.locator('#checkAnswerBtn').click().catch(()=>{});
  await page.waitForTimeout(900);
  await page.screenshot({path:'tools/ui-practice-modal.png'});
  console.log('ERRORS:', errors.length?errors:'none');
  await browser.close();
})();
