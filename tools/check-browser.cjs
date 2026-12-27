const {chromium,webkit,firefox} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {pathToFileURL} = require('node:url');

async function check(engine) {
  const browser = await engine.launch(engine===chromium ? {executablePath: process.env.CHROMIUM_PATH} : {});
  try {
    const p = await browser.newPage({offline:engine!==webkit,viewport:{width:1280,height:876},acceptDownloads:true});
    // WebKit's offline switch also disables file and blob URLs.
    await p.route(/^https?:/,route=>route.abort());
    p.setDefaultTimeout(10000);
    const errors=[];
    p.on('pageerror', e=>errors.push(e.message));
    p.on('request', r=>{if (/^https?:/.test(r.url())) errors.push('Network request');});
    await p.goto(pathToFileURL(process.argv[2] || 'index.html').href);
    const download = async selector=>{
      const [d]=await Promise.all([p.waitForEvent('download'),p.click(selector)]);
      return fs.readFile(await d.path(),'utf8');
    };
    if (process.env.CAPTURE && engine===chromium)
      await p.screenshot({path:'examples/preview.png',fullPage:true});
    const sample=await download('#save');
    assert.match(sample,/width="297mm"/);
    assert.equal((sample.match(/<path /g)||[]).length,81);
    await p.check('#moves');
    await p.waitForSelector('[stroke-dasharray]');
    assert.equal(await download('#save'),sample);
    await p.uncheck('#sort');
    await p.waitForFunction(()=>document.querySelector('#gain').textContent==='0.0%');
    const buffer = await p.evaluate(()=>{
      const c=document.createElement('canvas');
      c.width=200; c.height=150;
      const ctx=c.getContext('2d'), g=ctx.createLinearGradient(0,0,200,150);
      g.addColorStop(0,'black'); g.addColorStop(1,'white');
      ctx.fillStyle=g; ctx.fillRect(0,0,200,150);
      return c.toDataURL().split(',')[1];
    });
    await p.setInputFiles('#photo',{name:'gradient.png',mimeType:'image/png',buffer:Buffer.from(buffer,'base64')});
    await p.waitForFunction(()=>document.querySelector('#identity').textContent==='gradient.png');
    await p.selectOption('#palette','carbon');
    await p.selectOption('#page','portrait');
    await p.waitForSelector('#paper svg[width="210mm"]');
    const saved=await download('#save');
    assert.match(saved,/stroke="#262626"/);
    assert.doesNotMatch(saved,/dasharray|<image|NaN|gradient|<script/i);
    await p.click('#reset');
    assert.equal(await download('#save'),sample);
    for(const width of [320,390,800,1280]){
      await p.setViewportSize({width,height:820});
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow at '+width);
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(), 'OK');
  } finally {await browser.close();}
}
(async()=>{
  for(const engine of (process.env.ALL_ENGINES ? [chromium,webkit,firefox] : [chromium]))
    await check(engine);
})().catch(err=>{console.error(err);process.exitCode=1;});
