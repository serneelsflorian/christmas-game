// F16: paint activity while an item is dragged along the left edge (x ~40 CSS px), per scene, via CDP
// LayerTree.layerPainted. Counts paints of layers other than the dragged item's, and the painted area.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const [BASE, OUT, DATA] = process.argv.slice(2);
const recs = JSON.parse(fs.readFileSync(DATA + '/recipients.json', 'utf8')).recipients;
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const res = {};
  const b = await chromium.launch();
  for (const [scene, who] of [['living-room', 'Carl'], ['kitchen', 'Koen'], ['attic', 'Abe'], ['porch', 'Pim'], ['bedroom', 'Ben']]) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
    const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await p.goto(BASE + '/play/#' + recs.find(r => r.name === who).token); await p.waitForSelector('text=Start tidying');
    const q = await p.$eval('text=Start tidying', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); await sleep(5000);
    // the leftmost loose item on the top layer, in the lower half
    const it = await p.evaluate(() => [...document.querySelectorAll('.stage > .items:not(.items--back) .item[data-state="loose"]')].map(e => { const r = e.querySelector('.art').getBoundingClientRect(); return { id: e.dataset.id, x: r.x + r.width / 2, y: r.y + r.height / 2 }; }).filter(o => o.y > 420 && o.y < 800 && document.elementFromPoint(o.x, o.y)?.closest('.item')?.dataset.id === o.id).sort((a, b) => a.x - b.x)[0]);
    await touch('touchStart', it.x, it.y); await sleep(200);
    const st = await p.evaluate(id => document.querySelector(`.item[data-id="${id}"]`).dataset.state, it.id);
    await b.startTracing(p, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame'] });
    const path = []; for (let k = 0; k <= 30; k++) path.push([40, it.y - (it.y - 260) * k / 30]); for (let k = 30; k >= 0; k--) path.push([40 + 130 * (k % 2 ? 0 : 1) * 0, 260 + (it.y - 260) * (30 - k) / 30]);
    // down the left edge and back up, then a sideways sweep 10..170 px
    for (const [x, y] of path) { await touch('touchMove', x, y); await sleep(16); }
    for (let x = 10; x <= 170; x += 8) { await touch('touchMove', x, 500); await sleep(16); }
    await sleep(100);
    const tr = JSON.parse((await b.stopTracing()).toString()).traceEvents;
    const paints = tr.filter(e => e.name === 'Paint').map(e => { const c = e.args?.data?.clip || []; const xs = c.filter((_, i) => i % 2 === 0), ys = c.filter((_, i) => i % 2 === 1); return { layer: e.args?.data?.layerId ?? 'n/a', node: e.args?.data?.nodeId, w: xs.length ? Math.max(...xs) - Math.min(...xs) : 0, h: ys.length ? Math.max(...ys) - Math.min(...ys) : 0 }; });
    const counts = {}; for (const e of tr) if (['Paint', 'RasterTask', 'UpdateLayer', 'Layerize', 'PrePaint', 'CompositeLayers', 'UpdateLayerTree', 'Layout'].includes(e.name) && e.ph !== 'E') counts[e.name] = (counts[e.name] || 0) + 1;
    await p.screenshot({ path: `${OUT}/${scene}-drag.png` });
    await touch('touchMove', it.x, it.y); await sleep(30); await touch('touchEnd'); await sleep(300);
    const layers = {}; for (const x of paints) { layers[x.layer] = layers[x.layer] || { n: 0, area: 0, maxW: 0, maxH: 0 }; const L = layers[x.layer]; L.n++; L.area += x.w * x.h; L.maxW = Math.max(L.maxW, x.w); L.maxH = Math.max(L.maxH, x.h); }
    res[scene] = { item: it.id, state: st, counts, moves: path.length + 21, paints: paints.length, area: Math.round(paints.reduce((a, x) => a + x.w * x.h, 0)), layers };
    console.log(scene, JSON.stringify(res[scene]));
    await ctx.close();
  }
  fs.writeFileSync(OUT + '/paint.json', JSON.stringify(res, null, 1));
  await b.close();
})();
