const {chromium}=require('playwright');
const {pathToFileURL}=require('url');
const path=require('path');
(async()=>{
  const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  page.on('console',m=>{ if(m.type()==='error') errors.push('console: '+m.text()); });

  async function shot(file){
    for(let i=0;i<4;i++){
      try{ await page.waitForTimeout(280); await page.screenshot({path:file,fullPage:false}); return; }
      catch(e){ if(i===3){ console.log('SHOT FAILED', file, e.message); return; } }
    }
  }

  await page.goto(pathToFileURL(path.resolve('index.html')).href);
  await page.waitForTimeout(1500);
  await page.screenshot({path:'tools/ui-desktop.png'}).catch(()=>{});

  await page.locator('.left-column .tab-link[data-tab="groups"]').click().catch(()=>{});
  await shot('tools/ui-desktop-groups.png');

  await page.locator('.right-column .tab-link[data-tab="practice"]').click().catch(()=>{});
  await shot('tools/ui-desktop-practice.png');

  await page.locator('#themeToggle').click().catch(()=>{});
  await page.waitForTimeout(700);
  await shot('tools/ui-desktop-dark.png');
  await page.locator('#themeToggle').click().catch(()=>{});
  await page.waitForTimeout(700);

  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(600);
  await shot('tools/ui-mobile.png');

  await page.locator('.mobile-dock button[data-destination="groups"]').click().catch(()=>{});
  await shot('tools/ui-mobile-groups.png');

  await page.locator('#themeToggle').click().catch(()=>{});
  await page.waitForTimeout(700);
  await shot('tools/ui-mobile-dark.png');

  console.log('ERRORS:', errors.length?errors:'none');
  await browser.close();
})();
