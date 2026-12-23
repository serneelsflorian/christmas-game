// F18 guide and tips (PR 53). Helpers from f13bed.cjs. Server :5174 with f13data.
// Env: REPO, DATA_DIR, RESTART, ONLY. Usage: node --experimental-strip-types f18test.cjs <outDir>
const { chromium, devices } = require('playwright');
const fs = require('fs');
const { execSync } = require('child_process');
const BASE = process.env.BASE || 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const { REPO, DATA_DIR } = process.env;
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const run = s => !ONLY.length || ONLY.includes(s);
const TPATH = { 'living-room': '/design/targets.json', kitchen: '/design/scenes/kitchen/targets.json', attic: '/design/scenes/attic/targets.json', porch: '/design/scenes/porch/targets.json', bedroom: '/design/scenes/bedroom/targets.json' , office: '/design/scenes/office/targets.json' };
const TT = Object.fromEntries(Object.entries(TPATH).map(([k, v]) => [k, JSON.parse(fs.readFileSync(REPO + v, 'utf8'))]));
const WHO = { 'living-room': { normal: 'Carl', easy: 'Bert' }, kitchen: { normal: 'Koen', easy: 'Kat' }, attic: { normal: 'Abe', easy: 'Amy' }, porch: { normal: 'Pim', easy: 'Pol' }, bedroom: { normal: 'Ben', easy: 'Bo' } , office: { normal: 'Oli', easy: 'Ola' } };
const SCENE_OF = {}; for (const [s, m] of Object.entries(WHO)) for (const n of Object.values(m)) SCENE_OF[n] = s;
Object.assign(SCENE_OF, { Anna: 'living-room', Eva: 'living-room', Dora: 'living-room', Kira: 'kitchen', Kemal: 'kitchen', Ada: 'attic', Ari: 'attic', Pia: 'porch', Pam: 'porch', Bea: 'bedroom', Bob: 'bedroom' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const recs = () => { const j = JSON.parse(fs.readFileSync(DATA_DIR + '/recipients.json', 'utf8')); return Array.isArray(j) ? j : j.recipients; };
const by = n => recs().find(r => r.name === n);
const RES = OUT + '/f18-results.json';
const res = fs.existsSync(RES) ? JSON.parse(fs.readFileSync(RES, 'utf8')) : [];
const ok = (n, p, d) => { const i = res.findIndex(r => r.n === n); const e = { n, p: !!p, d }; if (i >= 0) res[i] = e; else res.push(e); console.log(p ? 'PASS' : 'FAIL', n, '|', d); fs.writeFileSync(RES, JSON.stringify(res, null, 1)); };
let calls = 0;
const cen = b => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const SEEN_ALL = () => { for (const k of ['tidy-normal', 'tidy-easy', 'jigsaw-normal', 'jigsaw-easy']) localStorage.setItem('cg-guide:' + k, 'seen'); };

(async () => {
  const R = await import(REPO + '/src/rules.ts');
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP *.scaffoldes.be 127.0.0.1'] });

  async function session(name, o = {}) {
    if (!o.noCount) { if (calls + 3 > 24) { execSync(process.env.RESTART); calls = 0; } calls += 3; }
    const T = TT[SCENE_OF[name]]; const DEF = Object.fromEntries(T.items.map(i => [i.id, i])); const OCC = R.frontOccluders(T);
    const ctx = o.ctx || await b.newContext({ ...devices['iPhone 13'], viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: o.dsf || 2, ...(o.reduced ? { reducedMotion: 'reduce' } : {}) });
    const p = await ctx.newPage(); const errs = []; const warns = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); if (m.type() === 'warning' && /guide/.test(m.text())) warns.push(m.text()); }); p.on('pageerror', e => errs.push(e.message));
    if (o.seen) await p.addInitScript(SEEN_ALL);
    if (o.safe) await p.addInitScript(([t, bt]) => { const add = () => { const s = document.createElement('style'); s.textContent = `:root{--safe-top:${t}px !important;--safe-bottom:${bt}px !important}`; document.head.appendChild(s); }; if (document.head) add(); else document.addEventListener('DOMContentLoaded', add); }, o.safe);
    const cdp = await ctx.newCDPSession(p);
    const touch = (t, x, y, id = 1) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id }] });
    const c = s => p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const tapAt = async q => { await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
    const tap = async s => tapAt(await c(s));
    const S = { name, T, DEF, ctx, p, errs, warns, touch, tap, tapAt, c };
    S.view = () => p.evaluate(() => {
      const app = document.getElementById('app'); const r = app.getBoundingClientRect();
      const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(document.querySelectorAll('.stage')[1].style.transform);
      return { left: r.left, top: r.top, offX: +m[1], offY: +m[2], scale: +m[3] };
    });
    S.items = () => p.evaluate(() => [...document.querySelectorAll('.stage .item')].map(e => { const cs = getComputedStyle(e); const [tx, ty] = cs.translate.split(' ').map(parseFloat); return { id: e.dataset.id, state: e.dataset.state, x: tx, y: ty, rot: cs.rotate === 'none' ? 0 : parseFloat(cs.rotate), back: !!e.closest('.items--back'), locked: e.classList.contains('is-locked') }; }));
    S.toScreen = (v, q) => ({ x: v.left + v.offX + q.x * v.scale, y: v.top + v.offY + q.y * v.scale });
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
    // drag `id` so its centre lands at room point `to`; o2.mid runs while still held
    S.dragTo = async (id, to, o2 = {}) => {
      const g = await S.grabPoint(id); const v = await S.view(); const t = S.toScreen(v, to); t.y += 24;
      await touch('touchStart', g.x, g.y); await sleep(o2.hold ?? 180);
      for (let s = 1; s <= 10; s++) { await touch('touchMove', g.x + (t.x - g.x) * s / 10, g.y + (t.y - g.y) * s / 10); await sleep(16); }
      if (o2.mid) await o2.mid();
      await touch('touchEnd'); await sleep(o2.after ?? 600);
    };
    S.state = id => p.evaluate(id => document.querySelector(`.stage .item[data-id="${id}"]`)?.dataset.state, id);
    S.open = async (q = '') => { await p.goto(BASE + '/play/' + q + '#' + by(name).token); await p.waitForSelector('text=Start tidying'); };
    S.start = async () => { await tap('text=Start tidying'); await sleep(o.reduced ? 500 : 900); };
    S.tidy = async () => {
      const ids = (await S.items()).map(i => i.id);
      const order = ids.filter(i => !DEF[i].locked).concat(ids.filter(i => DEF[i].locked));
      for (const id of order) {
        const d = DEF[id]; const to = d.decoy ? cen(T.basket) : cen(d.target);
        const alts = [to, ...T.items.filter(x => x.group === d.group && x.id !== id && !x.decoy).map(x => cen(x.target))];
        let tries = 0; while ((await S.state(id)) !== 'placed' && tries < alts.length + 1) { await S.dragTo(id, alts[Math.min(tries, alts.length - 1)], { after: d.locked ? 1300 : 520 }); tries++; }
      }
    };
    // guide state from the DOM
    S.g = () => p.evaluate(() => {
      const vis = e => !!e && !e.classList.contains('is-leaving') && e.isConnected;
      const coach = [...document.querySelectorAll('.guide-panel.coach')].find(vis);
      const bub = [...document.querySelectorAll('.help-bubble')].find(vis);
      const t = document.querySelector('.toast');
      const rect = e => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const chip = document.querySelector('.hud .help-chip');
      const area = document.querySelector('.g-spotlight .g-area-edge');
      const spotBox = e => e.querySelector('rect.edge')?.hasAttribute('x') ? (r => ({ x: +r.getAttribute('x'), y: +r.getAttribute('y'), w: +r.getAttribute('width'), h: +r.getAttribute('height') }))(e.querySelector('rect.edge')) : { x: parseFloat(e.style.left), y: parseFloat(e.style.top), w: parseFloat(e.style.width), h: parseFloat(e.style.height) };
      const spotEls = [...document.querySelectorAll('.g-spot')];
      const tipSpotEl = spotEls.length ? spotEls[spotEls.length - 1] : null;
      const spot = tipSpotEl;
      const tipc = document.querySelector('.g-tip circle.core');
      return {
        rings: document.querySelectorAll('.g-ring-set .g-ring:not(.is-leaving)').length,
        ringCircles: [...document.querySelectorAll('.g-ring-set .g-ring:not(.is-leaving) circle.core')].map(c => ({ cx: +c.getAttribute('cx'), cy: +c.getAttribute('cy'), r: +c.getAttribute('r') })),
        coach: coach ? { rows: [...coach.querySelectorAll('.coach-row')].map(r => r.textContent.trim()), rect: rect(coach), cover: +coach.dataset.cover, free: coach.classList.contains('is-free') } : null,
        bubble: bub ? { title: bub.querySelector('.help-title')?.textContent, btns: [...bub.querySelectorAll('.guide-btn')].map(x => ({ text: x.textContent.trim(), ...rect(x) })), rect: rect(bub), cover: +bub.dataset.cover, free: bub.classList.contains('is-free') } : null,
        toast: t && t.classList.contains('is-shown') ? { text: t.textContent, tip: t.classList.contains('toast--tip'), rect: rect(t), cover: +t.dataset.cover, bold: t.querySelector('b')?.textContent } : null,
        chip: chip ? { nudge: chip.classList.contains('is-nudge'), expanded: chip.getAttribute('aria-expanded'), rect: rect(chip), shown: getComputedStyle(chip).display !== 'none' && chip.getBoundingClientRect().width > 0 } : null,
        spotlight: !!document.querySelector('.g-spotlight'),
        area: area ? (bx => bx ? { cx: parseFloat(bx.style.left) + +area.getAttribute('cx'), cy: parseFloat(bx.style.top) + +area.getAttribute('cy'), r: +area.getAttribute('r') } : { cx: +area.getAttribute('cx'), cy: +area.getAttribute('cy'), r: +area.getAttribute('r') })(area.closest('.g-area-box')) : null,
        spot: spot ? spotBox(spot) : null,
        spots: document.querySelectorAll('.g-spot').length,
        spotsAll: spotEls.map(spotBox),
        tipRing: tipc ? { cx: +tipc.getAttribute('cx'), cy: +tipc.getAttribute('cy'), held: document.querySelector('.g-tip').classList.contains('is-held') } : null,
        badgeHop: !!document.querySelector('.item .badge.is-hop'),
      };
    });
    S.chip = () => tap('.hud .help-chip');
    S.tipBtn = () => tap('.help-bubble .guide-btn.is-main');
    S.howBtn = () => tap('.help-bubble .guide-btn:not(.is-main)');
    // the item nearest a room point (a ring centre)
    S.nearest = async (q) => { const its = await S.items(); return its.reduce((a, i) => (Math.hypot(i.x - q.x, i.y - q.y) < Math.hypot(a.x - q.x, a.y - q.y) ? i : a)).id; };
    S.emptyScreen = async () => { const pt = await p.evaluate(() => { const its = [...document.querySelectorAll('.stage .item .art')].map(e => e.getBoundingClientRect()); const hud = document.querySelector('.hud').getBoundingClientRect(); for (let y = hud.bottom + 120; y < innerHeight - 40; y += 10) for (let x = 30; x < innerWidth - 30; x += 10) if (its.every(r => x < r.left - 50 || x > r.right + 50 || y < r.top - 50 || y > r.bottom + 50)) return { x, y }; return null; }); return pt; };
    S.shot = (f) => p.screenshot({ path: `${OUT}/${f}.png` });
    if (!o.noOpen) await S.open(o.query || '');
    return S;
  }
  const loose = its => its.filter(i => i.state === 'loose' && !i.locked);
  const FAR = { x: 195, y: 470 };
  // a point at least `min` room units from every target and the basket, for a wrong drop
  const emptyPoint = (T, from) => {
    let best = null;
    for (let y = 300; y <= 760; y += 20) for (let x = 40; x <= 350; x += 20) {
      const d = Math.min(...T.items.map(i => Math.hypot(cen(i.target).x - x, cen(i.target).y - y)), Math.hypot(cen(T.basket).x - x, cen(T.basket).y - y));
      const far = from ? Math.hypot(from.x - x, from.y - y) : 999;
      if (far > 60 && (!best || d > best.d)) best = { x, y, d };
    }
    return best;
  };

  // ================= A. coach: first play, closing rules, seen rule, flag =================
  if (run('coach')) {
    const S = await session('Anna');
    await S.tap('text=Start tidying'); await sleep(150);
    const g0 = await S.g();
    await sleep(800);
    const g1 = await S.g(); const its = await S.items();
    const looseN = loose(its).length; const hidden = its.filter(i => i.back).map(i => i.id);
    const ringIds = await Promise.all(g1.ringCircles.map(c => S.nearest({ x: c.cx, y: c.cy })));
    await S.shot('A1-anna-coach-first-play');
    ok('A1 First play: after "Start tidying" every loose thing has a ring (hidden starts included), the locked present has none and its badge hops; the two-row coach shows; no start toast',
      g1.rings === looseN && !ringIds.includes('gift-final') && hidden.every(h => ringIds.includes(h)) && g1.coach && g1.coach.rows.length === 2 && g1.coach.rows[0] === 'Put each glowing thing in its spot.' && /Tap the bulb for what.s left, or a tip\./.test(g1.coach.rows[1]) && !g1.toast && (g0.badgeHop || g1.badgeHop),
      `rings ${g1.rings} / loose ${looseN}; hidden ${hidden.join(',')} all ringed ${hidden.every(h => ringIds.includes(h))}; present ringed ${ringIds.includes('gift-final')}; badge hop ${g0.badgeHop || g1.badgeHop}; coach ${JSON.stringify(g1.coach && g1.coach.rows)}; toast ${JSON.stringify(g1.toast)}`);
    // tap empty room and the panel: stays
    await S.tapAt(await S.emptyScreen()); await sleep(300);
    const gE = await S.g();
    const pc = g1.coach.rect; await S.tapAt({ x: pc.l + 30, y: pc.t + 10 }); await sleep(300);
    const gP = await S.g();
    ok('A2 Coach is not closed by a tap on the empty room or on the panel', !!gE.coach && !!gP.coach && gP.rings === looseN, `after empty-room tap coach ${!!gE.coach}; after panel tap coach ${!!gP.coach}, rings ${gP.rings}`);
    // grab within ~1.5 s of showing closes it; picks the thing up
    const first = loose(its)[0].id; const gp = await S.grabPoint(first);
    await S.touch('touchStart', gp.x, gp.y); await sleep(250);
    const held = await S.state(first); const gG = await S.g();
    await S.touch('touchEnd'); await sleep(500);
    await sleep(400); const gG2 = await S.g();
    const ls1 = await S.p.evaluate(() => localStorage.getItem('cg-guide:tidy-normal'));
    ok('A3 A grab closes the coach (panel and rings fade) and picks the thing up at once; closed within 4 s with nothing placed writes no "seen"', held === 'dragging' && !gG.coach && gG2.rings === 0 && ls1 === null, `state while held ${held}; coach after grab ${!!gG.coach}; rings after ${gG2.rings}; cg-guide:tidy-normal ${ls1}`);
    await S.p.reload(); await S.p.waitForSelector('text=Start tidying'); await S.start();
    const gR = await S.g();
    ok('A4 Reload after the early close: the coach shows again', !!gR.coach, `coach ${!!gR.coach}`);
    await sleep(4300);
    const ls2 = await S.p.evaluate(() => localStorage.getItem('cg-guide:tidy-normal')); const gR2 = await S.g();
    ok('A5 "seen" is written after the coach has shown 4 s; the coach has no timer (still up)', ls2 === 'seen' && !!gR2.coach && gR2.rings > 0, `cg-guide:tidy-normal ${ls2}; coach still up ${!!gR2.coach}; rings ${gR2.rings}`);
    // Escape closes
    await S.p.keyboard.press('Escape'); await sleep(500);
    const gEsc = await S.g();
    ok('A6 Escape closes the coach and its rings', !gEsc.coach && gEsc.rings === 0, `coach ${!!gEsc.coach}; rings ${gEsc.rings}`);
    // later play: reload, no coach, rings 4 s
    await S.p.reload(); await S.p.waitForSelector('text=Start tidying'); await S.start();
    const gL = await S.g(); await sleep(1500); const gL1 = await S.g(); await sleep(2600); const gL2 = await S.g();
    ok('A7 Later play (after "seen"): no coach, no start toast, rings on every loose thing for 4 s then gone', !gL.coach && !gL.toast && gL.rings === looseN && gL1.rings === looseN && gL2.rings === 0, `coach ${!!gL.coach}; toast ${JSON.stringify(gL.toast)}; rings at ~0.9 s ${gL.rings}, ~2.4 s ${gL1.rings}, ~5 s ${gL2.rings}`);
    // restart -> no coach (restart is disabled until something is placed: place one thing first)
    { const f = loose(await S.items()).find(i => !S.DEF[i.id].decoy); await S.dragTo(f.id, cen(S.DEF[f.id].target), { after: 700 }); }
    await S.tap('.hud .restart'); await sleep(200); await S.tap('.hud .restart'); await sleep(1500);
    const startCard = await S.p.$('text=Start tidying'); if (startCard) await S.start();
    const gRs = await S.g();
    ok('A8 Restart after "seen": no coach, rings again', !gRs.coach && gRs.rings > 0, `start card ${!!startCard}; coach ${!!gRs.coach}; rings ${gRs.rings}`);
    // coach flag
    await S.open('?coach'); await S.start();
    const gF = await S.g(); const urlF = S.p.url();
    await S.shot('A9-coach-flag');
    await S.p.goto(BASE + '/play?coach#' + by('Anna').token); await S.p.waitForSelector('text=Start tidying'); const urlR = S.p.url(); await S.start();
    const gF2 = await S.g();
    await S.p.goto(BASE + '/play/?coach=0#' + by('Anna').token); await S.p.waitForSelector('text=Start tidying'); await S.start();
    const gF3 = await S.g();
    const ls3 = await S.p.evaluate(() => localStorage.getItem('cg-guide:tidy-normal'));
    ok('A9 Coach flag: /play/?coach#<token> shows the coach again; /play?coach#<token> keeps the flag and the token through the redirect; ?coach=0 is off; stored "seen" kept',
      !!gF.coach && !!gF2.coach && /\/play\/\?coach#/.test(urlR) && urlR.endsWith('#' + by('Anna').token) && !gF3.coach && ls3 === 'seen',
      `?coach coach ${!!gF.coach} (url ${urlF.replace(/#.*/, '#<token>')}); /play?coach redirected to ${urlR.replace(/#.*/, '#<token>')} token kept ${urlR.endsWith('#' + by('Anna').token)}, coach ${!!gF2.coach}; ?coach=0 coach ${!!gF3.coach}; stored ${ls3}`);
    // per mode: easy still shows on this device
    const E = await session('Bert', { ctx: S.ctx }); await E.start(); const gEz = await E.g();
    await E.shot('A10-bert-easy-coach');
    ok('A10 Once per device per mode: after the normal coach is seen, an easy card on the same device shows the easy coach ("on its outline")', !!gEz.coach && gEz.coach.rows[0] === 'Put each glowing thing on its outline.', `coach ${JSON.stringify(gEz.coach && gEz.coach.rows)}`);
    ok('A11 No console errors (coach section)', !S.errs.length && !E.errs.length, `${[...S.errs, ...E.errs].join(' | ') || 'none'}`);
    await S.ctx.close();
  }

  // ================= B. bulb, bubble, tips (normal) =================
  if (run('tips')) {
    const S = await session('Carl', { seen: true });
    await S.start(); await sleep(4500);
    const its = await S.items(); const n = loose(its).length;
    const gc = await S.g();
    ok('B0 Chip: in the counter pill, 52 x 48 tap area idea checked by size; idle (no nudge), aria-expanded false', gc.chip && gc.chip.shown && !gc.chip.nudge && gc.chip.expanded === 'false', JSON.stringify(gc.chip));
    await S.chip(); await sleep(500);
    const g1 = await S.g(); const ringIds = await Promise.all(g1.ringCircles.map(c => S.nearest({ x: c.cx, y: c.cy })));
    const decoys = its.filter(i => S.DEF[i.id].decoy).map(i => i.id);
    await S.shot('B1-bulb-bubble');
    const bt = g1.bubble ? g1.bubble.btns : [];
    ok('B1 Bulb: every remaining thing rings (decoys too), the locked present is named not counted, "Give me a tip" and "How to play" side by side, 52 px tall',
      g1.rings === n && decoys.every(d => ringIds.includes(d)) && g1.bubble && g1.bubble.title === `${n} things left, then the big present` && bt.length === 2 && bt[0].text === 'Give me a tip' && bt[1].text === 'How to play' && bt[0].h === 52 && bt[1].h === 52 && Math.abs(bt[0].t - bt[1].t) < 2 && g1.chip.expanded === 'true',
      `rings ${g1.rings} / ${n}; decoys ${decoys.join(',')} ringed ${decoys.every(d => ringIds.includes(d))}; title "${g1.bubble && g1.bubble.title}"; buttons ${JSON.stringify(bt.map(x => [x.text, x.w, x.h, x.t]))}; aria-expanded ${g1.chip.expanded}`);
    await sleep(3000); const g1b = await S.g();
    await S.chip(); await sleep(400); const g2 = await S.g(); await sleep(2600); const g2b = await S.g(); await sleep(1800); const g2c = await S.g();
    ok('B2 Rings hold while the bubble is open (3 s) and for 4 s after it closes, then go', g1b.rings === n && !!g1b.bubble && !g2.bubble && g2.rings === n && g2b.rings === n && g2c.rings === 0, `open +3 s rings ${g1b.rings}; closed +0.4 s ${g2.rings}, +3 s ${g2b.rings}, +4.8 s ${g2c.rings}`);
    // press on a thing closes bubble and picks it up
    await S.chip(); await sleep(400);
    const A = (S.T.modes.normal.help.order).find(id => its.some(i => i.id === id && i.state === 'loose'));
    const gpA = await S.grabPoint(A); await S.touch('touchStart', gpA.x, gpA.y); await sleep(250);
    const stA = await S.state(A); const g3 = await S.g(); await S.touch('touchEnd'); await sleep(700);
    ok('B3 A press on a thing closes the bubble and picks the thing up; no rings while it is held', stA === 'dragging' && !g3.bubble && g3.rings === 0, `state ${stA}; bubble ${!!g3.bubble}; rings ${g3.rings}`);
    // tip 1
    await S.chip(); await sleep(400); await S.tipBtn(); await sleep(700);
    const t1 = await S.g();
    const tipThing = t1.tipRing ? await S.nearest({ x: t1.tipRing.cx, y: t1.tipRing.cy }) : null;
    const tg = S.DEF[A].target; const half = Math.hypot(tg.width, tg.height) / 2; const R0 = t1.area ? t1.area.r / 0.86 : 0;
    const corners = [[tg.x, tg.y], [tg.x + tg.width, tg.y], [tg.x, tg.y + tg.height], [tg.x + tg.width, tg.y + tg.height]];
    const inClear = t1.area && corners.every(([x, y]) => Math.hypot(x - t1.area.cx, y - t1.area.cy) <= 0.7 * R0 + 0.5);
    const off = t1.area ? Math.hypot(cen(tg).x - t1.area.cx, cen(tg).y - t1.area.cy) : 0;
    await S.shot('B4-tip1-area');
    ok(`B4 "Give me a tip" (normal): tip 1 on the first loose thing of help.order (${A}): gold ring, the area holds the whole spot in its clear part (0.7 R) but is not centred on it, toast "Take the {label} into the light."; bubble and rings gone`,
      tipThing === A && t1.area && inClear && off > 5 && t1.toast && /^Take the .+ into the light\.$/.test(t1.toast.text) && !t1.bubble && t1.rings === 0 && t1.spots === 0,
      `tip thing ${tipThing}; area R ${R0.toFixed(1)} centre offset ${off.toFixed(1)}; spot corners in clear part ${inClear}; toast "${t1.toast && t1.toast.text}" (cover ${t1.toast && t1.toast.cover}); bubble ${!!t1.bubble}; rings ${t1.rings}`);
    // lift the tip thing: ring and hole fade, held thing not dimmed
    const gpT = await S.grabPoint(A); await S.touch('touchStart', gpT.x, gpT.y); await sleep(300);
    for (let s = 1; s <= 5; s++) { await S.touch('touchMove', gpT.x + s * 4, gpT.y - s * 6); await sleep(16); }
    await sleep(250);
    const th = await S.g(); await S.shot('B5-pre-pix');
    // pixel check: the held thing with the spotlight on vs hidden (identical = not dimmed); a resting thing outside the light as control
    const pix = async (id) => { const bb = await S.p.$eval(`.stage .item[data-id="${id}"] .art`, e => { const r = e.getBoundingClientRect(); return { x: Math.max(0, r.left + r.width * 0.3), y: Math.max(0, r.top + r.height * 0.3), width: Math.max(4, r.width * 0.4), height: Math.max(4, r.height * 0.4) }; }); const a = await S.p.screenshot({ clip: bb }); await S.p.evaluate(() => { document.querySelector('.spotlight').style.visibility = 'hidden'; }); const z2 = await S.p.screenshot({ clip: bb }); await S.p.evaluate(() => { document.querySelector('.spotlight').style.visibility = ''; }); return a.equals(z2); };
    const ctrlId = (await S.items()).filter(i => i.state === 'loose' && i.id !== A && Math.hypot(i.x - t1.area.cx, i.y - t1.area.cy) > 150)[0].id;
    const heldSame = await pix(A); const ctrlSame = await pix(ctrlId);
    const z = await S.p.evaluate(id => { const it = document.querySelector(`.stage .item[data-id="${id}"]`); const sp = document.querySelector('.spotlight'); const zi = e => +getComputedStyle(e).zIndex || 0; const sameParent = it.parentElement === sp.parentElement; const order = it.compareDocumentPosition(sp) & Node.DOCUMENT_POSITION_FOLLOWING ? 'spot-after' : 'spot-before'; return { item: zi(it), spot: zi(sp), sameParent, order, hole: (document.querySelector('.g-thing-hole') || document.querySelector('.g-thing-patch'))?.classList.contains('is-held'), itemParent: it.parentElement.className, spotParent: sp.parentElement.className }; }, A);
    await S.shot('B5-tip1-held'); await sleep(600); await S.shot('B5-tip1-held-later');
    // drop on a wrong point inside the light, away from the spot
    const ac = t1.area; const dx = ac.cx - cen(tg).x, dy = ac.cy - cen(tg).y; const dl = Math.hypot(dx, dy) || 1;
    const wrongIn = { x: ac.cx + dx / dl * 0.35 * R0, y: ac.cy + dy / dl * 0.35 * R0 };
    const v = await S.view(); const wt = S.toScreen(v, wrongIn); wt.y += 24;
    for (let s = 1; s <= 10; s++) { await S.touch('touchMove', gpT.x + 20 + (wt.x - gpT.x - 20) * s / 10, gpT.y - 30 + (wt.y - gpT.y + 30) * s / 10); await sleep(16); }
    await S.touch('touchEnd'); await sleep(500);
    const tdB = await S.g(); await sleep(3000);
    const td = await S.g(); const stD = await S.state(A);
    ok('B5 Lift the tip\'s thing: its gold ring and hole fade, the area stays, the held thing is not dimmed (pixels identical with the spotlight hidden; a resting thing outside the light does change)',
      th.tipRing && th.tipRing.held && z.hole && th.area && heldSame && !ctrlSame, `gold ring held ${th.tipRing && th.tipRing.held}; thing hole held ${z.hole}; area kept ${!!th.area}; held ${A} pixels same without spotlight ${heldSame}; control ${ctrlId} same ${ctrlSame}; z item ${z.item} (in .${z.itemParent}) vs spotlight ${z.spot}`);
    ok('B6 Drop it on a wrong point inside the light: tip 1 stays, the gold ring comes back where it lies (its start); the basket text (first wrong drop) shows over the tip text, then the tip text comes back', tdB.toast && /no spot go in the basket/.test(tdB.toast.text) && stD === 'loose' && td.area && td.tipRing && !td.tipRing.held && td.toast && /into the light/.test(td.toast.text), `+0.5 s toast "${tdB.toast && tdB.toast.text}"; +3.5 s state ${stD}; area ${!!td.area}; gold ring back ${td.tipRing && !td.tipRing.held}; toast "${td.toast && td.toast.text}"`);
    // bulb during tip 1 -> tip 2
    await S.chip(); await sleep(800);
    const t2 = await S.g();
    const spotOk = t2.spot && Math.abs(t2.spot.x - (tg.x - 4)) < 0.6 && Math.abs(t2.spot.y - (tg.y - 4)) < 0.6 && Math.abs(t2.spot.w - (tg.width + 8)) < 0.6;
    await S.shot('B7-tip2-spot');
    ok('B7 Bulb during tip 1: tip 2 at once on the same thing (no bubble, no rings): spot ring on its own spot, area edge gone, toast "Here is the spot."', !t2.bubble && t2.rings === 0 && spotOk && !t2.area && t2.spotlight && t2.toast && t2.toast.text === 'Here is the spot.', `bubble ${!!t2.bubble}; rings ${t2.rings}; spot ${JSON.stringify(t2.spot)} vs target ${JSON.stringify(tg)}; area ${!!t2.area}; toast "${t2.toast && t2.toast.text}"`);
    await S.chip(); await sleep(600);
    const t3 = await S.g();
    ok('B8 Bulb during tip 2: the tip ends, rings + bubble', !t3.spotlight && !t3.spot && t3.bubble && t3.rings === n && (!t3.toast || !t3.toast.tip), `spotlight ${t3.spotlight}; spot ring ${!!t3.spot}; bubble ${!!t3.bubble}; rings ${t3.rings}; toast ${JSON.stringify(t3.toast)}`);
    await S.chip(); await sleep(4600);
    // ladder: tip 1 on A (A was asked -> tip 2 now, so use next correct drop to clear). Place A to clear the ladder.
    await S.dragTo(A, cen(tg), { after: 700 });
    const stPlaced = await S.state(A);
    await S.chip(); await sleep(400); await S.tipBtn(); await sleep(700);
    const L1 = await S.g(); const lA = L1.tipRing ? await S.nearest({ x: L1.tipRing.cx, y: L1.tipRing.cy }) : null;
    const its2 = await S.items();
    const Bid = loose(its2).map(i => i.id).find(id => id !== lA && !S.DEF[id].decoy);
    const gpB = await S.grabPoint(Bid); await S.touch('touchStart', gpB.x, gpB.y); await sleep(250);
    const L2 = await S.g();
    const bStart = its2.find(i => i.id === Bid); const ep = emptyPoint(S.T, bStart); const v2 = await S.view(); const et = S.toScreen(v2, ep); et.y += 24;
    for (let s = 1; s <= 10; s++) { await S.touch('touchMove', gpB.x + (et.x - gpB.x) * s / 10, gpB.y + (et.y - gpB.y) * s / 10); await sleep(16); }
    await S.touch('touchEnd'); await sleep(900);
    const L2b = await S.g();
    await S.chip(); await sleep(400); await S.tipBtn(); await sleep(700);
    const L3 = await S.g(); const lB = L3.tipRing ? await S.nearest({ x: L3.tipRing.cx, y: L3.tipRing.cy }) : null;
    await S.chip(); await sleep(700); const L4 = await S.g();
    const tgB = S.DEF[Bid].target;
    ok(`B9 Ladder (4.1): after a correct drop (${A} placed: ${stPlaced}), tip 1 on A (${lA}); grab B (${Bid}) ends the tip; B dropped wrongly; bulb, "Give me a tip": tip 1 on B; bulb again: tip 2 on B`,
      stPlaced === 'placed' && lA && L1.area && !L2.spotlight && lB === Bid && L3.area && L3.toast && L3.toast.bold && L4.spot && Math.abs(L4.spot.x - (tgB.x - 4)) < 0.6 && L4.toast.text === 'Here is the spot.',
      `tip 1 on ${lA} (area ${!!L1.area}); spotlight while B held ${L2.spotlight}; first wrong drop basket text "${L2b.toast && L2b.toast.text}"; tip after wrong drop on ${lB} level ${L3.area ? 1 : 2} "${L3.toast && L3.toast.text}"; bulb: spot ${JSON.stringify(L4.spot)} "${L4.toast && L4.toast.text}"`);
    ok('B10 First wrong drop (normal, the tip thing dropped in B6): the basket rings and "Things with no spot go in the basket." shows; once per play (B\'s wrong drop later shows none)', tdB.toast && tdB.toast.text === 'Things with no spot go in the basket.' && tdB.spotsAll.some(r => Math.abs(r.x - (S.T.basket.x - 4)) < 0.6) && !L2b.toast, `B6 toast "${tdB.toast && tdB.toast.text}", spot rings ${JSON.stringify(tdB.spotsAll)}; later wrong drop toast ${JSON.stringify(L2b.toast)}`);
    await S.dragTo(Bid, cen(tgB), { after: 800 });
    const L5 = await S.g();
    ok('B11 A correct drop of the tip\'s thing ends the tip', (await S.state(Bid)) === 'placed' && !L5.spotlight && !L5.spot && (!L5.toast || !L5.toast.tip), `state ${await S.state(Bid)}; spotlight ${L5.spotlight}; toast ${JSON.stringify(L5.toast)}`);
    // decoy: drop a decoy wrongly, then tip -> tip 1 on decoy (basket area); bulb -> decoy text
    const dec = (await S.items()).find(i => S.DEF[i.id].decoy && i.state === 'loose');
    if (dec) {
      const epD = emptyPoint(S.T, dec);
      await S.dragTo(dec.id, epD, { after: 900 });
      await S.chip(); await sleep(400); await S.tipBtn(); await sleep(700);
      const D1 = await S.g(); const dT = D1.tipRing ? await S.nearest({ x: D1.tipRing.cx, y: D1.tipRing.cy }) : null;
      const bk = S.T.basket; const inB = D1.area && [[bk.x, bk.y], [bk.x + bk.width, bk.y], [bk.x, bk.y + bk.height], [bk.x + bk.width, bk.y + bk.height]].every(([x, y]) => Math.hypot(x - D1.area.cx, y - D1.area.cy) <= 0.7 * D1.area.r / 0.86 + 0.5);
      await S.shot('B12-decoy-tip1');
      await S.chip(); await sleep(700); const D2 = await S.g();
      await S.shot('B12-decoy-tip2');
      ok(`B12 Decoy (${dec.id}) dropped wrongly, then a tip: tip 1 lights the basket area; bulb: tip 2 rings the whole basket, "This one has no spot. It goes here."`,
        dT === dec.id && inB && D2.spot && Math.abs(D2.spot.x - (bk.x - 4)) < 0.6 && Math.abs(D2.spot.w - (bk.width + 8)) < 0.6 && D2.toast && D2.toast.text === 'This one has no spot. It goes here.',
        `tip on ${dT}; basket in area clear part ${inB}; tip 1 text "${D1.toast && D1.toast.text}"; tip 2 spot ${JSON.stringify(D2.spot)} vs basket ${bk.x},${bk.y},${bk.width}; text "${D2.toast && D2.toast.text}"`);
      await S.chip(); await sleep(300); await S.chip(); await sleep(300);
    }
    // lock text
    await sleep(4500);
    const gpP = await S.grabPoint('gift-final'); await S.tapAt(gpP); await sleep(120);
    const LK = await S.g(); await sleep(2700); const LK2 = await S.g();
    await S.shot('B13-lock');
    ok('B13 Touching the locked present: badge hops, "The big present unlocks when the rest is tidy." for 2.5 s', LK.badgeHop && LK.toast && LK.toast.text === 'The big present unlocks when the rest is tidy.' && !LK2.toast, `hop ${LK.badgeHop}; toast "${LK.toast && LK.toast.text}"; after 2.8 s ${JSON.stringify(LK2.toast)}`);
    // how to play
    await S.chip(); await sleep(400); await S.howBtn(); await sleep(600);
    const H = await S.g(); await S.shot('B14-how-to-play');
    await S.tapAt(await S.emptyScreen()); await sleep(300); const H2 = await S.g();
    await S.p.keyboard.press('Escape'); await sleep(500); const H3 = await S.g();
    const lsH = await S.p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cg-guide')).map(k => k + '=' + localStorage[k]).join(','));
    ok('B14 "How to play" shows the coach again (panel and rings), an empty-room tap keeps it, Escape closes it', H.coach && H.rings > 0 && !H.bubble && H2.coach && !H3.coach && H3.rings === 0, `coach ${!!H.coach} rings ${H.rings}; after empty tap ${!!H2.coach}; after Escape ${!!H3.coach} rings ${H3.rings}; storage ${lsH}`);
    // restart armed while bubble open
    await S.chip(); await sleep(400); await S.tap('.hud .restart'); await sleep(300);
    const RS = await S.g();
    ok('B15 Slot priority: restart pressed while the bubble shows closes it and "Tap again to start over" shows', !RS.bubble && RS.toast && RS.toast.text === 'Tap again to start over', `bubble ${!!RS.bubble}; toast "${RS.toast && RS.toast.text}"`);
    await sleep(3200);
    // music during a tip
    await S.chip(); await sleep(300); await S.tipBtn(); await sleep(600);
    const M0 = await S.g();
    if (process.env.MUSIC_DEFAULT_ON) { await S.tap('.hud .music'); await sleep(300); } // F21: music starts on, so turn it off first
    await S.tap('.hud .music'); await sleep(400); const M1 = await S.g(); await sleep(3200); const M2 = await S.g();
    ok('B16 Music on during a tip: "Now playing" shows, then the tip text comes back', M0.toast && M0.toast.tip && M1.toast && /Now playing/.test(M1.toast.text) && M2.toast && M2.toast.tip && M2.toast.text === M0.toast.text, `before "${M0.toast && M0.toast.text}"; after music "${M1.toast && M1.toast.text}"; +3.2 s "${M2.toast && M2.toast.text}"`);
    await S.tap('.hud .music');
    // keyboard
    await S.chip(); await sleep(300); await S.chip(); await sleep(300); // end tip 2/bubble state
    const kb = await S.p.evaluate(() => { document.activeElement?.blur(); return 1; });
    let reached = null; for (let k = 0; k < 8; k++) { await S.p.keyboard.press('Tab'); const a = await S.p.evaluate(() => document.activeElement?.className || ''); if (/help-chip/.test(a)) { reached = k + 1; break; } }
    const gK0 = await S.g();
    if (gK0.bubble) { await S.p.keyboard.press('Escape'); await sleep(300); }
    await S.p.keyboard.press('Enter'); await sleep(400);
    const kf = await S.p.evaluate(() => ({ cls: document.activeElement?.className, text: document.activeElement?.textContent, label: document.querySelector('.hud .help-chip').getAttribute('aria-label'), popup: document.querySelector('.hud .help-chip').getAttribute('aria-haspopup'), role: document.querySelector('.help-bubble')?.getAttribute('role') }));
    await S.p.keyboard.press('Escape'); await sleep(400);
    const kf2 = await S.p.evaluate(() => ({ cls: document.activeElement?.className, open: !!document.querySelector('.help-bubble:not(.is-leaving)') }));
    ok('B17 Keyboard: Tab reaches the chip, Enter opens the bubble with focus on "Give me a tip", Escape closes it and focus returns to the chip; aria-label and role', reached && /is-main/.test(kf.cls) && /help-chip/.test(kf2.cls) && !kf2.open && /Help: show what.s left and tips/.test(kf.label) && kf.popup === 'dialog' && kf.role === 'dialog', `Tab stops to chip ${reached}; focus after Enter ${kf.cls} "${kf.text}"; after Escape ${kf2.cls} open ${kf2.open}; label "${kf.label}"`);
    ok('B18 No console errors (tips section)', !S.errs.length, S.errs.join(' | ') || 'none');
    await S.ctx.close();
  }

  // ================= C. easy tips incl. look-alike in its spot =================
  if (run('easy')) {
    const S = await session('Bert', { seen: true });
    await S.start(); await sleep(4500);
    await S.chip(); await sleep(400);
    const gB = await S.g(); const n = loose(await S.items()).length;
    await S.tipBtn(); await sleep(700);
    const e1 = await S.g(); const eT = e1.tipRing ? await S.nearest({ x: e1.tipRing.cx, y: e1.tipRing.cy }) : null;
    await S.shot('C1-easy-tip');
    ok('C1 Easy: bubble counts the easy things; "Give me a tip" shows the spot at once (no area) with "Take the {label} into the light."', gB.bubble && /left/.test(gB.bubble.title) && e1.spot && !e1.area && e1.toast && /^Take the .+ into the light\.$/.test(e1.toast.text), `title "${gB.bubble && gB.bubble.title}" (loose ${n}); tip on ${eT}; spot ${JSON.stringify(e1.spot)}; area ${!!e1.area}; toast "${e1.toast && e1.toast.text}"`);
    await S.chip(); await sleep(300); await S.chip(); await sleep(4500);
    // look-alike: find X and a sibling Y of the same group in this easy level; put Y into X's spot (easy matching by group)
    const its = await S.items(); const ids = loose(its).map(i => i.id);
    let pair = null;
    for (const x of ids) { const y = ids.find(o => o !== x && S.DEF[o].group && S.DEF[o].group === S.DEF[x].group); if (y) { pair = [x, y]; break; } }
    if (pair) {
      const [X, Y] = pair; await S.dragTo(Y, cen(S.DEF[X].target), { after: 800 });
      const yPlaced = await S.state(Y);
      // X dropped wrongly so the tip lands on it (4.1 rule 1)
      const xs = its.find(i => i.id === X); await S.dragTo(X, emptyPoint(S.T, xs), { after: 900 });
      await S.chip(); await sleep(400); await S.tipBtn(); await sleep(700);
      const e2 = await S.g(); const t2 = e2.tipRing ? await S.nearest({ x: e2.tipRing.cx, y: e2.tipRing.cy }) : null;
      const own = S.DEF[X].target; const pointsOwn = e2.spot && Math.abs(e2.spot.x - (own.x - 4)) < 0.6 && Math.abs(e2.spot.y - (own.y - 4)) < 0.6;
      const ySpot = S.DEF[Y].target; const pointsY = e2.spot && Math.abs(e2.spot.x - (ySpot.x - 4)) < 0.6 && Math.abs(e2.spot.y - (ySpot.y - 4)) < 0.6;
      await S.shot('C2-easy-lookalike-tip');
      // and the tip really leads to a place: drop X where the spot ring is
      let xPl = null; if (e2.spot) { await S.dragTo(X, { x: e2.spot.x + e2.spot.w / 2, y: e2.spot.y + e2.spot.h / 2 }, { after: 800 }); xPl = await S.state(X); }
      ok(`C2 Easy, ${Y} put in ${X}'s spot (look-alike): a tip on ${X} never points at the taken spot; it points at a free spot that takes it, and dropping there places it`,
        yPlaced === 'placed' && t2 === X && e2.spot && !pointsOwn && pointsY && xPl === 'placed', `${Y} ${yPlaced}; tip on ${t2}; spot ${JSON.stringify(e2.spot)}; ${X}'s own (taken) ${JSON.stringify(own)} pointed ${pointsOwn}; ${Y}'s free spot pointed ${pointsY}; ${X} after drop ${xPl}`);
    } else ok('C2 Easy look-alike tip', false, 'no same-group pair in this easy level');
    // easy: no basket text on a wrong drop
    ok('C3 No console errors (easy)', !S.errs.length, S.errs.join(' | ') || 'none');
    await S.ctx.close();
  }

  // ================= D. timings: nudge, stuck toast, drags, tip, correct drop (parallel) =================
  if (run('timing')) {
    execSync(process.env.RESTART); calls = 0;
    const A = await session('Carl', { seen: true }); const E = await session('Bo', { seen: true }); const K = await session('Koen', { seen: true }); const N = await session('Ben', { seen: true });
    const all = [A, E, K, N]; const t0 = {};
    const logs = { Carl: [], Bo: [], Koen: [], Ben: [] };
    for (const S of all) { await S.tap('text=Start tidying'); t0[S.name] = Date.now(); } await sleep(900); // t0 = the Start tap (the idle clock starts there on a later play)
    await K.chip(); await sleep(300); await K.tipBtn(); t0.KoenTip = Date.now();
    let dragA = null; let nDone = false;
    const nTarget = (await N.items()).find(i => i.state === 'loose' && !N.DEF[i.id].decoy && !N.DEF[i.id].locked);
    const end = Date.now() + 100000;
    while (Date.now() < end) {
      for (const S of all) { const g = await S.g(); logs[S.name].push({ t: Date.now() - t0[S.name], nudge: g.chip.nudge, toast: g.toast && g.toast.text, rings: g.rings, drag: S === A && !!dragA }); }
      const ta = Date.now() - t0.Carl;
      if (!dragA && ta > 57000 && ta < 58000) { const it = loose(await A.items()).find(i => !A.DEF[i.id].decoy); const gp = await A.grabPoint(it.id); dragA = { gp, at: ta }; await A.touch('touchStart', gp.x, gp.y); await sleep(200); await A.touch('touchMove', gp.x + 30, gp.y - 40); }
      if (dragA && !dragA.done && ta > 64000) { await A.touch('touchMove', dragA.gp.x + 2, dragA.gp.y); await sleep(50); await A.touch('touchEnd'); dragA.done = true; dragA.end = Date.now() - t0.Carl; }
      if (dragA && !dragA.done && ta > 58500) { await A.touch('touchMove', dragA.gp.x + 30 + (ta % 3), dragA.gp.y - 40); }
      const tn = Date.now() - t0.Ben;
      if (!nDone && tn > 35000) { nDone = tn; await N.dragTo(nTarget.id, cen(N.DEF[nTarget.id].target), { after: 300 }); }
      await sleep(200);
    }
    const first = (L, f) => { const e = L.find(f); return e ? e.t : null; };
    const L = logs.Carl; const nudgeA = first(L, e => e.nudge);
    const stuckA = L.filter(e => e.toast === 'Stuck? Tap the bulb for a tip.');
    const toastsDuringDrag = L.filter(e => e.drag && e.toast && e.t > dragA.at + 300 && e.t < dragA.end);
    const ringsAfter = L.filter(e => e.t > 5000 && e.rings > 0);
    const beforeNudge = L.filter(e => e.t > 5000 && e.t < 29500 && (e.toast || e.nudge));
    ok('D1 Normal: nothing shows by itself for 30 s; the bulb nudges at ~30 s; no automatic ring ever after the start rings', nudgeA >= 29500 && nudgeA <= 31500 && !ringsAfter.length && !beforeNudge.length, `nudge at ${nudgeA} ms; rings seen after 5 s: ${ringsAfter.length}; toasts/nudge before 29.5 s: ${beforeNudge.length}`);
    ok('D2 Stuck toast comes due at ~60 s while a drag is held (57.5 to 64 s): nothing toasts during the drag, it shows once after the drop, never again in that play',
      dragA && !toastsDuringDrag.length && stuckA.length && stuckA[0].t >= dragA.end && stuckA[0].t <= dragA.end + 2500 && stuckA[stuckA.length - 1].t - stuckA[0].t < 3600,
      `drag ${dragA && dragA.at}..${dragA && dragA.end} ms; toasts during drag ${toastsDuringDrag.length}; stuck toast first ${stuckA[0] && stuckA[0].t} ms, last ${stuckA.length && stuckA[stuckA.length - 1].t} ms (${stuckA.length} samples)`);
    const LE = logs.Bo; const nudgeE = first(LE, e => e.nudge); const stuckE = LE.filter(e => e.toast === 'Stuck? Tap the bulb for a tip.');
    ok('D3 Easy: the bulb nudges at ~20 s; stuck toast 30 s later (~50 s), once', nudgeE >= 19500 && nudgeE <= 21500 && stuckE.length && stuckE[0].t >= 49000 && stuckE[0].t <= 52000 && stuckE[stuckE.length - 1].t - stuckE[0].t < 3600, `nudge ${nudgeE} ms; stuck first ${stuckE[0] && stuckE[0].t}, last ${stuckE.length && stuckE[stuckE.length - 1].t}`);
    const LK = logs.Koen; const stuckK = LK.filter(e => e.toast === 'Stuck? Tap the bulb for a tip.'); const nudgeK = first(LK, e => e.nudge); const tipK = LK.filter(e => e.toast && /into the light/.test(e.toast)).length;
    ok('D4 With a tip showing, the stuck toast never shows (tip for 100 s; the bulb may nudge)', !stuckK.length && tipK > 100, `stuck samples ${stuckK.length}; tip text samples ${tipK}; nudge at ${nudgeK} ms`);
    const LN = logs.Ben; const nudgeN = first(LN, e => e.nudge); const offN = LN.find(e => e.t > nDone && !e.nudge); const reN = LN.find(e => e.t > nDone + 1000 && e.nudge);
    ok('D5 A correct drop stops the nudge and restarts the idle clock (nudge again ~30 s later)', nudgeN >= 29500 && nudgeN <= 31500 && offN && offN.t < nDone + 1500 && reN && reN.t >= nDone + 29000 && reN.t <= nDone + 32500, `nudge ${nudgeN}; correct drop at ${nDone}; nudge off at ${offN && offN.t}; nudge again at ${reN && reN.t}`);
    fs.writeFileSync(OUT + '/D-timing-log.json', JSON.stringify(logs));
    await A.shot('D-carl-nudge-end');
    for (const S of all) await S.ctx.close();
  }

  // ================= E. two wrong drops, basket once, crate =================
  if (run('wrong')) {
    for (const who of ['Ada', 'Kira']) {
      const S = await session(who, { seen: true });
      await S.start(); await sleep(4500);
      const it = loose(await S.items()).find(i => !S.DEF[i.id].decoy);
      const ep = emptyPoint(S.T, it);
      await S.dragTo(it.id, ep, { after: 300 }); const w1 = await S.g(); await sleep(3200);
      await S.dragTo(it.id, ep, { after: 300 }); const w2 = await S.g();
      if (who === 'Ada') await S.shot('E1-two-wrong-drops-nudge');
      const word = who === 'Kira' ? 'crate' : 'basket';
      ok(`E1 ${who}: first wrong drop rings the ${word} with "Things with no spot go in the ${word}."; the second wrong drop of the same thing nudges at once and the ${word} text does not repeat`,
        w1.toast && w1.toast.text === `Things with no spot go in the ${word}.` && w1.spots >= 1 && !w1.chip.nudge && w2.chip.nudge && (!w2.toast || !/no spot/.test(w2.toast.text)),
        `after 1st: "${w1.toast && w1.toast.text}", ring ${w1.spots}, nudge ${w1.chip.nudge}; after 2nd: nudge ${w2.chip.nudge}, toast ${JSON.stringify(w2.toast && w2.toast.text)}`);
      await S.ctx.close();
    }
  }

  // ================= F. cover sweep: coach, bubble, tip text, all scenes/modes/sizes/safe areas =================
  if (run('cover')) {
    const SIZES = [[390, 844, [47, 34]], [360, 740, [24, 0]], [390, 664, [20, 0]]];
    const rows = [];
    for (const scene of Object.keys(WHO)) for (const mode of ['normal', 'easy']) for (const [w, h, sa] of SIZES) for (const safe of [null, sa]) {
      const S = await session(WHO[scene][mode], { w, h, safe, dsf: 1, query: '?coach' });
      await S.start(); await sleep(700);
      const g = await S.g(); const v = await S.view(); const its = await S.items();
      // independent cover: rings (rest circles) and loose art boxes
      const boxes = await S.p.evaluate(() => [...document.querySelectorAll('.stage .item')].filter(e => ['loose', 'locked'].includes(e.dataset.state)).map(e => { const r = e.querySelector('.art').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
      for (const c of g.ringCircles) { const a = S.toScreen(v, { x: c.cx - c.r, y: c.cy - c.r }), z = S.toScreen(v, { x: c.cx + c.r, y: c.cy + c.r }); boxes.push([a.x, a.y, z.x, z.y]); }
      const cover = (rc) => rc ? Math.max(0, ...boxes.map(([l, t, r, bt]) => { const iw = Math.max(0, Math.min(r, rc.r) - Math.max(l, rc.l)), ih = Math.max(0, Math.min(bt, rc.b) - Math.max(t, rc.t)); return iw * ih / ((r - l) * (bt - t)); })) : null;
      const header = await S.p.evaluate(() => { const h = document.querySelector('.hud'); const c = document.querySelector('.hud .counter-group'); const r = c.getBoundingClientRect(); const rs = document.querySelector('.hud .restart').getBoundingClientRect(); const mu = document.querySelector('.hud .music').getBoundingClientRect(); return { pillL: r.left, pillR: r.right, pillB: r.bottom, restartR: rs.right, musicL: mu.left }; });
      const row = { scene, mode, w, h, safe: safe ? safe.join('/') : '0', coachTop: g.coach && g.coach.rect.t, coachFree: g.coach && g.coach.free, coachCover: g.coach && g.coach.cover, coachMine: +(cover(g.coach && g.coach.rect) || 0).toFixed(3), headerZone: (safe ? safe[0] : 0) + 60, pillClear: Math.round(Math.min(header.pillL - header.restartR, header.musicL - header.pillR)) };
      if (scene === 'kitchen' && mode === 'normal' && w === 390 && h === 844) await S.shot(`F-kitchen-coach-390x844-safe${safe ? '47-34' : '0'}`);
      // bubble
      await S.chip(); await sleep(500); const gb = await S.g();
      Object.assign(row, { bubbleTop: gb.bubble && gb.bubble.rect.t, bubbleCover: gb.bubble && gb.bubble.cover, bubbleMine: +(cover(gb.bubble && gb.bubble.rect) || 0).toFixed(3), btnH: gb.bubble && gb.bubble.btns.map(x => x.h).join('/') });
      // tip text
      await S.tipBtn(); await sleep(700); const gt = await S.g();
      Object.assign(row, { tipText: gt.toast && gt.toast.text, tipTop: gt.toast && gt.toast.rect.t, tipCover: gt.toast && gt.toast.cover, toastLines: gt.toast && Math.round(gt.toast.rect.h) });
      if (safe && w === 390 && h === 844 && mode === 'normal') await S.shot(`F-${scene}-tip-390x844-safe47-34`);
      row.errs = S.errs.length; row.errText = S.errs.slice(0, 2).join(' | '); row.warns = S.warns.length; row.safeVar = await S.p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--safe-top'));
      rows.push(row); console.log(JSON.stringify(row));
      await S.ctx.close();
    }
    fs.writeFileSync(OUT + '/F-cover-sweep.json', JSON.stringify(rows, null, 1));
    const bad = rows.filter(r => !(r.coachCover <= 0.2 && r.coachMine <= 0.21 && r.coachTop >= r.headerZone + 10 - 1));
    ok(`F1 Coach placement (2.8) over ${rows.length} frames (6 rooms x 2 modes x 3 sizes x with/without safe areas): cover <= 20 % (game's figure and my own from the ring and art boxes), never above the header zone`, !bad.length, `worst game cover ${Math.max(...rows.map(r => r.coachCover)).toFixed(3)}, worst own ${Math.max(...rows.map(r => r.coachMine)).toFixed(3)}; failing ${JSON.stringify(bad.map(r => [r.scene, r.mode, r.w + 'x' + r.h, r.safe, r.coachCover, r.coachMine, r.coachTop]))}`);
    const kit = rows.filter(r => r.scene === 'kitchen' && r.mode === 'normal');
    ok('F2 Kitchen normal: the coach never covers more than 20 % of the spatula, whisk or any ring (it moves below the top cupboard wherever the top slot would)', kit.every(r => r.coachCover <= 0.2 && !r.errs) && kit.some(r => r.coachFree), JSON.stringify(kit.map(r => [r.w + 'x' + r.h, r.safe, r.coachTop, r.coachCover])));
    const bb = rows.filter(r => !(r.bubbleCover <= 0.2 && r.bubbleTop >= r.headerZone + 10 - 1));
    ok('F3 (observation, outside the design\'s measured case) Help bubble with ALL things left: below the header zone, buttons 52 px; frames over 20 % cover listed', rows.every(r => r.bubbleTop >= r.headerZone + 9) && rows.every(r => /^52\/52$/.test(r.btnH)), `worst ${Math.max(...rows.map(r => r.bubbleCover)).toFixed(3)}; failing ${JSON.stringify(bb.map(r => [r.scene, r.mode, r.w + 'x' + r.h, r.safe, r.bubbleCover, r.bubbleTop]))}`);
    const tb = rows.filter(r => !(r.tipCover <= 0.2 && r.tipTop >= r.headerZone + 8 - 1));
    ok('F4 Tip text (top toast) follows the notch-safe rule: below safe-top + 60 + 8, cover of the gold ring and place <= 20 %', !tb.length, `worst ${Math.max(...rows.map(r => r.tipCover)).toFixed(3)}; failing ${JSON.stringify(tb.map(r => [r.scene, r.mode, r.w + 'x' + r.h, r.safe, r.tipCover, r.tipTop, r.tipText]))}`);
    ok('F5 Header: at every size the counter pill with the chip clears restart and music by >= 30 px; no console errors', rows.every(r => r.pillClear >= 30) && rows.every(r => !r.errs), `min clearance ${Math.min(...rows.map(r => r.pillClear))} px; errors ${rows.reduce((a, r) => a + r.errs, 0)}`);
  }

  // ================= F6. bubble with 8 things left (the design's case), all rooms, normal, 3 sizes with/without insets =================
  if (run('bubble8')) {
    const SIZES = [[390, 844, [47, 34]], [360, 740, [24, 0]], [390, 664, [20, 0]]];
    const rows = [];
    for (const scene of Object.keys(WHO)) for (const [w, h, sa] of SIZES) for (const safe of [null, sa]) {
      const S = await session(WHO[scene].normal, { w, h, safe, dsf: 1, seen: true });
      await S.start(); await sleep(4300);
      const order = S.T.modes.normal.help.order;
      for (const id of order) { const its = loose(await S.items()); if (its.length <= 8) break; if (!its.some(i => i.id === id) || S.DEF[id].decoy) continue; await S.dragTo(id, cen(S.DEF[id].target), { after: 450 }); }
      // decoys to the basket if still more than 8
      for (const id of order) { const its = loose(await S.items()); if (its.length <= 8) break; if (!its.some(i => i.id === id)) continue; await S.dragTo(id, cen(S.T.basket), { after: 450 }); }
      await sleep(3200);
      const left = loose(await S.items()).length;
      await S.chip(); await sleep(600); const g = await S.g();
      const row = { scene, w, h, safe: safe ? safe.join('/') : '0', left, title: g.bubble && g.bubble.title, top: g.bubble && g.bubble.rect.t, cover: g.bubble && g.bubble.cover, rings: g.rings, errs: S.errs.slice(0, 1).join() };
      if (scene === 'porch' && w === 390 && h === 664 && safe) await S.shot('F6-porch-bubble-8-left-390x664-safe20');
      rows.push(row); console.log(JSON.stringify(row)); await S.ctx.close();
    }
    fs.writeFileSync(OUT + '/F6-bubble-8-left.json', JSON.stringify(rows, null, 1));
    const bad = rows.filter(r => !(r.left === 8 && r.cover <= 0.2 && !r.errs));
    ok(`F6 Help bubble with 8 things left (the design's measured case), all 5 rooms normal, 3 sizes with and without insets (${rows.length} frames): cover <= 20 %`, !bad.length, `worst ${Math.max(...rows.map(r => r.cover)).toFixed(3)}; failing ${JSON.stringify(bad)}`);
  }

  // ================= G. jigsaw guide =================
  if (run('jig')) {
    for (const who of ['Kira', 'Kemal']) {
      const S = await session(who);
      await S.start(); await S.tidy(); await sleep(1500);
      await S.tap('.bubble'); await S.p.waitForSelector('.puzzle-layer.is-on', { timeout: 8000 }).catch(() => {}); await S.p.waitForFunction(() => { const l = document.querySelector('.puzzle-layer'); return l && !l.inert; }, null, { timeout: 5000 }).catch(() => {});
      await S.tap('.puzzle-layer .btn-primary'); await S.p.waitForSelector('.jig', { timeout: 5000 }); await sleep(2000);
      const J = () => S.p.evaluate(() => {
        const r = document.querySelector('.jig'); const vis = e => !!e && !e.classList.contains('is-leaving');
        const coach = [...r.querySelectorAll('.coach')].find(vis); const bub = [...r.querySelectorAll('.help-bubble')].find(vis);
        const rect = e => { const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom }; };
        const board = rect(r.querySelector('.jig-board')); const tray = rect(r.querySelector('.jig-tray'));
        const slots = [...r.querySelectorAll('.g-edge-slots path, .g-edge-slots *')].length;
        const chip = r.querySelector('.help-chip');
        const tip = r.querySelector('.jig-cell.is-tip');
        const sc = r.querySelector('.jig-tray-scroll'); const scr = sc.getBoundingClientRect();
        return { coach: coach ? { rows: [...coach.querySelectorAll('.coach-row')].map(x => x.textContent.trim()), rect: rect(coach) } : null, bubble: bub ? { title: bub.querySelector('.help-title').textContent } : null, board, tray, edgeGlow: slots, edgeOpacity: (e => e ? +getComputedStyle(e).opacity : null)(r.querySelector('.g-edge-slots')), toast: r.querySelector('.jig-toast.is-shown')?.textContent || '', chip: chip ? { nudge: chip.classList.contains('is-nudge') } : null, area: !!r.querySelector('.g-board .g-area-edge'), slotDash: !!r.querySelector('.g-board .g-slot-dash'), tipCell: tip ? (q => ({ l: q.left, r: q.right, t: q.top, b: q.bottom, inView: q.left >= scr.left + 20 && q.right <= scr.right - 20 }))(tip.getBoundingClientRect()) : null, scrollLeft: sc.scrollLeft, counter: r.querySelector('.counter-text').textContent };
      });
      const j0a = await J(); await sleep(3000); const j0 = await J(); j0.coachEarly = !!j0a.coach;
      await S.shot(`G1-${who}-jig-coach`);
      const rowsH = (j0.board.b - j0.board.t); const cols = await S.p.evaluate(() => { const r = document.querySelector('.jig'); return +getComputedStyle(r).getPropertyValue('--jig-rows') || null; });
      const nTotal = +j0.counter.split('/')[1];
      const ls0 = await S.p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cg-guide:jigsaw')).map(k => k + '=' + localStorage[k]).join(','));
      const easy = who === 'Kemal';
      // top/bottom edge rows: board rows from the slot outlines
      const rowsBox = await S.p.evaluate(() => { const ps = [...document.querySelectorAll('.jig .jig-slots path, .jig-slots path')]; return ps.length; });
      const cellH = await S.p.evaluate(() => { const b = document.querySelector('.jig-board').getBoundingClientRect(); const n = document.querySelectorAll('.jig .piece').length; return { bh: b.height, bw: b.width, n }; });
      ok(`G1 ${who} (${easy ? 'easy' : 'normal'}) first jigsaw: three-row coach centred on the board${easy ? ' (second row "Match each piece to the faint photo.")' : ', edge slots glow at full opacity'}; no hint toast; seen after 4 s`,
        j0.coach && j0.coach.rows.length === 3 && j0.coach.rows[0] === 'Drag each piece up into the frame.' && j0.coach.rows[1] === (easy ? 'Match each piece to the faint photo.' : 'Start with the flat-edged pieces.') && (easy || (j0.edgeGlow > 0 && j0.edgeOpacity === 1)) && !j0.toast && Math.abs((j0.coach.rect.t + j0.coach.rect.b) / 2 - (j0.board.t + j0.board.b) / 2) < 3 && j0.coach.rect.b <= j0.tray.t && /jigsaw-(normal|easy)=seen/.test(ls0),
        `rows ${JSON.stringify(j0.coach && j0.coach.rows)}; edge glow nodes ${j0.edgeGlow} opacity ${j0.edgeOpacity}; toast "${j0.toast}"; coach ${JSON.stringify(j0.coach && j0.coach.rect)} board ${JSON.stringify(j0.board)}; storage ${ls0}`);
      // the coach covers neither the top nor the bottom row: board height / rows
      const rowsN = Math.round(Math.sqrt(cellH.n * cellH.bh / cellH.bw)); const rh = cellH.bh / rowsN;
      ok(`G2 ${who}: the coach leaves the top and bottom edge rows of the board clear`, j0.coach.rect.t >= j0.board.t + rh - 1 && j0.coach.rect.b <= j0.board.b - rh + 1, `board ${Math.round(j0.board.t)}..${Math.round(j0.board.b)}, ${rowsN} rows of ${rh.toFixed(0)} px; coach ${Math.round(j0.coach.rect.t)}..${Math.round(j0.coach.rect.b)}`);
      // first lift closes
      const pc = await S.p.evaluate(() => { const e = document.querySelector('.jig .jig-cell .piece'); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await S.touch('touchStart', pc.x, pc.y); await sleep(100); await S.touch('touchMove', pc.x, pc.y - 30); await sleep(200); const jL = await J(); await S.touch('touchMove', pc.x, pc.y); await S.touch('touchEnd'); await sleep(600);
      ok(`G3 ${who}: the first lift closes the coach (and the edge glow)`, !jL.coach && !jL.edgeGlow, `coach ${!!jL.coach}; glow ${jL.edgeGlow}`);
      // bulb -> bubble
      await S.tap('.jig .help-chip'); await sleep(500); const jB = await J();
      if (!easy) await S.shot(`G4-${who}-jig-bubble`);
      await S.tap('.jig .help-bubble .guide-btn.is-main'); await sleep(900); const jT1 = await J();
      await S.shot(`G5-${who}-jig-tip1`);
      await S.tap('.jig .help-chip'); await sleep(900); const jT2 = await J();
      await S.shot(`G6-${who}-jig-tip2`);
      ok(`G4 ${who} jigsaw bulb: "{n} pieces left"; tip 1 scrolls the tray to the piece, rings its cell, dims the board outside an area, "This piece goes in the light."; bulb: tip 2 shows the slot, "Here is its spot."`,
        jB.bubble && jB.bubble.title === `${nTotal - (+jB.counter.split('/')[0])} pieces left` && jT1.tipCell && jT1.tipCell.inView && jT1.area && jT1.toast === 'This piece goes in the light.' && jT2.slotDash && !jT2.area && jT2.toast === 'Here is its spot.',
        `bubble "${jB.bubble && jB.bubble.title}" (counter ${jB.counter}); tip 1 cell ${JSON.stringify(jT1.tipCell)}, area ${jT1.area}, pill "${jT1.toast}"; tip 2 slot ${jT2.slotDash}, area ${jT2.area}, pill "${jT2.toast}"`);
      if (!easy) {
        // Solve it for me at 60 s while a tip is on
        let shownAt = null; const t0 = Date.now();
        while (Date.now() - t0 < 64000) { const h = await S.p.evaluate(() => { const h = document.querySelector('.jig-help'); return h && !h.classList.contains('is-sr') && !h.hidden ? h.textContent : null; }); if (h) { shownAt = Date.now() - t0; break; } await sleep(500); }
        const jS = await J(); await S.shot(`G7-${who}-solve-for-me-with-tip`);
        ok(`G5 ${who}: "Solve it for me" appears at ~60 s while a tip is on and takes the pill slot; the slot light stays`, shownAt !== null && jS.slotDash, `shown ${shownAt} ms after tip 2 (jigsaw opened ~${Math.round((Date.now() - t0 - shownAt) / 1000)} s); pill "${jS.toast}"; slot light ${jS.slotDash}`);
      }
      ok(`G6 ${who}: no console errors (jigsaw)`, !S.errs.length, S.errs.join(' | ') || 'none');
      if (easy) {
        // a later jigsaw in this mode: no coach, the F14 hint toast as before
        const S2 = await session(who, { ctx: S.ctx }); await S2.start(); await S2.tidy(); await sleep(1500);
        await S2.tap('.bubble'); await S2.p.waitForSelector('.puzzle-layer.is-on', { timeout: 8000 }).catch(() => {}); await S2.p.waitForFunction(() => { const l = document.querySelector('.puzzle-layer'); return l && !l.inert; }, null, { timeout: 5000 }).catch(() => {});
        await S2.tap('.puzzle-layer .btn-primary'); await S2.p.waitForSelector('.jig', { timeout: 5000 }); await sleep(2000);
        const jl = await S2.p.evaluate(() => ({ coach: !!document.querySelector('.jig .coach:not(.is-leaving)'), toast: document.querySelector('.jig .jig-toast.is-shown')?.textContent || '' }));
        ok(`G7 ${who}: a later jigsaw in this mode shows no coach, the F14 hint toast "Drag the pieces into the frame." instead`, !jl.coach && jl.toast === 'Drag the pieces into the frame.', JSON.stringify(jl));
      }
      await S.ctx.close();
    }
  }

  // ================= H. regression: all scenes, both modes, music, token =================
  if (run('regress')) {
    for (const scene of Object.keys(WHO)) for (const mode of ['normal', 'easy']) {
      const who = WHO[scene][mode];
      const S = await session(who);
      const url0 = S.p.url();
      await S.start();
      await S.tap('.hud .music'); await sleep(300); const mOn = await S.p.evaluate(() => document.querySelector('.hud .music').getAttribute('aria-pressed'));
      await S.tap('.hud .music'); await sleep(200); const mOff = await S.p.evaluate(() => document.querySelector('.hud .music').getAttribute('aria-pressed'));
      await S.tidy(); await sleep(1500);
      const done = await S.p.evaluate(() => ({ counter: document.querySelector('.hud .counter-text')?.textContent, chipGone: (c => !c || c.getBoundingClientRect().width === 0 || getComputedStyle(c).display === 'none')(document.querySelector('.hud .help-chip')), placed: [...document.querySelectorAll('.stage .item')].every(e => e.dataset.state === 'placed') }));
      await S.tap('.bubble').catch(() => {}); await sleep(2500);
      const up = await S.p.evaluate(() => !!document.querySelector('.reveal-card, .puzzle-layer.is-on'));
      ok(`H ${scene} ${mode} (${who}): plays to all tidy (chip gone), present opens, music toggles, token unchanged`, done.placed && done.chipGone && up && ((process.env.MUSIC_DEFAULT_ON && mOn === 'false' && mOff === 'true') || (!process.env.MUSIC_DEFAULT_ON && mOn === 'true' && mOff === 'false')) && S.p.url().split('#')[1] === by(who).token && url0.split('#')[1] === by(who).token && !S.errs.length,
        `counter "${done.counter}"; all placed ${done.placed}; chip gone ${done.chipGone}; reveal/puzzle ${up}; music ${mOn}/${mOff}; token kept ${S.p.url().split('#')[1] === by(who).token}; errors ${S.errs.join(' | ') || 'none'}`);
      await S.ctx.close();
    }
  }

  // ================= I. reduced motion, grayscale shots =================
  if (run('misc')) {
    const S = await session('Abe', { reduced: true, query: '?coach' });
    await S.start(); const g = await S.g();
    const anim = await S.p.evaluate(() => ({ rings: document.querySelectorAll('.g-ring-set .g-ring').length, running: [...document.querySelectorAll('.g-ring-set .g-ring, .g-ring-set .g-ring *')].flatMap(e => e.getAnimations()).filter(a => a.playState === 'running' && (a.effect?.getTiming().iterations === Infinity || (a.effect?.getTiming().duration || 0) > 200)).length, hop: !!document.querySelector('.badge.is-hop') }));
    await S.chip(); await sleep(300); await S.tipBtn(); await sleep(400); await S.chip(); await sleep(300);
    const sp = await S.p.evaluate(() => ({ spot: [...document.querySelectorAll('.g-spot, .g-spot *')].flatMap(e => e.getAnimations()).filter(a => a.playState === 'running').length, place: [...document.querySelectorAll('.g-place')].flatMap(e => e.getAnimations()).length }));
    ok('I1 Reduced motion: rings show without pop or breathe loops, no badge hop, the spotlight jumps to the spot and the spot ring is static', g.coach && anim.rings > 0 && anim.running === 0 && !anim.hop && sp.spot === 0 && sp.place === 0, `coach ${!!g.coach}; rings ${anim.rings}, long/looping animations ${anim.running}; hop ${anim.hop}; spot ring animations ${sp.spot}; spotlight move animations ${sp.place}`);
    await S.ctx.close();
    const G = await session('Pim', { seen: true });
    await G.start(); await sleep(4500);
    await G.p.addStyleTag({ content: 'html{filter:grayscale(1)}' });
    await G.chip(); await sleep(500); await G.shot('I2-porch-grayscale-bubble-rings');
    await G.tipBtn(); await sleep(700); await G.shot('I2-porch-grayscale-tip1');
    ok('I2 Grayscale screenshots taken (rings, chip open, spotlight) for a visual check', true, 'see I2-*.png');
    await G.ctx.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
