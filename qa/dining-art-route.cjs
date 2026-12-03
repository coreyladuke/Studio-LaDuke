/* Set SITE to a local static-server URL. Optional DINING_CAPTURE writes the desktop proof. */
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const site=process.env.SITE||'http://127.0.0.1:8765';
const engine=process.env.PLAYWRIGHT_ENGINE==='webkit'?webkit:chromium;
(async()=>{
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']}:{})});
 try {
  for(const [width,height] of [[1440,900],[390,844],[844,390],[320,667]]){
   const mobile=width!==1440, page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
   page.setDefaultTimeout(7500);
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.url().startsWith(site)&&r.status()>=400)errors.push(r.status()+' '+r.url());});
   const press=l=>mobile?l.tap():l.click();
   await page.goto(site+'/house.html?room=living',{waitUntil:'load'});
   await press(page.getByRole('button',{name:'Open house floor plan'}));
   await press(page.locator('#roomPassages').getByRole('button',{name:'Dining room'}));
   await page.waitForURL('**/house.html?room=dining');
   const sign=page.getByRole('link',{name:'View Pickled Herring in the Gallery'});
   if(!mobile){
    for(let i=0;i<30&&!(await sign.evaluate(el=>el===document.activeElement));i++)await page.keyboard.press('Tab');
    assert.ok(await sign.evaluate(el=>el===document.activeElement),'Sign reachable by keyboard');
    if(process.env.DINING_CAPTURE)await page.screenshot({path:process.env.DINING_CAPTURE});
    await page.keyboard.press('Enter');
   }else{
    for(let i=0;i<8;i++){
     const box=await sign.boundingBox(),center=box.x+box.width/2;
     if(center>24&&center<width-24)break;
     await press(page.locator('#left'));
    }
    await press(sign);
   }
   await page.waitForURL('**/gallery.html?from=dining&art=pickled-herring.webp');
   await page.waitForFunction(()=>{const a=document.querySelector('#artwork');return a.alt.startsWith('Pickled Herring')&&a.complete&&a.naturalWidth>0;});
   await press(page.getByRole('link',{name:'← Dining Nook'}));
   await page.waitForURL('**/house.html?room=dining&view=print');
   const back=await sign.boundingBox();assert.ok(back.x+back.width/2>0&&back.x+back.width/2<width);
   assert.deepEqual(errors,[]);
   console.log('PASS Dining Nook from Living Room, sign, Gallery, return '+width+'×'+height);
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
