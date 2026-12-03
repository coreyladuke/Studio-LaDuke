/* Run from the repository root with a local static server and Playwright.
   Set PLAYWRIGHT_ENGINE=webkit to check WebKit; CONTROLS_CAPTURES optionally saves frames. */
const {chromium,webkit}=require('playwright'), assert=require('node:assert/strict');
const fs=require('node:fs/promises'), path=require('node:path');
const captures=process.env.CONTROLS_CAPTURES;
const target=process.env.SITE || 'http://127.0.0.1:8765';
(async()=>{
 const engine=process.env.PLAYWRIGHT_ENGINE==='webkit'?webkit:chromium;
 if(captures) await fs.mkdir(captures,{recursive:true});
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']}:{})});
 try {
 for(const [name,width,height] of [['desktop',1440,900],['phone',390,844],['landscape',844,390],['small',320,667]]) {
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:name!=='desktop',isMobile:name!=='desktop',reducedMotion:'reduce'});
  const page=await ctx.newPage();page.setDefaultTimeout(7000); const errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400 && r.url().startsWith(target))errors.push(r.status()+' '+r.url())});
  const click=l=>name==='desktop'?l.click():l.tap();
  const go=p=>page.goto(target+p,{waitUntil:'load'});
  const shot=async(k)=>{ await page.evaluate(()=>document.fonts.ready);if(captures)await page.screenshot({path:path.join(captures,name+'-'+k+'.png')}); };
  async function noOverlap(selectors) {
    const rects=await Promise.all(selectors.map(s=>page.locator(s).boundingBox()));
    for(let i=0;i<rects.length;i++) {
      const a=rects[i]; assert.ok(a && a.x>=-1 && a.x+a.width<=width+1,selectors[i]+' clips left/right on '+name);
      for(let j=i+1;j<rects.length;j++) {
        const b=rects[j]; if(!b) continue;
        assert.ok(a.x+a.width<=b.x || b.x+b.width<=a.x || a.y+a.height<=b.y || b.y+b.height<=a.y,selectors[i]+' overlaps '+selectors[j]+' on '+name);
      }
    }
  }
  await go('/');await page.locator('.work-note summary').waitFor();
  await noOverlap(['#menuButton','.work-note summary','#turnRoom']);
  assert.ok(await page.evaluate(()=>document.fonts.load('600 16px "Studio Fraunces"').then(f=>f.length===1)));
  await shot('front');
  const art=page.locator('.mounted-art:visible').first();
  assert.match(await art.evaluate(e=>e.style.transform),/^matrix\(/,'Use an affine mount so the framed image does not warp in WebKit');
  await click(page.getByRole('button',{name:'Turn around'}));await page.locator('#doorWall').waitFor();assert.equal(await page.locator('.work-note summary').isVisible(),false);await click(page.locator('#turnRoom'));
  await click(page.getByRole('link',{name:'Enter the house through the Front Hall'}));await page.waitForURL('**/house.html?room=foyer');await shot('foyer');
  await click(page.getByRole('button',{name:'Open house floor plan'}));await page.locator('#map').waitFor();await shot('map');await click(page.locator('#closeMap'));
  const print=page.getByRole('link',{name:'View Oh Buoy in the Gallery'});
  if(name==='desktop'){
    await page.keyboard.press('Tab');
    for(let i=0; i<30 && !(await print.evaluate(el=>el===document.activeElement));i++) await page.keyboard.press('Tab');
    assert.equal(await print.evaluate(el=>el===document.activeElement),true,'Keyboard can reach the print');
    await shot('foyer-print');await page.keyboard.press('Enter');
  }else{
    for(let i=0;i<5;i++){
      const box=await print.boundingBox(), center=box.x+box.width/2;
      if(center>26&&center<width-26)break;
      await click(page.locator('#left'));
    }
    await shot('foyer-print');await click(print);
  }
  await page.waitForURL('**/gallery.html?from=foyer&art=*');
  await page.locator('#artwork[alt^="Oh Buoy"]').waitFor();
  assert.ok(await page.locator('#artwork').evaluate(el=>el.complete&&el.naturalWidth>0));
  await click(page.getByRole('link',{name:'← Front Hall'}));
  await page.waitForURL('**/house.html?room=foyer&view=print');
  const returned=await print.boundingBox();assert.ok(returned.x+returned.width/2>0&&returned.x+returned.width/2<width);
  await go('/gallery.html');const before=await page.locator('#counter').innerText();await shot('gallery');
  await noOverlap(['#returnButton','.commissions','#previous','#next']);
  await click(page.getByRole('button',{name:'Next artwork',exact:true}));assert.notEqual(await page.locator('#counter').innerText(),before);
  await click(page.getByRole('button',{name:'Step closer to the artwork'}));assert.equal(await page.locator('.gallery-room.close-up').count(),1);
  await go('/workshop.html');await click(page.locator('#stereoHotspot'));await page.locator('.stereo-controls.show').waitFor();
  assert.ok((await page.locator('.stereo-controls').boundingBox()).height<90,'Stereo controls cover the room');
  await shot('stereo');
  await click(page.locator('#stereoMinimize'));await page.locator('.stereo-controls.minimized').waitFor();
  assert.deepEqual(errors,[]);console.log('PASS controls '+name);await ctx.close();
 }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
