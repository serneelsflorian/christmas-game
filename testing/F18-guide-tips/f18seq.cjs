// F18: cost of the whole tip sequence, phase by phase, CPU throttled: tip tap + ring appear, drag, drop on spot + settle.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const [BASE, DATA, WHO = 'Carl', RATE = '6', LEVEL = '1'] = process.argv.slice(2);
const tok = JSON.parse(fs.readFileSync(DATA + '/recipients.json', 'utf8')).recipients.find(r => r.name === WHO).token;
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  await p.addInitScript(() => { for (const k of ['tidy-normal', 'tidy-easy']) localStorage.setItem('cg-guide:' + k, 'seen'); });
  const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const pos = s => p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const tap = async s => { const q = await pos(s); await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
  await p.goto(BASE + '/play/#' + tok); await p.waitForSelector('text=Start tidying');
  await tap('text=Start tidying'); await sleep(5000);
  await tap('.hud .help-chip'); await sleep(600);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: +RATE });
  const out = {};
  const phase = async (name, fn) => {
    await b.startTracing(p, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'toplevel'] });
    await fn();
    const tr = JSON.parse((await b.stopTracing()).toString()).traceEvents;
    const main = tr.filter(e => e.name === 'RunTask' && e.ph === 'X');
    const long = main.filter(e => e.dur > 50000).map(e => +(e.dur / 1000).toFixed(0));
    const sum = n => +(tr.filter(e => e.name === n && e.ph === 'X').reduce((a, e) => a + (e.dur || 0), 0) / 1000).toFixed(1);
    const cnt = n => tr.filter(e => e.name === n && e.ph !== 'E').length;
    const area = tr.filter(e => e.name === 'Paint').reduce((a, e) => { const c = e.args?.data?.clip || []; const xs = c.filter((_, i) => i % 2 === 0), ys = c.filter((_, i) => i % 2 === 1); return a + (xs.length ? Math.min(1200, Math.max(...xs) - Math.min(...xs)) * Math.min(2600, Math.max(...ys) - Math.min(...ys)) : 0); }, 0);
    const dropped = tr.filter(e => e.name === 'DroppedFrame' || e.name === 'Frame Dropped').length;
    const nodes = {}; for (const e of tr.filter(e => e.name === 'Paint')) { const k = e.args?.data?.nodeId; nodes[k] = (nodes[k] || 0) + 1; }
    const desc = {}; for (const id of Object.keys(nodes).filter(k => k !== 'undefined').map(Number)) { try { const r = await cdp.send('DOM.resolveNode', { backendNodeId: id }); const d = await cdp.send('Runtime.callFunctionOn', { objectId: r.object.objectId, functionDeclaration: 'function(){return (this.tagName||this.nodeName)+"."+(this.getAttribute&&this.getAttribute("class"))+(this.dataset&&this.dataset.id?"#"+this.dataset.id:"")}', returnByValue: true }); desc[d.result.value] = nodes[id]; } catch (x) { desc['?gone'] = (desc['?gone'] || 0) + nodes[id]; } }
    out[name] = { nodes: desc, paints: cnt('Paint'), paintMs: sum('Paint'), paintMpx: +(area / 1e6).toFixed(1), layouts: cnt('Layout'), layoutMs: sum('Layout'), styleMs: sum('UpdateLayoutTree'), longTasks: long, longestMs: main.length ? +(Math.max(...main.map(e => e.dur)) / 1000).toFixed(0) : 0, dropped };
    console.log(name, JSON.stringify(out[name]));
  };
  await phase('1 tip tap + ring appear (1.5 s)', async () => { if (LEVEL === '0') { await tap('.hud .help-chip'); await sleep(5500); } else { await tap('.help-bubble .guide-btn.is-main'); await sleep(1500); } if (LEVEL === '2') { await tap('.hud .help-chip'); await sleep(1200); } });
  const id = 'gift-small';
  const g = await pos(`.item[data-id="${id}"] .art`);
  const spot = await p.evaluate(() => { const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(document.querySelectorAll('.stage')[1].style.transform); const a = document.getElementById('app').getBoundingClientRect(); return { x: a.left + +m[1] + 166 * +m[3], y: a.top + +m[2] + 574 * +m[3] }; });
  await phase('2 grab + drag (1.5 s)', async () => { await touch('touchStart', g.x, g.y); await sleep(200); for (let k = 1; k <= 40; k++) { await touch('touchMove', g.x + (spot.x - g.x) * k / 40, g.y + (spot.y + 24 - g.y) * k / 40); await sleep(30); } });
  await phase('3 drop on spot + settle (2 s)', async () => { await touch('touchEnd'); await sleep(2000); });
  const st = await p.evaluate(id => document.querySelector(`.item[data-id="${id}"]`).dataset.state, id);
  console.log('final state', st);
  await b.close();
})();
