// Run with Playwright installed externally, alongside verify-responsive.cjs.
const { chromium, webkit } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = process.env.PORTFOLIO_URL || 'http://localhost:4173';
const output = process.env.PORTFOLIO_QA_OUTPUT || path.resolve('artifacts/responsive/touch');
const phones = [[320,568,2],[375,667,2],[375,812,3],[414,896,2],[390,844,3],[393,852,3],
  [402,874,3],[428,926,3],[430,932,3],[440,956,3],[360,800,3],[412,915,3],[405,880,3],[480,960,2]];
const tablets = [[744,1133],[768,1024],[810,1080],[820,1180],[834,1194],[834,1210],[1024,1366],[1032,1376]];
const sizes = [...phones, ...tablets].flatMap(([w,h,d=2]) => [[w,h,d,false],[h,w,d,w>=744]]);
const results = [];
fs.mkdirSync(output,{recursive:true});

async function check(browser,engine,[width,height,deviceScaleFactor,desktop]) {
  const label = `${engine}-${width}x${height}`;
  const page = await browser.newPage({ viewport:{width,height}, deviceScaleFactor, isMobile:true, hasTouch:true });
  const errors = [];
  const result = {label, deviceScaleFactor, desktop, errors};
  results.push(result);
  page.setDefaultTimeout(9000);
  page.on('pageerror', error => { if (!errors.includes(error.message)) errors.push(error.message); });
  page.on('request', r => { if (!desktop && /gsap|Observer.min.js/.test(r.url())) errors.push(r.url()); });
  // WebKit's still image flattens the 3D camera. Capture the composited frame instead.
  let frame;
  if (desktop && engine === 'webkit') {
    await page.screencast.start({size:{width,height},fps:8,quality:90,onFrame: f=>{ frame=f.data; }});
  }
  const capture = async name => {
    await page.waitForTimeout(130);
    const file = path.join(output,label+'-'+name+'.jpg');
    if (frame) fs.writeFileSync(file,frame);
    else await page.screenshot({path:file,quality:90,scale:'css'});
  };
  try {
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.evaluate(() => document.fonts.ready);
    if (desktop) await page.waitForTimeout(1600);
    assert.equal(await page.evaluate(()=>Stage.enabled),desktop);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    await capture('0-home');
    for (const [i,id] of ['experience','projects','contact'].entries()) {
      if (desktop) {
        await page.evaluate(n=>Stage.go(n,{instant:true}),i+1);
        await page.waitForFunction(n=>Stage.state.station === ['work','web','end'][n],i);
        // The desktop deal gathers once after a second, then scatters.
        await page.waitForTimeout(i === 0 ? 3800 : 1800);
      } else {
        await page.locator('.site-header a[href="#'+id+'"]').tap();
        await page.waitForFunction(id=>Math.abs(document.getElementById(id).getBoundingClientRect().top)<2,id);
        const visible = page.locator('#'+id+' [data-depth="0"], #'+id+' .scrap-cover');
        await visible.waitFor({state:'visible'});
        await page.evaluate(async()=>Promise.all([...document.images].filter(i=>i.complete && i.currentSrc).map(i=>i.decode().catch(()=>{}))));
        const box = await visible.boundingBox();
        assert(box.x>=-2 && box.x+box.width<=width+2 && box.y>=54,JSON.stringify(box));
        if (height>=650) assert(box.y+box.height<=height+2,JSON.stringify(box));
      }
      await capture((i+1)+'-'+id);
    }
    if (!desktop) {
      assert.equal(await page.locator('.site-header a[href="#contact"]').textContent(), 'Contact');
      assert.equal(await page.locator('.contact-icons a svg').count(), 4);
      assert.equal(await page.locator('.scrap-window').evaluate(el=>getComputedStyle(el).overflowY), 'visible');
      await page.locator('.scrap-cover').tap();
      await page.waitForFunction(()=>document.querySelector('.scrap-binding').dataset.page==='1');
      await capture('4-open');
    }
  } catch(e) { errors.push(e.message.slice(0,300)); }
  finally {
    await page.close();
    console.log(label,errors.length ? errors : 'PASS');
  }
}

(async()=>{
  for (const engine of [chromium,webkit]) {
    const browser = await engine.launch();
    const queue = sizes.filter(([w,h])=>!process.env.ONLY || new RegExp(process.env.ONLY).test(w+'x'+h));
    try {
      await Promise.all(Array.from({length:3},async()=>{
        while(queue.length) await check(browser,engine.name(),queue.shift());
      }));
    } finally { await browser.close(); }
  }
  const report = path.join(output,'matrix.json');
  const keep = process.env.ONLY && fs.existsSync(report)
    ? JSON.parse(fs.readFileSync(report)).filter(r => !results.some(test => test.label === r.label)) : [];
  fs.writeFileSync(report,JSON.stringify([...keep,...results],null,2));
  if(results.some(result=>result.errors.length)) process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1;});
