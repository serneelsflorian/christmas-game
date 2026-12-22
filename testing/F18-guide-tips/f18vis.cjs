// F18: tip visuals, PR (5174) vs main (5175), frozen motion, per scene and mode, tip 1 and tip 2 (normal), held tip 1.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const [DATA, OUT] = process.argv.slice(2);
const recs = JSON.parse(fs.readFileSync(DATA + '/recipients.json', 'utf8')).recipients;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const WHO = { 'living-room': ['Carl', 'Bert'], kitchen: ['Koen', 'Kat'], attic: ['Abe', 'Amy'], porch: ['Pim', 'Pol'], bedroom: ['Ben', 'Bo'] };
(async () => {
  const b = await chromium.launch(); const geo = [];
  for (const [scene, whos] of Object.entries(WHO)) for (const who of whos) for (const [tag, port] of [['pr', 5174], ['main', 5175]]) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
    await p.addInitScript(() => { for (const k of ['tidy-normal', 'tidy-easy']) localStorage.setItem('cg-guide:' + k, 'seen'); });
    const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const tap = async s => { const q = await p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
    await p.goto(`http://127.0.0.1:${port}/play/#` + recs.find(r => r.name === who).token); await p.waitForSelector('text=Start tidying');
    await tap('text=Start tidying'); await sleep(4800);
    await tap('.hud .help-chip'); await sleep(500); await tap('.help-bubble .guide-btn.is-main'); await sleep(1500);
    const shot = async n => { await p.mouse.move(0, 0); await sleep(300); await p.screenshot({ path: `${OUT}/${scene}-${who}-${n}-${tag}.png`, animations: 'disabled' }); };
    await shot('tip');
    // held: grab the tip thing (gold ring centre) and hold still
    const c = await p.evaluate(() => { const e = document.querySelector('.g-tip .g-ring, .g-tip'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await touch('touchStart', c.x, c.y); await sleep(150); await touch('touchMove', c.x + 60, c.y - 120); await sleep(700); await shot('held'); await touch('touchMove', c.x, c.y); await touch('touchEnd'); await sleep(1500);
    if (who === whos[0]) { await tap('.hud .help-chip'); await sleep(1500); await shot('tip2'); }
    await ctx.close();
  }
  await b.close();
})();
