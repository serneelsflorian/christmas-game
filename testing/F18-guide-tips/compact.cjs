const { chromium, devices } = require('playwright'); const fs = require('fs');
const [BASE, DATA, OUT] = process.argv.slice(2);
const recs = JSON.parse(fs.readFileSync(DATA + '/recipients.json', 'utf8')).recipients;
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const rows = [];
  const WHO = { 'living-room': 'Carl', kitchen: 'Koen', attic: 'Abe', porch: 'Pim', bedroom: 'Ben' };
  for (const [scene, who] of Object.entries(WHO)) for (const [w, h, sa] of [[390, 844, [47, 34]], [360, 740, [24, 0]], [390, 664, [20, 0]]]) for (const safe of [null, sa]) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
    await p.addInitScript(() => { localStorage.setItem('cg-guide:tidy-normal', 'seen'); });
    if (safe) await p.addInitScript(([t, bt]) => { const add = () => { const s = document.createElement('style'); s.textContent = `:root{--safe-top:${t}px !important;--safe-bottom:${bt}px !important}`; document.head.appendChild(s); }; if (document.head) add(); else document.addEventListener('DOMContentLoaded', add); }, safe);
    const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const tap = async s => { const q = await p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
    await p.goto(BASE + '/play/#' + recs.find(r => r.name === who).token); await p.waitForSelector('text=Start tidying');
    await tap('text=Start tidying'); await sleep(900); await tap('.hud .help-chip'); await sleep(600);
    const r = await p.evaluate(() => { const e = document.querySelector('.help-bubble'); const q = e.getBoundingClientRect(); const t = e.querySelector('.help-title'); const bs = [...e.querySelectorAll('.guide-btn')].map(x => { const z = x.getBoundingClientRect(); return [Math.round(z.width), Math.round(z.height), x.textContent.trim(), x.scrollWidth <= x.clientWidth]; }); return { compact: e.classList.contains('is-compact'), top: Math.round(q.top), h: Math.round(q.height), w: Math.round(q.width), cover: +e.dataset.cover, title: t.textContent, titleFont: getComputedStyle(t).fontSize, titleOneLine: t.getBoundingClientRect().height < 30, bs }; });
    const row = { scene, w, h, safe: safe ? safe.join('/') : '0', ...r }; rows.push(row); console.log(JSON.stringify(row));
    if (r.compact) await p.screenshot({ path: `${OUT}/compact-${scene}-${w}x${h}-safe${safe ? safe.join('-') : 0}.png` });
    await ctx.close();
  }
  fs.writeFileSync(OUT + '/compact-sweep.json', JSON.stringify(rows, null, 1)); await b.close();
})();
