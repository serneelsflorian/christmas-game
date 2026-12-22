// F14 game side at 390x844 with touch (CDP touch events): present tap -> jigsaw -> reveal, snapping to
// the board and to neighbours, seeded cut per play, piece counts, skip, failed/slow/broken jigsaw photo.
// Server on :5174 with the data f14api.cjs left (Anna normal + jigsaw, Bert easy + jigsaw, Carl none).
// Env: REPO, DATA_DIR, RESTART. Usage: node f14play.cjs <outDir>
const { chromium, devices } = require('playwright');
const fs = require('fs');
const { execSync } = require('child_process');
const BASE = 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const REPO = process.env.REPO;
const LEVEL = JSON.parse(fs.readFileSync(REPO + '/design/targets.json', 'utf8'));
const spotOf = id => LEVEL.items.find(i => i.id === id).target.spot;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const recs = () => { const j = JSON.parse(fs.readFileSync(process.env.DATA_DIR + '/recipients.json', 'utf8')); return Array.isArray(j) ? j : j.recipients; };
const by = n => recs().find(r => r.name === n);
const res = []; const ok = (n, p, d) => { res.push({ n, p, d }); console.log(p ? 'PASS' : 'FAIL', n, '|', d); };
let calls = 0;

(async () => {
  const b = await chromium.launch();
  async function session(name, opts = {}) {
    if (calls + 3 > 50) { execSync(process.env.RESTART); calls = 0; } calls += 3;
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...(opts.ctx || {}) });
    const p = await ctx.newPage(); if (opts.longFetch) await p.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 15000 ? 120000 : ms, ...a); }); const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message));
    const jreq = [];
    await p.route('**/api/jigsaw', async rt => { jreq.push(Date.now()); if (opts.jigsaw) return opts.jigsaw(rt, jreq.length); return rt.continue(); });
    const cdp = await ctx.newCDPSession(p);
    const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const c = s => p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const tap = async s => { const q = await c(s); await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
    const drag = async (f, t, steps = 10) => { await touch('touchStart', f.x, f.y); await sleep(60); for (let s = 1; s <= steps; s++) { await touch('touchMove', f.x + (t.x - f.x) * s / steps, f.y + (t.y - f.y) * s / steps); await sleep(16); } await touch('touchEnd'); };
    await p.goto(BASE + '/play/#' + by(name).token); await p.waitForSelector('text=Start tidying');
    await tap('text=Start tidying'); await sleep(600);
    const ids = (await p.$$eval('.item', es => es.map(e => e.dataset.id))).filter(i => i !== 'gift-final').concat('gift-final');
    for (const id of ids) { const f = await c(`.item[data-id="${id}"] .art`), t = await c(`.ghost[data-spot="${spotOf(id)}"]`); await drag(f, { x: t.x, y: t.y + 24 }); await sleep(id === 'gift-final' ? (opts.fast ? 900 : 1200) : (opts.fast ? 420 : 550)); }
    const readyAt = Date.now();
    return { ctx, p, errs, jreq, touch, tap, drag, c, readyAt };
  }
  // piece state in screen px: centre now, centre at home, translate (design units), placed
  const pieces = p => p.evaluate(() => {
    const svg = document.querySelector('.jigsaw-svg'); const k = svg.getScreenCTM().a;
    return [...document.querySelectorAll('.jigsaw-piece')].map(el => {
      const m = /translate\(([-\d.e]+)px, ([-\d.e]+)px\)/.exec(el.style.transform) || [0, 0, 0];
      const tx = +m[1], ty = +m[2]; const r = el.getBoundingClientRect();
      // a grab point that really hits this piece (bbox centre, else a few probes)
      let g = null; for (const [fx, fy] of [[.5, .5], [.4, .4], [.6, .6], [.4, .6], [.6, .4], [.5, .35], [.5, .65], [.35, .5], [.65, .5]]) { const x = r.x + r.width * fx, y = r.y + r.height * fy; if (document.elementFromPoint(x, y) === el) { g = { x, y }; break; } }
      return { id: +el.dataset.piece, tx, ty, k, grab: g, placed: el.classList.contains('is-placed'), d: el.getAttribute('d') };
    });
  });
  const jinfo = p => p.evaluate(() => { const w = document.querySelector('.jigsaw'); return w && { cols: +w.dataset.cols, rows: +w.dataset.rows, placed: +(w.dataset.placed || 0), title: w.querySelector('.jigsaw-title').textContent, status: w.querySelector('[role=status]').textContent, skip: !w.querySelector('.jigsaw-skip').hidden, inView: (() => { const s = w.querySelector('.jigsaw-svg').getBoundingClientRect(); return [...w.querySelectorAll('.jigsaw-piece')].every(e => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }); })(), scrollY, docH: document.documentElement.scrollHeight }; });
  const revealNow = p => p.evaluate(() => { const c = document.querySelector('.reveal-card'); return !!c && +getComputedStyle(c).opacity > 0.5; });
  const revealShown = p => p.waitForFunction(() => { const c = document.querySelector('.reveal-card'); return c && +getComputedStyle(c).opacity > 0.99; }, null, { timeout: 8000 }).then(() => true, () => false);
  async function solve(S, errPx = 4) {
    let moves = 0;
    for (let guard = 0; guard < 200; guard++) {
      const ps = await pieces(S.p);
      const todo = ps.find(q => !q.placed && q.grab);
      if (!todo) break;
      const t = { x: todo.grab.x - todo.tx * todo.k + errPx, y: todo.grab.y - todo.ty * todo.k - errPx };
      await S.drag(todo.grab, t); moves++; await sleep(80);
      if (await S.p.$('.jigsaw.is-solved')) break;
    }
    return moves;
  }

  const ONLY = process.env.ONLY;
  if (!ONLY) {
  // ---------- 3. Anna, normal: neighbours, board snap, lock, complete -> reveal ----------
  const cutsAnna = [];
  {
    const S = await session('Anna');
    const tapAt = Date.now(); await S.tap('.bubble');
    await S.p.waitForSelector('.jigsaw', { timeout: 8000 }).catch(() => {});
    await sleep(500);
    const j0 = await jinfo(S.p); const ps0 = await pieces(S.p);
    cutsAnna.push(ps0.map(q => q.d).join('|'));
    await S.p.screenshot({ path: OUT + '/10-anna-jigsaw-start.png' });
    ok('3a Present tap opens the jigsaw (not the present); title, progress and skip shown; every piece on screen; no page scroll', !!j0 && !(await revealShown(S.p)) && j0.title === 'Put the photo together to open your present' && j0.skip && j0.inView && j0.scrollY === 0 && j0.docH <= 844, JSON.stringify(j0));
    ok('3b Normal: about 35 pieces', j0 && j0.cols * j0.rows >= 30 && j0.cols * j0.rows <= 40, `${j0 && j0.cols} x ${j0 && j0.rows} = ${j0 && j0.cols * j0.rows} pieces (landscape 1200x800 photo)`);

    // neighbour snap in the tray: pick a horizontal pair whose left piece sits leftmost
    const cols = j0.cols;
    const left = ps0.filter(q => q.id % cols < cols - 1 && q.grab).sort((a, b) => a.grab.x - b.grab.x)[0];
    const right = ps0.find(q => q.id === left.id + 1);
    // right piece's translate must become left's translate (+ a small miss of 5 units)
    const tgt = { x: right.grab.x + (left.tx - right.tx + 5) * right.k, y: right.grab.y + (left.ty - right.ty - 5) * right.k };
    await S.drag(right.grab, tgt); await sleep(400);
    const ps1 = await pieces(S.p);
    const L1 = ps1.find(q => q.id === left.id), R1 = ps1.find(q => q.id === right.id);
    await S.p.screenshot({ path: OUT + '/11-anna-neighbours-joined.png' });
    ok('3c Dropped next to its neighbour (5 units off) in the tray: snaps flush and joins it (same offset), not placed on the board', Math.abs(L1.tx - R1.tx) < 0.01 && Math.abs(L1.ty - R1.ty) < 0.01 && !L1.placed && !R1.placed, `left #${left.id} (${L1.tx.toFixed(1)}, ${L1.ty.toFixed(1)}), right #${right.id} (${R1.tx.toFixed(1)}, ${R1.ty.toFixed(1)})`);
    // drag the left one: the group moves together
    const L1g = L1.grab; await S.drag(L1g, { x: L1g.x - 20, y: L1g.y - 25 }); await sleep(400);
    const ps2 = await pieces(S.p); const L2 = ps2.find(q => q.id === left.id), R2 = ps2.find(q => q.id === right.id);
    ok('3d The joined pair moves as one', Math.abs(L2.tx - R2.tx) < 0.01 && Math.abs(L2.ty - R2.ty) < 0.01 && (Math.abs(L2.tx - L1.tx) > 5 || Math.abs(L2.ty - L1.ty) > 5), `after dragging #${left.id}: left (${L2.tx.toFixed(1)}, ${L2.ty.toFixed(1)}), right (${R2.tx.toFixed(1)}, ${R2.ty.toFixed(1)})`);

    // board snap: a far miss stays loose, a near miss snaps
    const q = ps2.find(x => !x.placed && x.grab && x.id !== left.id && x.id !== right.id && Math.abs(x.id - left.id) > cols + 1);
    const home = { x: q.grab.x - q.tx * q.k, y: q.grab.y - q.ty * q.k };
    const cellW = 350 / cols; // board width <= 350 units: 0.6 cell is well outside the 0.3 snap
    await S.drag(q.grab, { x: home.x + 0.6 * cellW * q.k, y: home.y }); await sleep(400);
    const qFar = (await pieces(S.p)).find(x => x.id === q.id);
    await S.drag(qFar.grab, { x: home.x + 0.15 * cellW * q.k, y: home.y - 0.1 * cellW * q.k }); await sleep(500);
    const qNear = (await pieces(S.p)).find(x => x.id === q.id);
    const jn = await jinfo(S.p);
    ok('3e Board: dropped 0.6 piece off its place it stays loose; dropped 0.15 off it snaps exactly into place and the progress counts it', !qFar.placed && Math.hypot(qFar.tx, qFar.ty) > 5 && qNear.placed && Math.abs(qNear.tx) < 0.01 && Math.abs(qNear.ty) < 0.01 && jn.placed >= 1 && /\d+ of \d+ pieces in place/.test(jn.status), `far: placed ${qFar.placed} at (${qFar.tx.toFixed(1)}, ${qFar.ty.toFixed(1)}); near: placed ${qNear.placed} at (${qNear.tx.toFixed(2)}, ${qNear.ty.toFixed(2)}); "${jn.status}"`);
    // locked
    const before = qNear;
    const hit = await S.p.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.dataset?.piece, before.grab);
    if (before.grab) await S.drag(before.grab, { x: before.grab.x + 60, y: before.grab.y + 120 });
    await sleep(300);
    const after = (await pieces(S.p)).find(x => x.id === q.id);
    ok('3f A placed piece is locked: dragging it does not move it', after.placed && after.tx === before.tx && after.ty === before.ty, `touched piece ${hit}; still at (${after.tx}, ${after.ty})`);
    await S.p.screenshot({ path: OUT + '/12-anna-one-placed.png' });

    const moves = await solve(S);
    const solvedAt = Date.now();
    await sleep(250);
    const js = await jinfo(S.p);
    await S.p.screenshot({ path: OUT + '/13-anna-solved.png' });
    await S.p.waitForFunction(() => { const c = document.querySelector('.reveal-card'); return c && +getComputedStyle(c).opacity > 0.99; }, null, { timeout: 8000 }).catch(() => {});
    const revealAfter = Date.now() - solvedAt;
    await sleep(1200);
    const card = await S.p.evaluate(() => ({ text: document.querySelector('.reveal-card')?.innerText.replace(/\s+/g, ' '), photo: (document.querySelector('.reveal-card .photo-slot img')?.naturalWidth || 0) > 0, jigsawGone: !document.querySelector('.jigsaw') }));
    await S.p.screenshot({ path: OUT + '/14-anna-reveal-after-jigsaw.png' });
    ok('3g Completed with touch at 390x844: "Well done!", then the present opens (message + present photo) and the jigsaw closes', js && js.title === 'Well done!' && !js.skip && js.placed === js.cols * js.rows && card.jigsawGone && card.photo && /Ardennes/.test(card.text) && S.errs.length === 0, `${moves} touch drags; ${js && js.status}; reveal fully shown ${revealAfter} ms after the last drop; card "${card.text}"; console errors ${S.errs.join(' | ') || 'none'}`);
    ok('3h One jigsaw request, made when the level loads (before the tap)', S.jreq.length === 1 && S.jreq[0] < tapAt, `${S.jreq.length} request(s), ${tapAt - S.jreq[0]} ms before the tap`);
    // back to the room and tap again: the present opens straight away
    await S.tap('.reveal-card [data-act="close"]'); await sleep(900);
    await S.tap('.bubble'); await sleep(900);
    ok('3i After solving, closing the card and tapping the present again opens the present directly (no second jigsaw)', !(await S.p.$('.jigsaw')) && await revealShown(S.p), `jigsaw shown ${!!(await S.p.$('.jigsaw'))}`);
    await S.ctx.close();
  }
  // seeded: another play of the same recipient gets another cut
  for (let i = 0; i < 2; i++) {
    const S = await session('Anna');
    await S.tap('.bubble'); await S.p.waitForSelector('.jigsaw', { timeout: 8000 }); await sleep(300);
    cutsAnna.push((await pieces(S.p)).map(q => q.d).join('|'));
    if (i === 0) await S.p.screenshot({ path: OUT + '/15-anna-second-play-other-cut.png' });
    await S.ctx.close();
  }
  ok('3j The cut differs per play (3 plays of the same recipient, 3 different piece shapes)', new Set(cutsAnna).size === 3, `${new Set(cutsAnna).size} distinct cuts of 3`);

  // ---------- Bert, easy: 12 pieces, solve ----------
  {
    const S = await session('Bert');
    await S.tap('.bubble'); await S.p.waitForSelector('.jigsaw', { timeout: 8000 }); await sleep(400);
    const j = await jinfo(S.p);
    await S.p.screenshot({ path: OUT + '/16-bert-easy-start.png' });
    ok('3k Easy: about 12 pieces', j.cols * j.rows >= 10 && j.cols * j.rows <= 14 && j.inView, `${j.cols} x ${j.rows} = ${j.cols * j.rows} pieces (portrait 900x1200 photo); all on screen ${j.inView}`);
    const moves = await solve(S);
    await sleep(2600);
    const card = await revealShown(S.p);
    await S.p.screenshot({ path: OUT + '/17-bert-reveal.png' });
    ok('3l Easy jigsaw completed with touch, present opens', card && !(await S.p.$('.jigsaw')) && S.errs.length === 0, `${moves} drags; reveal ${card}`);
    await S.ctx.close();
  }
  }
  // ---------- skip ----------
  {
    const S = await session('Bert');
    await S.tap('.bubble'); await S.p.waitForSelector('.jigsaw', { timeout: 8000 }); await sleep(300);
    await S.tap('.jigsaw-skip'); await sleep(1500);
    const card = await revealShown(S.p);
    await S.p.screenshot({ path: OUT + '/18-skip-opens-present.png' });
    ok('3m "Skip the puzzle" opens the present', card && !(await S.p.$('.jigsaw')), `reveal ${card}`);
    await S.ctx.close();
  }

  // ---------- 4. failed / slow / broken jigsaw photo ----------
  const flow = async (label, shot, opts) => {
    const S = await session('Anna', opts);
    const t0 = Date.now(); const sinceLoad = S.jreq.length ? t0 - S.jreq[0] : null; if (opts.beforeTap) await opts.beforeTap(S);
    await S.tap('.bubble');
    let sawJigsaw = false, sawNote = '';
    const until = Date.now() + 12000;
    while (Date.now() < until) { if (await S.p.$('.jigsaw')) { sawJigsaw = true; break; } const n = await S.p.$eval('.loading-note', e => e.textContent + '@' + getComputedStyle(e).opacity).catch(() => ''); if (n) sawNote = n; if (await revealNow(S.p)) break; await sleep(100); }
    const dt = Date.now() - t0;
    await sleep(1200);
    const card = await revealShown(S.p);
    await S.p.screenshot({ path: OUT + '/' + shot });
    const errs = S.errs.filter(e => !/Failed to load resource|ERR_FAILED/.test(e));
    await S.ctx.close();
    return { sawJigsaw, sawNote, dt, card, errs, reqs: S.jreq.length, sinceLoad };
  };
  { const r = await flow('fail', '20-jigsaw-fetch-fails.png', { jigsaw: rt => rt.abort('failed') });
    ok('4a Jigsaw photo request fails: present tap opens the present directly', !r.sawJigsaw && r.card && r.dt < 2000 && r.errs.length === 0, `no jigsaw ${!r.sawJigsaw}; present after ${r.dt} ms; console ${r.errs.join(' | ') || 'none'}`); }
  { const r = await flow('404', '21-jigsaw-404.png', { jigsaw: rt => rt.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"not_found"}' }) });
    ok('4b Jigsaw photo removed after the level loaded (404): present opens directly', !r.sawJigsaw && r.card && r.dt < 2000, `present after ${r.dt} ms`); }
  { const r = await flow('broken', '22-jigsaw-broken-image.png', { jigsaw: rt => rt.fulfill({ status: 200, contentType: 'image/jpeg', body: Buffer.from('not really a jpeg') }) });
    ok('4c Jigsaw photo that does not decode: present opens directly', !r.sawJigsaw && r.card && r.dt < 2000, `present after ${r.dt} ms`); }
  { let shot = false; const r = await flow('slow', '23-jigsaw-slow-skipped.png', { longFetch: true, jigsaw: async rt => { await sleep(60000).catch(() => {}); return rt.abort('failed').catch(() => {}); }, beforeTap: async () => {} });
    ok('4d Jigsaw photo still loading at the tap and not there within the 6 s wait: loading note, then the present opens without the jigsaw', !r.sawJigsaw && r.card && r.dt < 8000 && /Getting your puzzle ready/.test(r.sawNote), `tap ${r.sinceLoad} ms after the request started; note "${r.sawNote}"; present after ${r.dt} ms (step wait 6000 ms; the request's own 15 s timeout from level load can end it sooner)`); }
  { let release; const held = new Promise(r => (release = r)); const r = await flow('late-ok', '24-jigsaw-slow-arrives.png', { longFetch: true, jigsaw: async rt => { await held; return rt.continue(); }, beforeTap: async () => { setTimeout(release, 1500); } });
    ok('4e Jigsaw photo arriving 1.5 s after the tap: loading note, then the jigsaw shows', r.sawJigsaw && /Getting your puzzle ready/.test(r.sawNote), `photo released 1.5 s after the tap, jigsaw shown ${r.dt} ms after the tap (tap ${r.sinceLoad} ms after the request started); note "${r.sawNote}"`); }
  { const S = await session('Carl');
    await S.tap('.bubble'); await sleep(1500);
    const card = await revealShown(S.p);
    await S.p.screenshot({ path: OUT + '/25-carl-no-jigsaw.png' });
    ok('4f No jigsaw photo: no jigsaw request at all, present tap opens the present as on main', S.jreq.length === 0 && card && !(await S.p.$('.jigsaw')) && !(await S.p.$('.loading-note')) && S.errs.length === 0, `jigsaw requests ${S.jreq.length}; reveal ${card}`);
    await S.ctx.close(); }

  fs.writeFileSync(OUT + '/play-results.json', JSON.stringify(res, null, 1));
  await b.close();
})().catch(e => { console.error(e); fs.writeFileSync(OUT + '/play-results.json', JSON.stringify(res, null, 1)); process.exit(2); });
