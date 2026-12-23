// F17 music audio session + interruption (PR 51). Base: f15test.cjs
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
const res = []; const ok = (n, p, d) => { res.push({ n, p, d }); console.log(p ? 'PASS' : 'FAIL', n, '|', d); fs.writeFileSync(OUT + '/f17-on-pr59-results.json', JSON.stringify(res, null, 1)); };
let calls = 0;
const NET = [];
// audio probe: counts AudioContexts (with the user-activation state at creation), taps the destination
// with an analyser for a level reading, and logs every oscillator start (type, freq, at, clock)
const AUDIO_PROBE = () => {
  window.__log = [];
  const sess = { _t: 'auto' }; Object.defineProperty(sess, 'type', { get() { return this._t; }, set(v) { this._t = v; window.__log.push('session=' + v); } });
  Object.defineProperty(navigator, 'audioSession', { value: sess, configurable: true });
  const Orig = window.AudioContext; window.__ac = []; window.__osc = []; window.__acEarly = 0;
  class P extends Orig {
    constructor(...a) { super(...a); window.__log.push('new AudioContext'); this.__resumes = 0; const ua = navigator.userActivation; window.__ac.push({ ctx: this, t: performance.now(), active: ua ? ua.isActive : null, been: ua ? ua.hasBeenActive : null });
      this.__an = super.createAnalyser(); this.__an.fftSize = 2048; }
  }
  P.prototype.resume = function () { this.__resumes++; window.__log.push('resume()'); if (Object.prototype.hasOwnProperty.call(this, 'state')) { delete this.state; } return Orig.prototype.resume.call(this); };
  // iOS-style outside interruption: report 'interrupted' (Chromium has no such state) and really stop the sound
  window.__interrupt = async () => { const a = window.__ac[window.__ac.length - 1].ctx; await Orig.prototype.suspend.call(a); Object.defineProperty(a, 'state', { value: 'interrupted', configurable: true }); a.dispatchEvent(new Event('statechange')); window.__log.push('INTERRUPTED'); };
  // a plain suspend we did not ask for (not an outside interruption)
  window.__suspendOutside = async () => { const a = window.__ac[window.__ac.length - 1].ctx; await Orig.prototype.suspend.call(a); window.__log.push('SUSPENDED'); };
  window.AudioContext = P; window.webkitAudioContext = P;
  const conn = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dst, ...r) { const out = conn.call(this, dst, ...r); if (dst && dst === this.context.destination && this.context.__an) conn.call(this, this.context.__an); return out; };
  const st = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (at = 0) { window.__osc.push({ type: this.type, f: this.frequency.value, at, now: this.context.currentTime, wall: performance.now() }); return st.call(this, at); };
  window.__level = () => { const a = window.__ac[window.__ac.length - 1]; if (!a) return null; const d = new Float32Array(2048); a.ctx.__an.getFloatTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); return { state: a.ctx.state, peak: +m.toFixed(4), n: window.__ac.length }; };
};
const sl = x => x === 'loose' || x === 'moving';
const cen = b => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

(async () => {
  const R = await import(REPO + '/src/rules.ts');
  const OCC = R.frontOccluders(T);
  const b = await chromium.launch();

  async function session(name, o = {}) {
    if (calls + 3 > 48) { execSync(process.env.RESTART); calls = 0; } calls += 3;
    const ctx = o.ctx || await b.newContext({ ...devices['iPhone 13'], viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: 2, ...(o.reduced ? { reducedMotion: 'reduce' } : {}) });
    const p = await ctx.newPage(); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { window.__cancels = 0; window.addEventListener('pointercancel', () => window.__cancels++, true); });
    await p.addInitScript(AUDIO_PROBE);
    if (o.off) await p.addInitScript(() => localStorage.setItem('cg-music', 'off')); // F21: the old default, so the F17 flows (turn on by a tap) run unchanged
    p.on('request', r => NET.push({ url: r.url(), type: r.resourceType() }));
    p.on('response', r => { const ct = r.headers()['content-type'] || ''; if (/audio|ogg|mpeg/.test(ct)) NET.push({ url: r.url(), type: 'AUDIO-CT ' + ct }); });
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

  const lvl = p => p.evaluate(() => window.__level());
  const peakOver = async (p, ms = 1200) => { let m = 0, st = ''; for (let t = 0; t < ms; t += 100) { const l = await lvl(p); if (l) { m = Math.max(m, l.peak); st = l.state; } await sleep(100); } return { peak: +m.toFixed(4), state: st }; };
  const btn = (p, sel) => p.evaluate(sel => { const b = document.querySelector(sel); if (!b) return null; const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { pressed: b.getAttribute('aria-pressed'), label: b.getAttribute('aria-label'), icon: b.dataset.icon, playing: b.classList.contains('is-playing'), box: [r.left, r.top, r.width, r.height].map(Math.round), bg: cs.backgroundColor, visible: r.width > 0 && cs.visibility !== 'hidden' && !b.closest('[inert]') }; }, sel);
  const toastTxt = p => p.evaluate(() => [...document.querySelectorAll('.toast.is-shown, .jig-toast.is-shown, .jig-toast')].map(t => t.textContent).filter(Boolean).join(' | '));
  const ls = p => p.evaluate(() => localStorage.getItem('cg-music'));
  const oscGaps = (list) => { const tri = list.filter(o => o.type === 'triangle').map(o => o.at).sort((a, b) => a - b); let min = 99; for (let i = 1; i < tri.length; i++) min = Math.min(min, tri[i] - tri[i - 1]); return { notes: tri.length, minGap: +min.toFixed(3) }; };

  const log = p => p.evaluate(() => window.__log.slice());
  const sessType = p => p.evaluate(() => navigator.audioSession.type);
  const pressed = (p, sel) => p.evaluate(sel => document.querySelector(sel)?.getAttribute('aria-pressed'), sel);
  const resumes = p => p.evaluate(() => window.__ac.at(-1)?.ctx.__resumes ?? 0);

  // ================= A. session type follows the music =================
  if (run('session')) {
    const S = await session('Carl', { off: true });
    const t0 = await sessType(S.p);
    await S.start(); await sleep(500);
    await S.tap('.hud .music'); await sleep(300);
    const lg1 = await log(S.p); const t1 = await sessType(S.p); const on1 = await peakOver(S.p, 1200);
    await S.tap('.hud .music'); await sleep(200); const tMid = await sessType(S.p); await sleep(600);
    const t2 = await sessType(S.p); const off = await lvl(S.p);
    await S.tap('.hud .music'); await sleep(300); const t3 = await sessType(S.p); const on2 = await peakOver(S.p, 1000);
    const lgAll = await log(S.p);
    ok('A1 Audio session: "auto" before; "playback" set before the AudioContext is created, inside the tap; music audible; after off it stays "playback" through the 400 ms fade, then goes back to "auto" once suspended; on again: "playback" again (same context)', t0 === 'auto' && lg1.indexOf('session=playback') > -1 && lg1.indexOf('session=playback') < lg1.indexOf('new AudioContext') && t1 === 'playback' && on1.peak > 0.005 && tMid === 'playback' && t2 === 'auto' && off.state === 'suspended' && t3 === 'playback' && on2.peak > 0.005 && on2.state === 'running' && lgAll.filter(x => x === 'new AudioContext').length === 1, `before ${t0}; on ${t1} ${JSON.stringify(on1)}; 200 ms after off ${tMid}; 800 ms after off ${t2} (${off.state}); on again ${t3} ${JSON.stringify(on2)}; log ${lgAll.join(' > ')}`);
    await S.ctx.close();
    // remembered on: the session is set on the Start tap, not on load
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
    const R = await session('Carl', { ctx, noOpen: true });
    await R.p.addInitScript(() => localStorage.setItem('cg-music', 'on'));
    await R.open(); await sleep(1500); const tl = await sessType(R.p); const lgl = await log(R.p);
    await R.start(); await sleep(300); const ts = await sessType(R.p); const pl = await peakOver(R.p, 1000);
    const card = await pressed(R.p, '.hud .music');
    ok('A2 Remembered on: on load the session stays "auto" and no context exists; the "Start tidying" tap sets "playback" and plays; toggle shows on', tl === 'auto' && lgl.length === 0 && ts === 'playback' && pl.peak > 0.005 && card === 'true', `on load ${tl} log [${lgl}]; after Start ${ts} ${JSON.stringify(pl)}; hud ${card}`);
    await ctx.close();
  }

  // ================= B. interruption from outside =================
  if (run('interrupt')) {
    const S = await session('Carl', { off: true });
    await S.start(); await sleep(400);
    await S.tap('.hud .music'); await sleep(1400);
    await S.p.evaluate(() => window.__interrupt()); await sleep(300);
    const r0 = await resumes(S.p); const st0 = await lvl(S.p); const hud0 = await pressed(S.p, '.hud .music');
    // stray taps: on the floor, a tap on an item (no drag), a drag and drop of an item, a keypress
    await S.touch('touchStart', 200, 820); await sleep(40); await S.touch('touchEnd'); await sleep(300);
    const g = await S.grabPoint('teddy'); await S.touch('touchStart', g.x, g.y); await sleep(60); await S.touch('touchEnd'); await sleep(400);
    await S.dragTo('teddy', cen(DEF['teddy'].target)); await sleep(300);
    await S.p.keyboard.press('Tab'); await sleep(300);
    const r1 = await resumes(S.p); const st1 = await peakOver(S.p, 800); const hud1 = await pressed(S.p, '.hud .music');
    await S.p.screenshot({ path: `${OUT}/B1-interrupted-after-stray-taps.png` });
    // the toggle brings it back (revive, not off)
    await S.tap('.hud .music'); await sleep(300);
    const r2 = await resumes(S.p); const st2 = await peakOver(S.p, 1200); const hud2 = await pressed(S.p, '.hud .music'); const ls2 = await S.p.evaluate(() => localStorage.getItem('cg-music')); const t2 = await sessType(S.p);
    ok('B1 Interrupted from outside: music stays on (toggle pressed) but silent; stray taps (floor, a tap on an item, a drag and drop, a key) never call resume(); one tap on the toggle brings it back (still on, "playback", audible) instead of turning it off', st0.state === 'interrupted' && hud0 === 'true' && r1 === r0 && st1.state === 'interrupted' && hud1 === 'true' && r2 > r1 && st2.state === 'running' && st2.peak > 0.005 && hud2 === 'true' && ls2 === 'on' && t2 === 'playback', `after interrupt ${JSON.stringify(st0)}, resume() calls ${r0}; after stray taps ${r1} calls, ${JSON.stringify(st1)}, hud ${hud1}; after toggle ${r2} calls, ${JSON.stringify(st2)}, hud ${hud2}, stored ${ls2}, session ${t2}`);
    // a second interruption, then the toggle twice: first revives, second turns off
    await S.p.evaluate(() => window.__interrupt()); await sleep(300);
    await S.tap('.hud .music'); await sleep(900); const a1 = await lvl(S.p); const h1 = await pressed(S.p, '.hud .music');
    await S.tap('.hud .music'); await sleep(900); const a2 = await lvl(S.p); const h2 = await pressed(S.p, '.hud .music'); const t3 = await sessType(S.p);
    ok('B2 After a second interruption: the toggle revives it; the next tap turns it off (session back to "auto")', a1.state === 'running' && h1 === 'true' && a2.state === 'suspended' && h2 === 'false' && t3 === 'auto', `revive ${JSON.stringify(a1)} ${h1}; off ${JSON.stringify(a2)} ${h2} session ${t3}`);
    // plain suspend (not interrupted): any tap brings it back
    await S.tap('.hud .music'); await sleep(1200);
    await S.p.evaluate(() => window.__suspendOutside()); await sleep(300); const s0 = await lvl(S.p);
    await S.touch('touchStart', 200, 820); await sleep(40); await S.touch('touchEnd'); const s1 = await peakOver(S.p, 1000);
    ok('B3 A plain "suspended" stop (not an outside interruption) still resumes on the next tap anywhere', s0.state === 'suspended' && s1.state === 'running' && s1.peak > 0.005, `suspended ${JSON.stringify(s0)}; after a floor tap ${JSON.stringify(s1)}`);
    await S.ctx.close();
    // interrupted on the start card: "Start tidying" brings it back
    const C = await session('Carl', { off: true });
    await C.tap('.card .music-card'); await sleep(1200);
    await C.p.evaluate(() => window.__interrupt()); await sleep(300);
    await C.touch('touchStart', 30, 30); await sleep(40); await C.touch('touchEnd'); await sleep(300);
    const c0 = await lvl(C.p); const cr0 = await resumes(C.p);
    await C.start(); const c1 = await peakOver(C.p, 1200); const cr1 = await resumes(C.p);
    ok('B4 Interrupted on the start card: a stray tap does not resume; the "Start tidying" tap does (audible, toggle on)', c0.state === 'interrupted' && cr1 > cr0 && c1.state === 'running' && c1.peak > 0.005 && (await pressed(C.p, '.hud .music')) === 'true', `after stray tap ${JSON.stringify(c0)} (${cr0} resumes); after Start ${JSON.stringify(c1)} (${cr1} resumes)`);
    // hidden while interrupted, then visible: still waits for the toggle
    await C.p.evaluate(() => window.__interrupt()); await sleep(200);
    await C.p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(400);
    await C.p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await sleep(500);
    const v0 = await lvl(C.p); const vr0 = await resumes(C.p);
    await C.touch('touchStart', 200, 820); await sleep(40); await C.touch('touchEnd'); await sleep(400); const vr1 = await resumes(C.p);
    await C.tap('.hud .music'); const v1 = await peakOver(C.p, 1200);
    ok('B5 Interrupted, page hidden and shown again: no automatic resume and no resume on a stray tap; the toggle brings it back', v0.state === 'interrupted' && vr1 === vr0 && v1.state === 'running' && v1.peak > 0.005, `after show ${JSON.stringify(v0)}; resumes ${vr0} -> ${vr1} after a stray tap; after toggle ${JSON.stringify(v1)}`);
    await C.ctx.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(2); });
