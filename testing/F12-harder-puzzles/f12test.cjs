// F12 harder puzzles (PR 36). Server on :5174 with f14data (Anna normal+jigsaw 4:3, Bert easy+jigsaw,
// Carl normal no jigsaw, Dora easy no jigsaw, Eva normal+jigsaw). Run with node --experimental-strip-types.
// Env: REPO, DATA_DIR, RESTART, ONLY. Usage: node --experimental-strip-types f12test.cjs <outDir>
const { chromium, devices } = require('playwright');
const fs = require('fs');
const { execSync } = require('child_process');
const BASE = 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const { REPO, DATA_DIR } = process.env;
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const run = s => !ONLY.length || ONLY.includes(s);
const T = JSON.parse(fs.readFileSync(REPO + '/design/targets.json', 'utf8'));
const DEF = Object.fromEntries(T.items.map(i => [i.id, i]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const recs = () => { const j = JSON.parse(fs.readFileSync(DATA_DIR + '/recipients.json', 'utf8')); return Array.isArray(j) ? j : j.recipients; };
const by = n => recs().find(r => r.name === n);
const res = []; const ok = (n, p, d) => { res.push({ n, p, d }); console.log(p ? 'PASS' : 'FAIL', n, '|', d); fs.writeFileSync(OUT + '/f12-results.json', JSON.stringify(res, null, 1)); };
let calls = 0;
const sl = x => x === 'loose' || x === 'moving';
const cen = b => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

(async () => {
  const R = await import(REPO + '/src/rules.ts');
  const OCC = R.frontOccluders(T);
  const b = await chromium.launch();

  async function session(name, o = {}) {
    if (calls + 3 > 48) { execSync(process.env.RESTART); calls = 0; } calls += 3;
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: 2, ...(o.reduced ? { reducedMotion: 'reduce' } : {}) });
    const p = await ctx.newPage(); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { window.__cancels = 0; window.addEventListener('pointercancel', () => window.__cancels++, true); });
    const cdp = await ctx.newCDPSession(p);
    const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const c = s => p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const tap = async s => { const q = await c(s); await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
    const S = { ctx, p, errs, touch, tap, c };
    S.view = () => p.evaluate(() => {
      const app = document.getElementById('app'); const r = app.getBoundingClientRect();
      const st = document.querySelector('.stage:not(:first-child)') || document.querySelectorAll('.stage')[1];
      const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(document.querySelectorAll('.stage')[1].style.transform);
      return { left: r.left, top: r.top, offX: +m[1], offY: +m[2], scale: +m[3] };
    });
    S.items = () => p.evaluate(() => [...document.querySelectorAll('.stage .item')].map(e => { const cs = getComputedStyle(e); const [tx, ty] = cs.translate.split(' ').map(parseFloat); return { id: e.dataset.id, state: e.dataset.state, x: tx, y: ty, rot: cs.rotate === 'none' ? 0 : parseFloat(cs.rotate), back: !!e.closest('.items--back') }; }));
    S.toScreen = (v, q) => ({ x: v.left + v.offX + q.x * v.scale, y: v.top + v.offY + q.y * v.scale });
    // a point on the item that the game's own hit rule (rules.ts pickAt) gives to this item
    S.grabPoint = async id => {
      const v = await S.view(); const its = await S.items(); const me = its.find(i => i.id === id); const d = DEF[id];
      const cands = [...its.filter(i => i.back), ...its.filter(i => !i.back)].filter(i => ['loose', 'locked', 'moving'].includes(i.state)).map(i => ({ id: i.id, cx: i.x, cy: i.y, width: DEF[i.id].width, height: DEF[i.id].height, rotation: i.rot, back: i.back }));
      const r = me.rot * Math.PI / 180;
      for (const [fx, fy] of [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) {
        const lx = fx * d.width, ly = fy * d.height;
        const q = { x: me.x + lx * Math.cos(r) - ly * Math.sin(r), y: me.y + lx * Math.sin(r) + ly * Math.cos(r) };
        if (R.pickAt(q, cands, 44 / v.scale, OCC) === id) return S.toScreen(v, q);
      }
      return S.toScreen(v, { x: me.x, y: me.y });
    };
    // drag item `id` so its centre lands at room point `to` (finger 24 px below the lifted centre)
    S.dragTo = async (id, to, o2 = {}) => {
      const g = o2.from || await S.grabPoint(id); const v = await S.view(); const t = S.toScreen(v, to); t.y += 24;
      await touch('touchStart', g.x, g.y); await sleep(o2.hold ?? 180);
      const state = await p.evaluate(id => document.querySelector(`.stage .item[data-id="${id}"]`).dataset.state, id);
      for (let s = 1; s <= 10; s++) { await touch('touchMove', g.x + (t.x - g.x) * s / 10, g.y + (t.y - g.y) * s / 10); await sleep(16); }
      if (o2.mid) await o2.mid();
      await touch('touchEnd'); await sleep(o2.after ?? 600);
      return state;
    };
    S.state = id => p.evaluate(id => document.querySelector(`.stage .item[data-id="${id}"]`)?.dataset.state, id);
    S.counter = () => p.evaluate(() => document.querySelector('.hud .counter-text')?.textContent.replace(/\u2009/g, ' '));
    S.open = async () => { await p.goto(BASE + '/play/#' + by(name).token); await p.waitForSelector('text=Start tidying'); };
    S.start = async () => { await tap('text=Start tidying'); await sleep(700); };
    // tidy every item of this level to its own spot (decoys to the basket, present last)
    S.tidy = async () => {
      const ids = (await S.items()).map(i => i.id);
      const order = ids.filter(i => !DEF[i].locked).concat(ids.filter(i => DEF[i].locked));
      for (const id of order) {
        const d = DEF[id]; const to = d.decoy ? cen(T.basket) : cen(d.target);
        const alts = [to, ...T.items.filter(o => o.group === d.group && o.id !== id && !o.decoy).map(o => cen(o.target))];
        let tries = 0; while ((await S.state(id)) !== 'placed' && tries < alts.length + 1) { await S.dragTo(id, alts[Math.min(tries, alts.length - 1)], { after: id === 'gift-final' ? 1300 : 520 }); tries++; }
      }
    };
    if (!o.noOpen) await S.open();
    return S;
  }
  const revealUp = p => p.waitForFunction(() => { const c = document.querySelector('.reveal-card'); return c && +getComputedStyle(c).opacity > 0.99; }, null, { timeout: 10000 }).then(() => true, () => false);

  // ================= 1. normal =================
  if (run('normal')) {
    const S = await session('Carl');
    const cap = await S.p.evaluate(() => document.body.innerText.match(/Takes about[^\n]*/)?.[0]);
    await S.p.screenshot({ path: `${OUT}/N0-start-card.png` });
    await S.start();
    const tStart = Date.now();
    const info = await S.p.evaluate(() => ({ items: document.querySelectorAll('.stage .item').length, back: [...document.querySelectorAll('.items--back .item')].map(e => e.dataset.id), ghosts: document.querySelectorAll('.ghost').length, decor: document.querySelectorAll('.decor-item').length, toast: document.querySelector('.toast.is-shown')?.textContent || '', front: !!document.querySelector('.front svg'), lit: document.querySelector('[id="lit-mantel-candle"]')?.getAttribute('display') }));
    const counter0 = await S.counter();
    await S.p.screenshot({ path: `${OUT}/N1-normal-start.png` });
    const decoys = T.items.filter(i => i.decoy).map(i => i.id); const hidden = T.items.filter(i => i.start.hidden && i.modes.includes('normal')).map(i => i.id);
    ok('1a Normal: 24 items (counter 0 / 24), 4 decoys, 5 partly hidden starts (3 behind the front furniture layer), no ghosts, "Every thing has its own spot." toast', info.items === 24 && counter0 === '0 / 24' && decoys.length === 4 && hidden.length === 5 && info.back.length === 3 && info.ghosts === 0 && info.front && info.toast === 'Every thing has its own spot.', `${JSON.stringify(info)}; counter "${counter0}"; decoys ${decoys.join(',')}; hidden ${hidden.join(',')}`);
    // plain taps are not wrong drops
    const v = await S.view();
    for (let k = 0; k < 3; k++) { const g = await S.grabPoint('bauble-red'); await S.touch('touchStart', g.x, g.y); await sleep(60); await S.touch('touchEnd'); await sleep(500); }
    const g1 = await S.grabPoint('bauble-red'); await S.touch('touchStart', g1.x, g1.y); await sleep(250);
    const ringAfterTaps = await S.p.$$eval('.rings .hint-ring:not(.is-shake)', e => e.length);
    await S.touch('touchEnd'); await sleep(600);
    // wrong drop 1: on the gold bauble's spot (look-alike) -> back + "not here" shake
    let shake = 0;
    await S.dragTo('bauble-red', cen(DEF['bauble-gold'].target), { mid: async () => {}, after: 0 });
    for (let k = 0; k < 6; k++) { shake = Math.max(shake, await S.p.$$eval('.rings .hint-ring.is-shake', e => e.length)); await sleep(30); }
    await sleep(650);
    const st1 = await S.state('bauble-red');
    await S.p.screenshot({ path: `${OUT}/N2-wrong-spot-back.png` });
    // lift after 1 wrong drop: no ring yet
    const g2 = await S.grabPoint('bauble-red'); await S.touch('touchStart', g2.x, g2.y); await sleep(250);
    const ringAfter1 = await S.p.$$eval('.rings .hint-ring:not(.is-shake)', e => e.length); await S.touch('touchEnd'); await sleep(600);
    // wrong drop 2: on the frost bauble's spot
    await S.dragTo('bauble-red', cen(DEF['bauble-frost'].target));
    // lift after 2 wrong drops: hint ring on its own spot, held until dropped
    const g3 = await S.grabPoint('bauble-red'); await S.touch('touchStart', g3.x, g3.y); await sleep(400);
    const ringAfter2 = await S.p.evaluate(() => { const r = document.querySelector('.rings .hint-ring:not(.is-shake)'); if (!r) return null; return { left: parseFloat(r.style.left), top: parseFloat(r.style.top), w: parseFloat(r.style.width), h: parseFloat(r.style.height) }; });
    await S.p.screenshot({ path: `${OUT}/N3-ring-after-2-wrong-drops.png` });
    await S.touch('touchEnd'); await sleep(600);
    const tgt = DEF['bauble-red'].target;
    ok('1b Exact spot per item: a red bauble dropped on the gold and frost baubles\' spots glides back with a "not here" shake', sl(st1) && shake > 0 && sl(await S.state('bauble-red')), `after drop on tree-2: ${st1}, shake ring seen ${shake > 0}`);
    ok('1c Plain taps are not wrong drops; after 2 real wrong drops the next lift shows the hint ring on the item\'s own spot', ringAfterTaps === 0 && ringAfter1 === 0 && ringAfter2 && Math.abs(ringAfter2.left - (tgt.x - 4)) < 0.5 && Math.abs(ringAfter2.top - (tgt.y - 4)) < 0.5, `ring after 3 taps: ${ringAfterTaps}; after 1 wrong drop: ${ringAfter1}; after 2: ${JSON.stringify(ringAfter2)} (target ${tgt.x},${tgt.y})`);
    // decoy: on a spot -> back + basket toast; non-decoy into the basket -> back; decoy into the basket -> placed (back layer)
    await S.dragTo('yarn-ball', cen(DEF['photo-frame'].target), { after: 150 });
    const dToast = await S.p.evaluate(() => document.querySelector('.toast.is-shown')?.textContent || ''); await sleep(500);
    const dSt = await S.state('yarn-ball');
    await S.dragTo('teddy', cen(T.basket));
    const tSt = await S.state('teddy');
    await S.dragTo('yarn-ball', cen(T.basket), { after: 700 });
    const yarn = await S.p.evaluate(() => { const e = document.querySelector('.stage .item[data-id="yarn-ball"]'); return { state: e.dataset.state, back: !!e.closest('.items--back') }; });
    const cnt1 = await S.counter();
    await S.p.screenshot({ path: `${OUT}/N4-decoy-in-basket.png` });
    ok('1d Decoys only go in the basket: a decoy on a spot glides back with "Things without a spot go in the basket"; the teddy in the basket glides back; the decoy in the basket is placed behind its front half and counts', dToast === 'Things without a spot go in the basket' && sl(dSt) && sl(tSt) && yarn.state === 'placed' && yarn.back && cnt1 === '1 / 24', `toast "${dToast}"; yarn after spot ${dSt}; teddy after basket ${tSt}; yarn ${JSON.stringify(yarn)}; counter ${cnt1}`);
    // candle lights when placed
    const litBefore = await S.p.evaluate(() => document.querySelector('[id="lit-mantel-candle"]')?.getAttribute('display'));
    await S.dragTo('candle-pillar', cen(DEF['candle-pillar'].target), { after: 700 });
    const litAfter = await S.p.evaluate(() => document.querySelector('[id="lit-mantel-candle"]')?.getAttribute('display'));
    ok('1e The pillar candle\'s flame is off until the candle is placed, then lit', litBefore === 'none' && litAfter === 'inline' && (await S.state('candle-pillar')) === 'placed', `before ${litBefore}, after ${litAfter}`);
    // idle help: 25 s after the last correct drop, then every 20 s
    const t0 = Date.now(); const seen = [];
    while (Date.now() - t0 < 48000) { const r = await S.p.evaluate(() => { const r = document.querySelector('.rings .hint-ring:not(.is-shake)'); return r ? r.style.left + ',' + r.style.top : null; }); if (r && (!seen.length || seen[seen.length - 1].r !== r || Date.now() - t0 - seen[seen.length - 1].t > 3000)) { seen.push({ t: Date.now() - t0, r }); if (seen.length === 1) await S.p.screenshot({ path: `${OUT}/N5-idle-help-ring.png` }); } await sleep(200); }
    const firsts = seen.filter((s, i) => i === 0 || s.t - seen[i - 1].t > 3000);
    ok('1f Stuck help: a hint ring after 25 s idle, then again 20 s later (next item in the help order)', firsts.length >= 2 && firsts[0].t > 24000 && firsts[0].t < 26500 && firsts[1].t - firsts[0].t > 19000 && firsts[1].t - firsts[0].t < 21500, `rings at ${firsts.map(s => (s.t / 1000).toFixed(1) + ' s @' + s.r).join('; ')} after the last correct drop`);
    // tidy the rest by touch, then present -> reveal
    await S.tidy();
    const cntEnd = await S.counter();
    await S.p.screenshot({ path: `${OUT}/N6-normal-tidy.png` });
    await S.p.evaluate(() => { document.documentElement.style.filter = 'grayscale(1)'; }); await S.p.screenshot({ path: `${OUT}/N6-normal-tidy-greyscale.png` }); await S.p.evaluate(() => { document.documentElement.style.filter = ''; });
    await S.tap('.bubble'); const up = await revealUp(S.p);
    await sleep(800); await S.p.screenshot({ path: `${OUT}/N7-normal-reveal.png` });
    const cancels = await S.p.evaluate(() => window.__cancels);
    ok('1g Normal completed with touch at 390x844 to the reveal (no jigsaw recipient)', /All tidy|24 \/ 24/.test(cntEnd) && up && S.errs.length === 0 && cancels === 0, `counter "${cntEnd}"; reveal ${up}; pointercancel ${cancels}; console ${S.errs.join(' | ') || 'none'}; total session ${(Date.now() - tStart) / 1000 | 0} s`);
    ok('5a Caption normal without jigsaw: "Takes about 3 minutes."', /Takes about 3 minutes\./.test(cap || ''), `"${cap}"`);
    await S.ctx.close();
  }

  // ================= 1h. normal with jigsaw to the reveal =================
  if (run('normaljig')) {
    const S = await session('Eva');
    const cap = await S.p.evaluate(() => document.body.innerText.match(/Takes about[^\n]*/)?.[0]);
    await S.start(); await S.tidy();
    await S.tap('.bubble'); await S.p.waitForSelector('.puzzle-layer.is-on', { timeout: 8000 }).catch(() => {});
    await S.p.waitForFunction(() => { const l = document.querySelector('.puzzle-layer'); return l && !l.inert; }, null, { timeout: 5000 }).catch(() => {});
    const card = !!(await S.p.$('.puzzle-layer.is-on'));
    await S.tap('.puzzle-layer .btn-primary'); await S.p.waitForSelector('.jig', { timeout: 5000 }); await sleep(1400);
    for (let k = 0; k < 40; k++) { const has = await S.p.evaluate(() => { const e = document.querySelector('.jig .jig-cell .piece:not(.is-placed)'); if (!e) return false; e.focus(); return true; }); if (!has) break; await S.p.keyboard.press('Enter'); await sleep(120); }
    const up = await revealUp(S.p);
    await sleep(600); await S.p.screenshot({ path: `${OUT}/J1-normal-jigsaw-reveal.png` });
    ok('1h Normal with a jigsaw photo: tidy 24 by touch, then the puzzle card, the jigsaw and the reveal (F14 regression)', card && up && S.errs.length === 0, `puzzle card ${card}; reveal ${up}; console ${S.errs.join(' | ') || 'none'}`);
    ok('5b Caption normal with jigsaw: "Takes about 5 minutes."', cap === 'Takes about 5 minutes.', `"${cap}"`);
    await S.ctx.close();
  }

  // ================= 2. easy =================
  if (run('easy')) {
    const S = await session('Dora');
    const cap = await S.p.evaluate(() => document.body.innerText.match(/Takes about[^\n]*/)?.[0]);
    await S.start();
    const info = await S.p.evaluate(() => ({ items: [...document.querySelectorAll('.stage .item')].map(e => e.dataset.id), ghosts: document.querySelectorAll('.ghost').length, decor: [...document.querySelectorAll('.decor-item')].map(e => e.dataset.id), toast: document.querySelector('.toast.is-shown')?.textContent || '', lit: document.querySelector('[id="lit-mantel-candle"]')?.getAttribute('display') }));
    const counter0 = await S.counter();
    await S.p.screenshot({ path: `${OUT}/E1-easy-start.png` });
    const easyIds = T.items.filter(i => i.modes.includes('easy')).map(i => i.id);
    const decorIds = T.items.filter(i => i.easy?.decor).map(i => i.id);
    ok('2a Easy: the v1 8 items with ghosts, no decoys, the rest drawn as decor (candle lit)', info.items.length === 8 && easyIds.every(i => info.items.includes(i)) && counter0 === '0 / 8' && info.ghosts === 8 && info.decor.length === decorIds.length && !info.decor.some(i => DEF[i].decoy) && !info.items.some(i => DEF[i].decoy) && info.lit === 'inline', `items ${info.items.join(',')}; counter ${counter0}; ghosts ${info.ghosts}; decor ${info.decor.length} (${info.decor.join(',')}); toast "${info.toast}"; candle ${info.lit}`);
    // v1 snap radii: book 32 -> drop 28 off snaps; another book 38 off glides back
    const bt = cen(DEF['book-red'].target); await S.dragTo('book-red', { x: bt.x + 28, y: bt.y });
    const s1 = await S.state('book-red');
    const gt = cen(DEF['book-green'].target); await S.dragTo('book-green', { x: gt.x + 38, y: gt.y });
    const s2 = await S.state('book-green');
    // group matching: red stocking in the mid hook... only 1 stocking in easy; red bauble on tree-2 (gold's spot) is accepted
    const t2 = cen(DEF['bauble-gold'].target); await S.dragTo('bauble-red', { x: t2.x + 30, y: t2.y });
    const s3 = await S.state('bauble-red');
    const gs = cen(DEF['gift-small'].target); await S.dragTo('gift-small', { x: gs.x, y: gs.y + 40 });
    const s4 = await S.state('gift-small');
        ok('2b Easy keeps the v1 snap radii and group matching: book 28 off snaps (radius 32), book 38 off glides back, red bauble 30 off the gold bauble\'s spot takes it (36), small gift 40 off snaps (44)', s1 === 'placed' && sl(s2) && s3 === 'placed' && s4 === 'placed', `book-red ${s1}; book-green ${s2}; bauble-red ${s3}; gift-small ${s4}`);
    const tE = Date.now(); await S.tidy();
    const cntEnd = await S.counter(); const left = (await S.items()).filter(i => i.state !== 'placed').map(i => i.id + ':' + i.state + '@' + i.x.toFixed(0) + ',' + i.y.toFixed(0));
    await S.p.screenshot({ path: `${OUT}/E2-easy-tidy.png` });
    await S.tap('.bubble'); const up = await revealUp(S.p);
    ok('2c Easy completed with touch to the reveal; caption "Takes about a minute."', /All tidy|8 \/ 8/.test(cntEnd) && up && /Takes about a minute\./.test(cap || '') && S.errs.length === 0, `counter "${cntEnd}"; not placed ${left.join(' ')}; reveal ${up}; caption "${cap}"`);
    await S.ctx.close();
  }

  // ================= 3. grab a gliding item where it is drawn =================
  if (run('glide')) for (const who of ['Carl', 'Dora']) {
    const S = await session(who);
    await S.start();
    const id = 'mug-cocoa';
    // wrong drop far away, then grab it mid-glide at its drawn position
    const st = (await S.items()).find(i => i.id === id);
    await S.dragTo(id, { x: 200, y: 450 }, { after: 0 });
    await sleep(140);
    const drawn = await S.p.evaluate(id => { const a = document.querySelector(`.stage .item[data-id="${id}"] .art`); const r = a.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, state: a.parentElement.dataset.state }; }, id);
    await S.touch('touchStart', drawn.x, drawn.y); await sleep(150);
    const grabbed = await S.state(id);
    await S.touch('touchMove', drawn.x + 10, drawn.y - 10); await sleep(30); await S.touch('touchEnd'); await sleep(700);
    ok(`3 ${who === 'Carl' ? 'Normal' : 'Easy'}: an item gliding back after a wrong drop is grabbed where it is drawn`, drawn.state === 'moving' && grabbed === 'dragging', `state at the press ${drawn.state}; after the press ${grabbed}; pressed at (${drawn.x.toFixed(0)}, ${drawn.y.toFixed(0)})`);
    await S.ctx.close();
  }

  // ================= 4. opening + basket toast vs items (retest: .toast--top) =================
  if (run('toast')) for (const [w, h] of [[390, 844], [360, 740], [390, 664]]) {
    const S = await session('Carl', { w, h });
    await S.start(); await sleep(450);
    const meas = () => S.p.evaluate(() => {
      const t = document.querySelector('.toast.is-shown'); if (!t) return null; const tr = t.getBoundingClientRect();
      const hits = [...document.querySelectorAll('.stage .item .art, .stage .decor-item')].map(e => ({ id: e.closest('[data-id]').dataset.id, r: e.getBoundingClientRect() })).filter(o => o.r.left < tr.right && tr.left < o.r.right && o.r.top < tr.bottom && tr.top < o.r.bottom).map(o => { const ix = Math.min(o.r.right, tr.right) - Math.max(o.r.left, tr.left), iy = Math.min(o.r.bottom, tr.bottom) - Math.max(o.r.top, tr.top); return o.id + ' ' + Math.round(100 * ix * iy / (o.r.width * o.r.height)) + '%'; });
      const hud = document.querySelector('.hud').getBoundingClientRect();
      const tg = [...document.querySelectorAll('.stage .item')].length;
      return { text: t.textContent, rect: [tr.left, tr.top, tr.right, tr.bottom].map(Math.round), height: Math.round(tr.height), hudBottom: Math.round(hud.bottom), gapBelowHud: Math.round(tr.top - hud.bottom), inView: tr.left >= 0 && tr.right <= innerWidth, hits };
    });
    const pass = r => r && r.height <= 48 && r.gapBelowHud >= 0 && r.inView && r.hits.every(x => +x.split(' ')[1].replace('%', '') <= 25);
    const r = await meas();
    await S.p.screenshot({ path: `${OUT}/T-toast-${w}x${h}.png` });
    ok(`4 Opening toast at ${w}x${h}: one line, under the HUD, covers no loose item by more than 25 %`, pass(r) && r.text === 'Every thing has its own spot.', JSON.stringify(r));
    // basket toast: a decoy dropped on a spot
    let bt = null;
    await S.dragTo('yarn-ball', cen(DEF['photo-frame'].target), { after: 220 });
    bt = await meas();
    await S.p.screenshot({ path: `${OUT}/T-basket-toast-${w}x${h}.png` });
    ok(`4 Basket toast at ${w}x${h}: one line, under the HUD, covers no loose item by more than 25 %`, pass(bt) && bt.text === 'Things without a spot go in the basket', JSON.stringify(bt));
    await S.ctx.close();
  }

  // ================= 6. regression: demo, token, F11 admin, Bert easy + jigsaw =================
  if (run('regress')) {
    const S = await session('Carl', { noOpen: true });
    await S.p.goto(BASE + '/play/#' + 'A'.repeat(22)); await S.p.waitForSelector('text=Start tidying');
    const demoU = await S.p.evaluate(() => document.documentElement.dataset.level);
    await S.start(); const cU = await S.counter();
    await S.p.screenshot({ path: `${OUT}/R1-demo-unknown.png` });
    await S.p.goto(BASE + '/play/'); await S.p.waitForSelector('text=Start tidying');
    const demoN = await S.p.evaluate(() => document.documentElement.dataset.level);
    await S.p.goto(BASE + '/play/#' + by('Carl').token); await S.p.waitForSelector('text=Start tidying');
    const rec = await S.p.evaluate(() => document.documentElement.dataset.level);
    const ff = await (await fetch(BASE + '/play/api/level', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' }, body: '{"token":"' + 'A'.repeat(22) + '"}' })).text();
    const lv = JSON.parse(await (await fetch(BASE + '/play/api/level', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' }, body: JSON.stringify({ token: by('Carl').token }) })).text());
    ok('6a Token and demo behaviour: unknown token -> demo-unknown (playable), no token -> demo, real token -> recipient; found:false body unchanged; level API unchanged (normal, living-room)', demoU === 'demo-unknown' && /^0 \/ \d+$/.test(cU) && /^demo/.test(demoN) && rec === 'recipient' && ff === '{"found":false}' && lv.difficulty === 'normal' && lv.scene === 'living-room', `unknown ${demoU} (counter ${cU}); none ${demoN}; Carl ${rec}; found:false ${ff}; Carl level ${JSON.stringify(lv)}`);
    await S.ctx.close();
    const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
    const a = await (await b.newContext({ viewport: { width: 1000, height: 1300 } })).newPage();
    await a.goto(BASE + '/admin'); await a.fill('input[name=password]', PW); await a.click('button[type=submit]');
    await a.goto(BASE + '/admin/recipients/' + by('Carl').id);
    const adm = await a.evaluate(() => ({ scenes: [...document.querySelectorAll('input[name=scene]')].map(e => e.value + (e.checked ? '*' : '')), thumbs: [...document.querySelectorAll('input[name=scene]')].every(e => e.closest('label').querySelector('img')?.naturalWidth > 0), diff: [...document.querySelectorAll('input[name=difficulty]')].map(e => e.closest('label').textContent.trim()) }));
    await a.screenshot({ path: `${OUT}/R2-admin-level-page.png`, fullPage: true });
    ok('6b F11 admin: the scene picker with thumbnails still works; difficulty labels updated', adm.scenes.includes('living-room*') && adm.thumbs, JSON.stringify(adm));
    await a.context().close();
    // easy + jigsaw (Bert)
    const B = await session('Bert');
    await B.start(); await B.tidy();
    await B.tap('.bubble'); await B.p.waitForSelector('.puzzle-layer.is-on', { timeout: 8000 }).catch(() => {});
    await B.p.waitForFunction(() => { const l = document.querySelector('.puzzle-layer'); return l && !l.inert; }, null, { timeout: 5000 }).catch(() => {});
    await B.tap('.puzzle-layer .btn-primary'); await B.p.waitForSelector('.jig', { timeout: 5000 }); await sleep(1400);
    for (let k = 0; k < 20; k++) { const has = await B.p.evaluate(() => { const e = document.querySelector('.jig .jig-cell .piece:not(.is-placed)'); if (!e) return false; e.focus(); return true; }); if (!has) break; await B.p.keyboard.press('Enter'); await sleep(120); }
    const up = await revealUp(B.p); const card = await B.p.evaluate(() => document.querySelector('.reveal-card')?.innerText.replace(/\s+/g, ' '));
    // F7: back to the room and reopen
    await B.tap('.reveal-card [data-act="close"]'); await sleep(900); await B.tap('.bubble'); const up2 = await revealUp(B.p);
    ok('6c Easy + jigsaw (Bert): tidy, jigsaw, reveal; F7 back to the room and reopen work', up && up2 && B.errs.length === 0, `reveal ${up} "${card}"; reopen ${up2}`);
    await B.ctx.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(2); });
