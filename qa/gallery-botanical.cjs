const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const target=process.env.SITE||'http://127.0.0.1:8765';
const engine=process.env.PLAYWRIGHT_ENGINE==='webkit'?webkit:chromium;
(async()=>{
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']}:{})});
 try {
 for(const [width,height] of [[1440,900],[390,844],[844,390]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width!==1440,isMobile:width!==1440,reducedMotion:'reduce'});
  page.setDefaultTimeout(7500);
  await page.goto(target+'/gallery.html?art=pickled-herring.webp',{waitUntil:'load'});
  const next=page.getByRole('button',{name:'Next artwork',exact:true});
  if(width===1440)await next.click();else await next.tap();
  await page.waitForURL('**/gallery.html?art=let-go.webp');
  await page.waitForFunction(()=>{const i=document.querySelector('#artwork');return i.alt.startsWith('Let Go')&&i.complete&&i.naturalWidth>0;});
  assert.equal(await page.locator('#mainFrame').getAttribute('data-presentation'),'botanical');
  assert.match(await page.locator('#caption').textContent(),/Let Go.*19 of 20/);
  const step=page.getByRole('button',{name:'Step closer to the artwork'});
  if(width===1440)await step.click();else await step.tap();
  assert.equal(await page.locator('.gallery-room.close-up').count(),1);
  if(width===390&&process.env.ART_CAPTURE)await page.screenshot({path:process.env.ART_CAPTURE});
  console.log('PASS Gallery Let Go with close-up '+width+'×'+height);
  await page.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
