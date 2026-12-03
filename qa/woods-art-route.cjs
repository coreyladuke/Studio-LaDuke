const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const site=process.env.SITE||'http://127.0.0.1:8765';
const engine=process.env.PLAYWRIGHT_ENGINE==='webkit'?webkit:chromium;
(async()=>{
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']}:{})});
 try {
  for(const [width,height] of [[1440,810],[390,844],[844,390],[320,667]]) {
   const phone=width!==1440, ctx=await browser.newContext({viewport:{width,height},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
   const page=await ctx.newPage(), errors=[]; page.setDefaultTimeout(7500);
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.url().startsWith(site)&&r.status()>=400)errors.push(r.status()+' '+r.url());});
   await page.goto(site+'/forest-path.html',{waitUntil:'load'});
   const face=page.getByRole('link',{name:'Look closer at the face in the moss'});
   const box=await face.boundingBox(), fort=await page.locator('.fort-trail').boundingBox();
   assert.ok(box.x+box.width<=fort.x+.1,'Moss face cannot cover the fort trail');
   for (const selector of ['.greenhouse','.fort-trail','#firepit','#token']) assert.equal(await page.locator(selector).count(),1);
   if(process.env.WOODS_CAPTURE&&width===1440)await page.screenshot({path:process.env.WOODS_CAPTURE});
   if(!phone){
     for(const [sel,href] of [['.greenhouse','bob.html?from=woods'],['.fort-trail','mavericks-fort.html']]){
       const link=page.locator(sel);assert.equal(await link.getAttribute('href'),href);
       assert.ok(await link.evaluate(el=>{const b=el.getBoundingClientRect();const hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/3);return hit===el||el.contains(hit);}));
     }
     await page.locator('#firepit').click();
     assert.match(await page.locator('#fireStatus').textContent(),/Cedar catches/);
     await page.locator('#token').click();
     assert.equal(await page.evaluate(()=>localStorage.getItem('studioLadukeAdventureToken')),'found');
   }

   if(phone) {
     assert.ok(box.x+box.width/2>0&&box.x+box.width/2<width,"The art is tappable from the initial phone view");
     await face.tap();
   } else {
     for(let i=0;i<20&&!(await face.evaluate(el=>el===document.activeElement));i++)await page.keyboard.press('Tab');
     assert.ok(await face.evaluate(el=>el===document.activeElement));
     await page.keyboard.press('Enter');
   }
   await page.waitForURL('**/gallery.html?from=woods&art=face-in-moss.webp');
   await page.waitForFunction(()=>{const i=document.querySelector('#artwork');return i.alt.startsWith('A face made')&&i.complete&&i.naturalWidth>0;});
   const back=page.getByRole('link',{name:'← The Woods'}); if(phone)await back.tap();else await back.click();
   await page.waitForURL('**/forest-path.html?from=moss');
   const ret=await face.boundingBox();
   assert.ok(ret.x>=-1&&ret.x+ret.width<=width+1,'Returning leaves the moss face visible');
   assert.deepEqual(errors,[]);console.log('PASS Woods art, gallery return and separate Fort entrance '+width+'×'+height);
   await ctx.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
