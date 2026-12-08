const {chromium}=require('playwright');
const {pathToFileURL}=require('url');
const path=require('path');
(async()=>{
  const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const p=await browser.newPage({viewport:{width:1440,height:960}});
  const errors=[]; p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve('index.html')).href);
  await p.waitForTimeout(1000);
  await p.evaluate(()=>PresetManager.loadCET4Words());
  const gid=await p.evaluate(()=>AppState.groups.find(g=>g.name==='CET4四级词').id);
  await p.locator('#expandWordListBtn').click();
  await p.locator('#wbSource').selectOption(String(gid));
  await p.waitForTimeout(400);

  // 测量 #wbRemove 的盒子在两个时间点是否变化
  const box1 = await p.locator('#wbRemove').boundingBox();
  await p.waitForTimeout(600);
  const box2 = await p.locator('#wbRemove').boundingBox();
  console.log('wbRemove box stable:', JSON.stringify(box1)===JSON.stringify(box2), box1, box2);

  const style = await p.locator('#wbRemove').evaluate(el=>{
    const c=getComputedStyle(el);
    return {transition:c.transitionDuration, animation:c.animationName, transform:c.transform, filter:c.filter,
            box:[el.getBoundingClientRect().width, el.getBoundingClientRect().height]};
  });
  console.log('computed:', JSON.stringify(style));

  // 直接尝试点击（短超时）
  try {
    await p.locator('#wbRemove').click({timeout:8000});
    console.log('CLICK OK');
  } catch(e){
    console.log('CLICK FAILED:', e.message.split('\n')[0]);
    const hit = await p.locator('#wbRemove').evaluate(el=>{
      const r=el.getBoundingClientRect();
      const cx=r.x+r.width/2, cy=r.y+r.height/2;
      const top=document.elementFromPoint(cx,cy);
      return {top: top? top.tagName+'.'+top.className : null, rect:[r.x,r.y,r.width,r.height]};
    });
    console.log('elementAtCenter:', JSON.stringify(hit));
  }
  console.log('ERRORS:', errors.length?errors:'none');
  await browser.close();
})();
