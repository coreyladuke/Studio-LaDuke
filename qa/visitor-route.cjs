/* From the repository root: python3 -m http.server 8765; node qa/visitor-route.cjs.
   Requires Playwright and Chromium, as with qa/house-audit.cjs. */
const { chromium } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const target = process.env.SITE || 'http://127.0.0.1:8765';
const evidence = process.env.VISITOR_ROUTE_CAPTURES;
(async()=> {
 assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(target).hostname), 'Run form checks on a local preview only.');
 if (evidence) await fs.mkdir(evidence, { recursive: true });
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE || undefined,headless:true,args:['--no-sandbox']});
 try {
 for (const [name,width,height,phone] of [['desktop',1440,900,false],['phone',390,844,true],['landscape',844,390,true]]) {
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:phone,isMobile:phone,acceptDownloads:true,reducedMotion:'reduce'});
  const page=await ctx.newPage();page.setDefaultTimeout(8500);
  const errors=[], missing=[], posts=[]; page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().startsWith(target)&&r.status()>=400)missing.push(r.status()+' '+r.url());});page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
  const screenshot=(stage)=>evidence && page.screenshot({path:path.join(evidence,name+'-'+stage+'.png')});
  const use=loc=>phone?loc.tap():loc.click();
  const go=path=>page.goto(target+path,{waitUntil:'load'});
  await go('/');await screenshot('front');
  await use(page.getByRole('link',{name:'Enter the house through the Front Hall'}));
  await page.waitForURL('**/house.html?room=foyer');
  await page.getByRole('button',{name:'Go to Workshop'}).waitFor();await screenshot('foyer');
  await use(page.getByRole('button',{name:'Go to Workshop'}));await page.waitForURL('**/workshop.html');
  await use(page.locator('#stereoHotspot'));await page.getByText('Guest tracks, not').waitFor();await screenshot('workshop');
  await use(page.locator('#stereoPlayPause'));
  await go('/');await use(page.getByText('Studio work',{exact:true}));await screenshot('quick-links');
  const note=page.getByRole('navigation',{name:'Find Studio LaDuke work'});
  await use(note.getByRole('link',{name:'Workshop services'}));await page.waitForURL('**/projects.html#workshop');
  assert.match(await page.locator('#workshop').innerText(),/one-time build purchase/);
  await go('/');await use(page.getByText('Studio work',{exact:true}));
  await use(note.getByRole('link',{name:'Prepare a commission brief'}));await page.waitForURL('**/commissions/');
  await page.locator('#mission').waitFor();assert.equal(await page.locator('#send').isVisible(),false);
  await page.locator('[name=service]').first().check();await page.locator('#project').fill('A sample Ketchikan bakery sign for our studio walkthrough.');
  await page.locator('#usage').selectOption('commercial');await page.locator('#material').selectOption('digital');
  await page.locator('[name=budgetExample]').first().check();await page.locator('#portfolioPermission').selectOption('later');await page.locator('#email').fill('example@example.com');
  await use(page.getByRole('button',{name:'Review brief'}));await page.getByRole('heading',{name:'Review your brief'}).waitFor();
  const [download]=await Promise.all([page.waitForEvent('download'),use(page.getByRole('button',{name:'Download brief'}))]);
  assert.equal(download.suggestedFilename(),'studio-laduke-project-brief.txt');
  assert.match(await fs.readFile(await download.path(),'utf8'),/sample Ketchikan bakery sign/);
  assert.match(await page.locator('#review-status').innerText(),/Nothing was sent/);
  assert.equal(await page.locator('#receipt').isVisible(),false);assert.deepEqual(posts,[]);
  await screenshot('download');await use(page.getByRole('link',{name:'Back to the Front Room',exact:true}));await page.waitForURL('**/index.html');
  await go('/');await use(page.getByRole('link',{name:'Enter the house through the Front Hall'}));await page.waitForURL('**/house.html?room=foyer');
  if (await page.locator('#left').isEnabled()) await use(page.locator('#left'));await use(page.getByRole('button',{name:'Go to Living room'}));await page.waitForURL('**/house.html?room=living');
  await use(page.getByRole('button',{name:'Open the Music Room from the stereo'}));await page.waitForURL('**/music.html?from=living');
  await use(page.getByRole('button',{name:'Raise one semitone'}));assert.match(await page.locator('#transposed').inputValue(),/^(Db|C#)/);
  await screenshot('chord-bench');await use(page.getByRole('link',{name:'Living Room',exact:true}));await page.waitForURL('**/house.html?room=living');
  assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);console.log('PASS '+name+': entrance, Workshop audio label, services, brief download without POST, stereo, chord transpose and return');
  await ctx.close();
 }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
