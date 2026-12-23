// Playwright Chromium uses touch input. WebKit uses taps and mouse drags.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const base = process.env.PORTFOLIO_URL || 'http://localhost:4173';
const output = process.env.PORTFOLIO_QA_OUTPUT || path.resolve('artifacts/responsive/gestures');
fs.mkdirSync(output,{recursive:true});

async function exercise(browser, width, height, reducedMotion='no-preference') {
  const engine = browser.browserType().name();
  const label = engine+'-'+width+'-'+reducedMotion;
  const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion});
  const cdp = engine === 'chromium' && await page.context().newCDPSession(page);
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  async function capture(name) {
    await page.screenshot({path:path.join(output,label+'-'+name+'.jpg'),quality:92});
  }
  async function drag(selector, dx, dy, snapshot, cancel=false) {
    const box = await page.locator(selector).boundingBox();
    const x = box.x + box.width/2, y = box.y + box.height/2;
    const input = (type,x,y)=>cdp.send('Input.dispatchTouchEvent',{
      type, touchPoints: x == null ? [] : [{x,y}]
    });
    if (cdp) await input('touchStart',x,y);
    else { await page.mouse.move(x,y); await page.mouse.down(); }
    for(let i=1;i<=8;i++) {
      const a=x+dx*i/8, b=y+dy*i/8;
      if (cdp) await input('touchMove',a,b);
      else await page.mouse.move(a,b);
    }
    if(snapshot) await capture(snapshot);
    if (cdp) await input(cancel?'touchCancel':'touchEnd');
    else await page.mouse.up();
  }
  const nav = id=>page.locator('.site-header a[href="#'+id+'"]').tap();
  const active = id=>page.locator('#'+id+' [data-depth="0"]').getAttribute('id');
  try {
    await page.goto(base);
    await page.waitForSelector('.scrap-binding');
    await page.locator('#toBack').tap({force:true});
    await page.waitForTimeout(640);
    await page.locator('.back .crow').first().waitFor({state:'visible'});
    await capture('back');
    await page.locator('#toFront').tap({force:true});
    await page.waitForTimeout(560);
    await drag('#card',0,28);
    await page.waitForTimeout(480);
    assert.equal(await page.evaluate(()=>scrollY),0);
    if (cdp) {
      await drag('#card',0,110,null,true);
      assert.equal(await page.evaluate(()=>scrollY),0);
    }
    await drag('#card',0,110,'pull');
    await page.waitForFunction(()=>Math.abs(document.querySelector('#experience').getBoundingClientRect().top)<2);
    for (const [id,count] of [['experience',7],['projects',6]]) {
      if (id==='projects') await nav(id);
      const stack = '#'+id+' .deck';
      const first = await active(id);
      const dist = Math.min(200,width*.4);
      await drag(stack,dist,0);
      assert.equal(await active(id),first);
      await drag(stack,-18,0);
      assert.equal(await active(id),first);
      if(cdp) {
        await drag(stack,-dist,0,null,true);
        assert.equal(await active(id),first);
      }
      for(let i=0;i<count;i++) {
        const current = await active(id);
        assert.equal(current,await page.locator(stack+' article').nth(i).getAttribute('id'));
        await page.waitForTimeout(320);
        await capture(id+i);
        await drag(stack,-dist,3,i===0?id+'-drag':null);
      }
      await drag(stack,dist,0);
      assert.equal(await active(id),await page.locator(stack+' article').nth(count-2).getAttribute('id'));
      await page.keyboard.press('Tab');
    }
    await nav('experience');
    assert.equal(await active('experience'),'experience-noshi-boshi');
    await nav('contact');
    const book = page.locator('.scrap-binding');
    const waitPage = n=>page.waitForFunction(n=>document.querySelector('.scrap-binding')?.dataset.page===String(n),n);
    await book.tap();
    await waitPage(1);
    await drag('.scrap-binding',-132,0,'flip');
    await waitPage(2);
    await drag('.scrap-binding',132,0);
    await waitPage(1);
    if (width === 834) {
      await page.setViewportSize({width:height, height:width});
      await page.waitForFunction(()=>window.Stage?.enabled && Stage.state.station==='end');
      await waitPage(1);
      await page.setViewportSize({width,height});
      await page.waitForFunction(()=>window.PortfolioLayout?.touch);
      await waitPage(1);
      await book.focus();
    }
    if (reducedMotion === 'reduce') {
      const last = await page.locator('.scrap-shelf [role=status]').evaluate(el=>Number(el.textContent.match(/of (\d+)/)[1]));
      for (let i=1;i<=last;i++) await page.keyboard.press('ArrowRight');
      await waitPage(last);
      await capture('last');
      await page.keyboard.press('ArrowLeft');
      await waitPage(last-1);
    }
    await page.keyboard.press('Escape');
    await waitPage(0);
    assert.equal(await page.locator('.site-header a[href="#contact"]').textContent(), 'Contact');
    assert(await page.locator('.book-visitor').isVisible());
    for (const [label,key] of [['Email','mailto'],['Threads','threads'],['LinkedIn','linkedin'],['GitHub','github']]) {
      const link = page.locator('.contact-icons a[aria-label="'+label+'"]');
      assert.equal(await link.getAttribute('href'),await page.evaluate(k=>PORTFOLIO[k],key));
      assert.equal(await link.textContent(),'');
    }
    await nav('hero');
    await page.waitForFunction(()=>scrollY<2);
    await nav('experience');
    await page.locator('#experience .deck-controls button').first().tap();
    assert.equal(await active('experience'),'camh');
    await page.reload();
    await page.waitForSelector('#camh[data-depth="0"]');
    await page.keyboard.press('Tab');
    await page.locator('#experience h2').focus();
    await page.keyboard.press('ArrowLeft');
    assert.equal(await active('experience'),'embedded');
    await page.goto(base+'/#flipwords');
    await page.waitForFunction(()=>document.querySelector('#flipwords').dataset.depth==='0');
    await page.locator('#flipwords .deck-links a').first().tap();
    await page.waitForURL('**/project.html?id=flipwords');
    await page.goBack();
    assert.equal(await active('projects'),'flipwords');
    if (width===834) {
      await page.setViewportSize({width:height,height:width});
      await page.waitForFunction(()=>window.Stage?.enabled && Stage.web?.hash==='flipwords');
      await page.setViewportSize({width,height});
      await page.waitForFunction(()=>document.querySelector('#flipwords')?.dataset.depth==='0');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',label);
  } catch(error) {
    console.log('FAIL',label,error.stack,errors);
    await capture('failure');
    process.exitCode=1;
  } finally { await page.close(); }
}

(async()=>{
  for(const engine of [chromium,webkit]) {
    const browser = await engine.launch();
    try {
      await Promise.all([exercise(browser,390,844),exercise(browser,834,1194),exercise(browser,320,568,'reduce')]);
    } finally { await browser.close(); }
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
