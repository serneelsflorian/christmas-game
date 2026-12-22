// control: the same trace categories catch Paint events when something does repaint (toast in, an item placed);
// and a frame compare during a left-edge drag: every pixel outside the dragged item's box must stay still.
const { chromium, devices } = require('playwright'); const fs = require('fs'); const { PNG } = (() => { try { return require('pngjs'); } catch { return {}; } })();
const [BASE, OUT, DATA] = process.argv.slice(2);
const recs = JSON.parse(fs.readFileSync(DATA + '/recipients.json', 'utf8')).recipients;
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await p.goto(BASE + '/play/#' + recs.find(r => r.name === 'Carl').token); await p.waitForSelector('text=Start tidying');
  await b.startTracing(p, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] });
  const q = await p.$eval('text=Start tidying', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); await sleep(1500);
  await p.evaluate(() => document.querySelector('.toast')?.classList.add('is-shown')); await sleep(400);
  const tr = JSON.parse((await b.stopTracing()).toString()).traceEvents;
  const names = {}; for (const e of tr) if (/Paint|Raster/.test(e.name)) names[e.name] = (names[e.name] || 0) + 1;
  console.log('control (start tap + toast):', JSON.stringify(names));
  await sleep(4000);
  // frame compare during a left-edge drag (book-green)
  const it = await p.evaluate(() => { const e = document.querySelector('.item[data-id="book-green"] .art'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await touch('touchStart', it.x, it.y); await sleep(200);
  const frames = [];
  for (let k = 0; k <= 12; k++) { const y = it.y - (it.y - 260) * k / 12; await touch('touchMove', 40, y); await sleep(60);
    const box = await p.evaluate(() => { const e = document.querySelector('.item[data-state="dragging"]'); const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
    await p.screenshot({ path: `${OUT}/frame-${String(k).padStart(2, '0')}.png`, animations: 'allow' }); frames.push(box); }
  await touch('touchEnd');
  fs.writeFileSync(OUT + '/boxes.json', JSON.stringify(frames));
  await b.close();
})();
