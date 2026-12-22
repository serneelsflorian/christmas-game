const { chromium } = require('playwright'); const fs = require('fs');
const [,, DATA, OUT] = process.argv;
const j = JSON.parse(fs.readFileSync(DATA + '/recipients.json', 'utf8')); const recs = Array.isArray(j) ? j : j.recipients;
(async () => {
  const b = await chromium.launch();
  for (const [label, init] of [['first-visit', null], ['remembered-on', 'on']]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 }); const p = await ctx.newPage();
    if (init) await p.addInitScript(v => localStorage.setItem('cg-music', v), init);
    await p.goto('http://127.0.0.1:5174/play/#' + recs.find(r => r.name === 'Carl').token); await p.waitForSelector('text=Start tidying'); await p.waitForTimeout(2000);
    const info = await p.evaluate(() => { const ms = [...document.querySelectorAll('mask#cg-music-off-cut')]; return { masks: ms.length, owners: ms.map(m => { const host = m.closest('button'); let d = host; let hiddenBy = null; while (d && d !== document.body) { if (getComputedStyle(d).display === 'none') { hiddenBy = d.className; break; } d = d.parentElement; } return { btn: host?.className, hiddenBy }; }) }; });
    const el = await p.$('.card .music-card'); await el.screenshot({ path: `${OUT}/F-card-icon-${label}.png` });
    // fix probe: give the card's copy its own mask id
    await p.evaluate(() => { const s = document.querySelector('.card .music-card svg'); const m = s?.querySelector('mask'); if (m) { m.id = 'probe-cut'; s.querySelector('g[mask]').setAttribute('mask', 'url(#probe-cut)'); } });
    await el.screenshot({ path: `${OUT}/F-card-icon-${label}-unique-id-probe.png` });
    console.log(label, JSON.stringify(info));
    await ctx.close();
  }
  await b.close();
})();
