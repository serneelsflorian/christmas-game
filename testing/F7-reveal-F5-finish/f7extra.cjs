// F7 follow-up checks with timing taken from the exact input event: finale (from the present's
// pointerup) and reduced motion (from the click that opens the reveal); plus room tag close-ups.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LEVEL = JSON.parse(fs.readFileSync(process.env.REPO + '/design/targets.json', 'utf8'));
const spotOf = id => LEVEL.items.find(i => i.id === id).target.spot;
const recs = () => { const j = JSON.parse(fs.readFileSync(process.env.DATA_DIR + '/recipients.json', 'utf8')); return Array.isArray(j) ? j : j.recipients; };
const out = [];
const log = (k, v) => { out.push([k, v]); console.log(k, JSON.stringify(v)); };

(async () => {
  const browser = await chromium.launch();
  const anna = recs().find(r => r.name === 'Anna van Dijk');
  async function game(w, h, reduce) {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: h }, deviceScaleFactor: 3, reducedMotion: reduce ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
    await p.goto(BASE + '/play/#' + anna.token); await p.waitForSelector('text=Start tidying');
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const centre = sel => p.$eval(sel, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const drag = async (id) => { const f = await centre(`.item[data-id="${id}"] .art`), t = await centre(`.ghost[data-spot="${spotOf(id)}"]`); await touch('touchStart', f.x, f.y); await sleep(200); for (let s = 1; s <= 10; s++) { await touch('touchMove', f.x + (t.x - f.x) * s / 10, f.y + (t.y + 24 - f.y) * s / 10); await sleep(16); } await touch('touchEnd'); await sleep(600); };
    const tapSel = async sel => { const c = await centre(sel); await touch('touchStart', c.x, c.y); await sleep(40); await touch('touchEnd'); };
    await tapSel('text=Start tidying'); await sleep(600);
    for (const id of (await p.$$eval('.item', es => es.map(e => e.dataset.id))).filter(i => i !== 'gift-final')) await drag(id);
    await sleep(700);
    return { ctx, p, drag, tapSel };
  }
  // finale, normal motion, 390x844
  {
    const g = await game(390, 844, false);
    const rec = g.p.evaluate(() => new Promise(res => { const rows = []; let t0 = null; addEventListener('pointerup', () => { t0 = performance.now(); const f = () => { const t = performance.now() - t0; rows.push([Math.round(t), +(+getComputedStyle(document.querySelector('.finale-glow')).opacity).toFixed(3), document.querySelector('.bubble').hidden ? 0 : +getComputedStyle(document.querySelector('.bubble')).opacity, document.querySelector('.counter-text').textContent]); if (t < 1500) requestAnimationFrame(f); else res(rows); }; requestAnimationFrame(f); }, { capture: true, once: true }); }));
    await g.drag('gift-final'); const rows = await rec;
    const peak = Math.max(...rows.map(r => r[1])); const start = rows.find(r => r[1] > 0.005); const tPeak = rows.find(r => r[1] === peak); const end = rows.find(r => r[0] > 200 && r[1] < 0.005 && r[0] > tPeak[0]); const bub = rows.find(r => r[2] > 0); const tidy = rows.find(r => r[3] === 'All tidy!');
    log('finale', { glowStart: start?.[0], peak, peakAt: tPeak?.[0], glowEnd: end?.[0], allTidyAt: tidy?.[0], bubbleAt: bub?.[0] });
    await g.p.waitForTimeout(500);
    // tag close-up at the target
    const box = await g.p.$eval('.item[data-id="gift-final"]', e => { const r = e.getBoundingClientRect(); return { x: r.x - 70, y: r.y - 50, width: r.width + 100, height: r.height + 80 }; });
    await g.p.screenshot({ path: OUT + '/18b-room-tag-target-closeup.png', clip: box });
    await g.ctx.close();
  }
  // tag close-up at the start spot, 390x664, 11 placed
  {
    const g = await game(390, 664, false);
    const box = await g.p.$eval('.item[data-id="gift-final"]', e => { const r = e.getBoundingClientRect(); return { x: Math.max(0, r.x - 120), y: r.y - 60, width: r.width + 150, height: r.height + 90 }; });
    await g.p.screenshot({ path: OUT + '/18a-room-tag-start-390x664-closeup.png', clip: box });
    // pixel-level check: is the candy mug's art covered by the tag's painted shape? Compare a crop with the tag hidden.
    const mug = await g.p.$eval('.item[data-id="mug-candy"] .art', e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    const a = await g.p.screenshot({ clip: mug });
    await g.p.addStyleTag({ content: '.name-tag--room { visibility: hidden !important; }' });
    const b = await g.p.screenshot({ clip: mug });
    const { PNG } = require('pngjs'); const A = PNG.sync.read(a), B = PNG.sync.read(b); let diff = 0;
    for (let i = 0; i < A.data.length; i += 4) if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 30) diff++;
    log('tagCoversCandyMugPixels', { changedPixels: diff, ofPixels: A.data.length / 4, mugRect: mug });
    const pres = await g.p.$eval('.item[data-id="gift-final"] .art', e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + r.height * 0.35, width: r.width, height: r.height * 0.65 }; });
    await g.p.addStyleTag({ content: '.name-tag--room { visibility: visible !important; }' });
    const c = await g.p.screenshot({ clip: pres });
    await g.p.addStyleTag({ content: '.name-tag--room { visibility: hidden !important; }' });
    const d = await g.p.screenshot({ clip: pres });
    const C = PNG.sync.read(c), D = PNG.sync.read(d); let diff2 = 0;
    for (let i = 0; i < C.data.length; i += 4) if (Math.abs(C.data[i] - D.data[i]) + Math.abs(C.data[i + 1] - D.data[i + 1]) + Math.abs(C.data[i + 2] - D.data[i + 2]) > 30) diff2++;
    log('tagCoversBoxFrontPixels', { changedPixels: diff2, ofPixels: C.data.length / 4 });
    await g.ctx.close();
  }
  // reduced motion, timed from the click
  {
    const g = await game(390, 844, true);
    await g.drag('gift-final'); await sleep(900);
    const rec = g.p.evaluate(() => new Promise(res => { const rows = []; let t0 = null; const op = s => { const e = document.querySelector(s); return e ? +(+getComputedStyle(e).opacity).toFixed(3) : 0; };
      addEventListener('click', () => { t0 = performance.now(); const f = () => { const t = performance.now() - t0; rows.push([Math.round(t), op('.reveal-scrim'), op('.reveal-card'), document.activeElement?.className || document.activeElement?.tagName]); if (t < 800) requestAnimationFrame(f); else res(rows); }; requestAnimationFrame(f); }, { capture: true, once: true }); }));
    await g.tapSel('.bubble'); const rows = await rec;
    const scrimFull = rows.find(r => r[1] > 0.98), cardStart = rows.find(r => r[2] > 0.01), cardFull = rows.find(r => r[2] > 0.98), focus = rows.find(r => /card-title|H2/i.test(r[3]));
    log('reducedMotionFromClick', { scrimFull: scrimFull?.[0], cardStart: cardStart?.[0], cardFull: cardFull?.[0], focusOnTitle: focus?.[0] });
    await g.ctx.close();
  }
  fs.writeFileSync(OUT + '/extra-results.json', JSON.stringify(Object.fromEntries(out), null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(2); });
