const {chromium}=require('playwright');const {pathToFileURL}=require('url');const path=require('path');const assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(path.resolve('index.html')).href);await p.waitForTimeout(600);
 assert.equal(await p.locator('#wrongWordsList').count(),1);assert.equal(await p.locator('#resultWrongWordsList').count(),1);
 await p.evaluate(()=>switchTab('wrong-book'));
 const empty=await p.locator('#wrongWordsList').evaluate(el=>{
   const rect=el.getBoundingClientRect(),icon=el.querySelector('.empty-state-icon').getBoundingClientRect(),text=el.querySelector('.empty-state-subtext').getBoundingClientRect();
   return {overflow:getComputedStyle(el).overflowY,full:el.scrollHeight<=el.clientHeight+1,icon:icon.top>=rect.top&&icon.bottom<=rect.bottom,text:text.bottom<=rect.bottom};
 });assert.equal(empty.overflow,'visible');assert.equal(empty.full,true);assert.equal(empty.icon,true);assert.equal(empty.text,true);
 await p.locator('#expandWrongBookBtn').click();assert.equal(await p.locator('#wrongBookViewer').isVisible(),true);
 assert.equal(await p.locator('#wrongBookViewer .wb-table-scroll').evaluate(el=>el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight),true);
 await p.locator('#wrongViewerClose').click();
 await p.evaluate(()=>{AppState.wrongWordsBook=Array.from({length:125},(_,i)=>({word:`word${i}`,translation:`释义${i}`,lastWrongAnswer:`答案${i}`,wrongCount:i+1,lastWrongTime:new Date(2026,1,1+i).toISOString(),mastered:i%2===0}));WrongBookManager.renderWrongWordsList();});
 assert.ok(await p.locator('#wrongWordsList').evaluate(el=>el.clientHeight>150));
 await p.locator('#expandWrongBookBtn').click();assert.equal(await p.locator('#wrongViewerRows tr').count(),100);
 await p.locator('#wrongViewerNext').click();assert.equal(await p.locator('#wrongViewerRows tr').count(),25);
 await p.locator('#wrongViewerStatus').selectOption('review');assert.equal(await p.locator('#wrongViewerRows tr').count(),62);
 await p.locator('#wrongViewerSearch').fill('word1');await p.waitForTimeout(180);assert.ok(await p.locator('#wrongViewerRows tr').count()>0);
 await p.locator('#wrongViewerRows button[data-action="mastered"]').first().click();
 await p.locator('#wrongViewerSearch').fill('zzzzzzzz');await p.waitForTimeout(180);assert.equal(await p.locator('#wrongBookViewer').evaluate(el=>el.classList.contains('viewer-empty')),true);
 await p.keyboard.press('Escape');assert.equal(await p.locator('#wrongBookViewer').isVisible(),false);
 const before=await p.locator('#wrongWordsList').innerHTML();
 await p.evaluate(()=>{AppState.practiceStats.wrongWords=[{word:'result-only',translation:'结果专用',userAnswer:'错误答案',direction:'en2zh'}];PracticeManager.showResultModal({correct:0,incorrect:1,accuracy:0,total:1,duration:3,longestStreak:0});});
 assert.equal(await p.locator('#wrongWordsList').innerHTML(),before);assert.ok((await p.locator('#resultWrongWordsList').textContent()).includes('result-only'));
 await p.evaluate(()=>DOM.resultModal.classList.remove('active'));
 await p.evaluate(()=>{
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1600"><rect width="900" height="1600" fill="#8eb9ed"/><circle cx="200" cy="350" r="180" fill="#eab7d4"/></svg>';
  window.backgroundFixture='data:image/svg+xml,'+encodeURIComponent(svg);
  applyAppearance({...DEFAULT_APPEARANCE,image:backgroundFixture,opacity:75,cardOpacity:75,size:'contain',motion:'fixed'});
 });await p.waitForTimeout(200);
 await p.evaluate(()=>switchTab('practice'));
 const background=()=>p.locator('#appBackground').evaluate(el=>({size:el.style.backgroundSize,width:el.style.width,height:el.style.height,top:el.getBoundingClientRect().top,left:el.getBoundingClientRect().left}));
 const first=await background();
 await p.evaluate(()=>{window.scrollTo(0,document.body.scrollHeight);switchTab('dictionary');});await p.waitForTimeout(120);
 assert.deepEqual(await background(),first);
 await p.setViewportSize({width:390,height:740});await p.waitForTimeout(120);assert.deepEqual(await background(),first);
 await p.evaluate(()=>switchTab('practice'));assert.deepEqual(await background(),first);
 await p.screenshot({path:'tools/background-mobile-review.png'});
 // Scrolling backgrounds retain their image scale when tab heights change.
 await p.evaluate(()=>{applyAppearance({...DEFAULT_APPEARANCE,image:backgroundFixture,motion:'scroll',size:'contain'});window.scrollTo(0,0);switchTab('dictionary');});
 const size=await p.locator('#appBackground').evaluate(el=>el.style.backgroundSize);
 await p.evaluate(()=>switchTab('practice'));assert.equal(await p.locator('#appBackground').evaluate(el=>el.style.backgroundSize),size);
 assert.deepEqual(errors,[]);
 console.log('PASS: empty wrongbook fully visible without scrolling; enlarged wrongbook pagination/search/status/actions; result-list isolation; stable mobile background across tabs and viewport-height changes; scroll mode scale preserved');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
