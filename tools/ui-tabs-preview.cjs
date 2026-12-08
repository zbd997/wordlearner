const {chromium}=require('playwright');
const {pathToFileURL}=require('url');
const path=require('path');
(async()=>{
  const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const errors=[];
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  await page.goto(pathToFileURL(path.resolve('index.html')).href);
  await page.waitForTimeout(1400);

  // 造数据
  await page.evaluate(()=>{
    AppState.wordList=[
      {id:1,word:'deliver',translation:'递送，交付',phonetic:'/dɪˈlɪvə/',selected:true},
      {id:2,word:'undertake',translation:'承担，从事',phonetic:'/ˌʌndəˈteɪk/',selected:true},
      {id:3,word:'thrive',translation:'茁壮成长',phonetic:'/θraɪv/',selected:false},
      {id:4,word:'available',translation:'可获得的',phonetic:'/əˈveɪləbl/',selected:true},
      {id:5,word:'polish',translation:'润色，擦亮',phonetic:'/ˈpɒlɪʃ/',selected:false}
    ];
    AppState.groups=[{id:1,name:'高考3500词',wordIndexes:[0,1,2],createdAt:new Date().toISOString()},
                     {id:2,name:'四级核心词',wordIndexes:[3,4],createdAt:new Date().toISOString()}];
    AppState.currentGroupId=1;
    try{ document.dispatchEvent(new CustomEvent('app:refresh')); }catch(e){}
  });
  await page.waitForTimeout(500);

  async function shot(f){
    for(let i=0;i<5;i++){
      try{ await page.waitForTimeout(320); await page.screenshot({path:f,fullPage:false}); return; }
      catch(e){ if(i===4) console.log('shot fail',f,e.message.split('\n')[0]); }
    }
  }

  // 右栏各标签
  for (const t of ['stats','dictionary','history']) {
    await page.locator(`.right-column .tab-link[data-tab="${t}"]`).click().catch(()=>{});
    await shot(`tools/ui-tab-${t}.png`);
  }

  // 左栏各标签
  for (const t of ['file','wrong-book','voice','notification']) {
    await page.locator(`.left-column .tab-link[data-tab="${t}"]`).click().catch(()=>{});
    await shot(`tools/ui-tab-${t}.png`);
  }

  // 打开练习弹窗
  await page.locator('.right-column .tab-link[data-tab="practice"]').click().catch(()=>{});
  await page.waitForTimeout(300);
  const startBtn = page.locator('#startPracticeBtn');
  if (await startBtn.count()) { await startBtn.click().catch(()=>{}); await page.waitForTimeout(800); await shot('tools/ui-practice-modal.png'); }

  console.log('ERRORS:', errors.length?errors:'none');
  await browser.close();
})();
