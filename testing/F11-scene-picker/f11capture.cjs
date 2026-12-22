// F11: capture the living-room level frame by frame on whatever server runs on :5174, so the
// main build and the F11 build can be compared pixel by pixel. Animations are frozen
// (reduced motion + Playwright animations: 'disabled'), so frames are deterministic.
// Usage: node f11capture.cjs <outDir> [setup]   env: REPO, DATA_DIR, IN
const { chromium, devices } = require('playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:5174';
const [OUT, setup] = process.argv.slice(2);
const REPO = process.env.REPO;
const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
const LEVEL = JSON.parse(fs.readFileSync(REPO + '/design/targets.json', 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const recs = () => { const j = JSON.parse(fs.readFileSync(process.env.DATA_DIR + '/recipients.json', 'utf8')); return Array.isArray(j) ? j : j.recipients; };
(async () => {
  const b = await chromium.launch();
  if (setup === 'setup') {
    const a = await (await b.newContext()).newPage();
    await a.goto(BASE + '/admin'); await a.fill('input[name=password]', PW); await a.click('button[type=submit]');
    for (const [name, diff, msg, photo] of [['Anna van Dijk', 'normal', 'A weekend in the Ardennes!', 'portrait.jpg'], ['Bert', 'easy', '', null]]) {
      await a.goto(BASE + '/admin'); await a.fill('input[name=name]', name); await a.click('form[action="/admin/recipients"] button[type=submit]');
      const r = recs().find(x => x.name === name);
      await a.goto(BASE + '/admin/recipients/' + r.id); await a.check(`input[name=difficulty][value=${diff}]`); await a.fill('#message', msg); await a.fill('#greeting', name === 'Bert' ? '' : 'Hi Anna! The living room needs you.');
      await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${r.id}"] button[type=submit]`)]);
      if (photo) { await a.goto(BASE + '/admin/recipients/' + r.id); await a.setInputFiles('#photo', process.env.IN + '/' + photo); await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${r.id}/photo"] button[type=submit]`)]); }
    }
  }
  fs.mkdirSync(OUT, { recursive: true });
  const meta = {};
  for (const who of ['Anna van Dijk', 'Bert']) {
    const r = recs().find(x => x.name === who);
    const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const cdp = await ctx.newCDPSession(p);
    const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const c = s => p.$eval(s, e => { const q = e.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
    const tap = async s => { const q = await c(s); await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
    const snap = async name => { await sleep(900); await p.screenshot({ path: `${OUT}/${who.split(' ')[0]}-${name}.png`, animations: 'disabled', caret: 'hide' }); };
    await p.goto(BASE + '/play/#' + r.token); await p.waitForSelector('text=Start tidying'); await snap('1-start-card');
    const level = await p.evaluate(() => document.documentElement.dataset.level);
    await tap('text=Start tidying'); await snap('2-room-0');
    const ids = (await p.$$eval('.item', es => es.map(e => e.dataset.id))).filter(i => i !== 'gift-final');
    const trace = [];
    for (const [k, id] of ids.entries()) {
      const f = await c(`.item[data-id="${id}"] .art`), t = await c(`.ghost[data-spot="${LEVEL.items.find(i => i.id === id).target.spot}"]`);
      await touch('touchStart', f.x, f.y); await sleep(200); for (let s = 1; s <= 10; s++) { await touch('touchMove', f.x + (t.x - f.x) * s / 10, f.y + (t.y + 24 - f.y) * s / 10); await sleep(16); } await touch('touchEnd'); await sleep(650);
      trace.push(await p.evaluate(id => ({ id, state: document.querySelector(`.item[data-id="${id}"]`).dataset.state, c: document.querySelector('.counter-text').textContent.replace(/\u2009/g, ' ') }), id));
      if (k === 2) await snap('3-room-3');
    }
    await snap('4-room-11');
    const f = await c('.item[data-id="gift-final"] .art'), t = await c('.ghost[data-spot="under-tree-center"]');
    await touch('touchStart', f.x, f.y); await sleep(200); for (let s = 1; s <= 10; s++) { await touch('touchMove', f.x + (t.x - f.x) * s / 10, f.y + (t.y + 24 - f.y) * s / 10); await sleep(16); } await touch('touchEnd'); await sleep(1200);
    await snap('5-all-tidy');
    await tap('.bubble'); await sleep(1500); await snap('6-reveal');
    const card = await p.$eval('.reveal-card', e => e.innerText.replace(/\s+/g, ' '));
    await tap('.reveal-card [data-act="close"]'); await snap('7-back-to-room');
    meta[who] = { level, items: ids.length + 1, trace, card, errs };
    await ctx.close();
  }
  fs.writeFileSync(OUT + '/meta.json', JSON.stringify(meta, null, 1));
  console.log(JSON.stringify(meta, (k, v) => k === 'trace' ? v.map(x => `${x.id}:${x.state}:${x.c}`).join(',') : v, 1));
  await b.close();
})().catch(e => { console.error(e); process.exit(2); });
