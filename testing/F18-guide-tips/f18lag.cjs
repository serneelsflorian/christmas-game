// F18 lag: frame/paint cost of a drag with no tip, tip 1 (area) and tip 2 (spot), CPU throttled 4x.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const [BASE, DATA, WHO = 'Carl', OUT] = process.argv.slice(2);
const tok = JSON.parse(fs.readFileSync(DATA + '/recipients.json', 'utf8')).recipients.find(r => r.name === WHO).token;
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const res = {};
  for (const mode of (process.env.MODES || 'none,tip1,tip2').split(',')) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
    await p.addInitScript(() => { for (const k of ['tidy-normal', 'tidy-easy']) localStorage.setItem('cg-guide:' + k, 'seen'); });
    const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const tap = async s => { const q = await p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
    await p.goto(BASE + '/play/#' + tok); await p.waitForSelector('text=Start tidying');
    await tap('text=Start tidying'); await sleep(5000);
    if (mode !== 'none') { await tap('.hud .help-chip'); await sleep(400); await tap('.help-bubble .guide-btn.is-main'); await sleep(800); if (mode === 'tip2') { await tap('.hud .help-chip'); await sleep(800); } }
    // grab the tip's thing (gift-small is first in help.order) or the same thing without a tip
    const it = await p.$eval('.item[data-id="gift-small"] .art', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    if (process.env.CSS) await p.addStyleTag({ content: process.env.CSS });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const idle = !!process.env.IDLE; if (!idle) { await touch('touchStart', it.x, it.y); await sleep(250); }
    await b.startTracing(p, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame'] });
    await p.evaluate(() => { window.__fr = []; let last = performance.now(); const f = t => { window.__fr.push(t - last); last = t; window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); });
    for (let k = 0; k < 90; k++) { if (idle) { await sleep(16); continue; } await touch('touchMove', 60 + 270 * Math.abs(Math.sin(k / 15)), 300 + 400 * (k / 90)); await sleep(16); }
    const fr = await p.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__fr.slice(2); });
    const tr = JSON.parse((await b.stopTracing()).toString()).traceEvents;
    if (OUT) await p.screenshot({ path: `${OUT}/lag-${mode}.png` });
    if (!idle) await touch('touchEnd');
    const sum = n => tr.filter(e => e.name === n && e.ph === 'X').reduce((a, e) => a + (e.dur || 0), 0) / 1000;
    const cnt = n => tr.filter(e => e.name === n && e.ph !== 'E').length;
    const paintArea = tr.filter(e => e.name === 'Paint').reduce((a, e) => { const c = e.args?.data?.clip || []; const xs = c.filter((_, i) => i % 2 === 0), ys = c.filter((_, i) => i % 2 === 1); return a + (xs.length ? (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) : 0); }, 0);
    const nodes = {}; for (const e of tr.filter(e => e.name === 'Paint')) { const k = e.args?.data?.nodeId; nodes[k] = (nodes[k] || 0) + 1; }
    const ids = Object.keys(nodes).filter(k => k !== 'undefined').map(Number);
    const desc = {}; for (const id of ids) { try { const r = await cdp.send('DOM.resolveNode', { backendNodeId: id }); const d = await cdp.send('Runtime.callFunctionOn', { objectId: r.object.objectId, functionDeclaration: 'function(){return (this.tagName||this.nodeName)+"."+(this.getAttribute&&this.getAttribute("class"))}', returnByValue: true }); desc[d.result.value] = nodes[id]; } catch (x) { desc['?' + id] = nodes[id]; } }
    console.log(' paint nodes', JSON.stringify(desc));
    fr.sort((a, z) => a - z);
    res[mode] = { frames: fr.length, medianMs: +fr[Math.floor(fr.length / 2)].toFixed(1), p90Ms: +fr[Math.floor(fr.length * 0.9)].toFixed(1), maxMs: +fr[fr.length - 1].toFixed(1), paints: cnt('Paint'), paintMs: +sum('Paint').toFixed(1), rasterMs: +sum('RasterTask').toFixed(1), paintAreaMpx: +(paintArea / 1e6).toFixed(1), layoutN: cnt('Layout'), styleMs: +sum('UpdateLayoutTree').toFixed(1) };
    console.log(mode, JSON.stringify(res[mode]));
    await ctx.close();
  }
  await b.close();
})();
