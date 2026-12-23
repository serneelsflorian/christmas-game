// Slow connection and failing images: the card must always end up playable. vnet.cjs BASE OUT ; Env DATA_DIR CASES
const { chromium, devices } = require('playwright'); const fs = require('fs'); const [BASE, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true }); const sleep = ms => new Promise(r => setTimeout(r, ms));
const recs = JSON.parse(fs.readFileSync(process.env.DATA_DIR + '/recipients.json')).recipients; const tokOf = n => recs.find(r => r.name === n).token;
const IMG = /\/assets\/.*\.webp/;
const C = { // name: [expected look, setup(p, cdp), max wait ms, query]
  normal: ['rendered', null, 20000], slow4g: ['rendered', n => n(1.6e6, 150), 40000], slow3g: ['rendered', n => n(4e5, 400), 60000], verySlow: ['flat|rendered', n => n(1.2e5, 800), 90000],
  one404: ['flat', async (_, p) => { let u; await p.route(IMG, r => { u = u || r.request().url(); return r.request().url() === u ? r.fulfill({ status: 404, body: 'no' }) : r.continue(); }); }, 20000],
  failsOnce: ['rendered', async (_, p) => { let u, n = 0; await p.route(IMG, r => { u = u || r.request().url(); return r.request().url() === u && !n++ ? r.abort() : r.continue(); }); }, 20000],
  corrupt: ['flat', async (_, p) => { let u; await p.route(IMG, r => { u = u || r.request().url(); return r.request().url() === u ? r.fulfill({ status: 200, contentType: 'image/webp', body: 'garbage' }) : r.continue(); }); }, 20000],
  allFail: ['flat', async (_, p) => p.route(IMG, r => r.abort()), 20000],
  oneHangs: ['flat', async (_, p) => { let u; await p.route(IMG, r => { u = u || r.request().url(); if (r.request().url() !== u) return r.continue(); }); }, 45000],
  allHang: ['flat', async (_, p) => p.route(IMG, () => {}), 45000],
  serverDiesMidway: ['flat', async (_, p) => { let n = 0; await p.route(IMG, r => ++n > 20 ? r.abort('connectionreset') : r.continue()); }, 20000],
};
(async () => { const b = await chromium.launch(); const out = {};
  await Promise.all((process.env.CASES || Object.keys(C).join()).split(',').map(async k => { const [want, setup, max] = C[k]; const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, extraHTTPHeaders: { 'CF-Connecting-IP': `10.3.${1 + Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}` } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); const cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable');
    await p.addInitScript(() => localStorage.setItem('cg-music', 'off')); if (setup) await setup((bps, lat) => cdp.send('Network.emulateNetworkConditions', { offline: false, latency: lat, downloadThroughput: bps / 8, uploadThroughput: bps / 8 }), p);
    const t0 = Date.now(); const r = out[k] = { want }; await p.goto(`${BASE}/play/${process.env.PLAIN ? '' : '?look=new'}#${tokOf('Bert')}`, { waitUntil: 'commit' }); 
    const btn = p.locator('.card .btn-primary'); await btn.waitFor({ timeout: max }).catch(() => {}); r.cardMs = Date.now() - t0; r.firstText = await btn.textContent().catch(() => 'none');
    if (/Getting/.test(r.firstText)) { await btn.click({ force: true, timeout: 3000 }).catch(() => {}); await sleep(200); r.startedTooEarly = !await p.$('.start-layer'); await p.screenshot({ path: `${OUT}/net-${k}-waiting.png` }); }
    r.ready = await p.waitForFunction(() => /^Start tidying$/.test(document.querySelector('.card .btn-primary')?.textContent || ''), null, { timeout: max }).then(() => true, () => false); r.readyMs = Date.now() - t0; r.look = await p.evaluate(() => document.documentElement.dataset.look);
    if (r.ready) { await btn.click(); await sleep(1500); r.items = await p.$$eval('.stage .item', e => e.length); r.playing = !await p.$('.start-layer') && r.items === 8; r.brokenPics = await p.$$eval('.stage img', e => e.filter(i => !i.complete || !i.naturalWidth).length); await p.keyboard.press('Escape'); await sleep(500);
      const id = 'teddy'; const q = await p.$eval(`.item:not([data-state="locked"]) .art`, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: e.closest('.item').dataset.id }; }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q.x, y: q.y }] }); await sleep(250); r.grab = await p.$eval('.item[data-state="dragging"]', e => e.dataset.id).catch(() => null); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(700); await p.screenshot({ path: `${OUT}/net-${k}-room.png` }); }
    r.errs = errs; r.pass = r.ready && r.playing && !!r.grab && !r.brokenPics && !r.startedTooEarly && new RegExp(`^(${want})$`).test(r.look) && !errs.length; console.log(r.pass ? 'PASS' : 'FAIL', k, JSON.stringify(r)); await ctx.close(); }));
  fs.writeFileSync(OUT + '/net-results.json', JSON.stringify(out, null, 1)); await b.close(); })();
