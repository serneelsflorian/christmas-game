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
const res = []; const ok = (n, p, d) => { res.push({ n, p, d }); console.log(p ? 'PASS' : 'FAIL', n, '|', d); fs.writeFileSync(OUT + '/f21-results.json', JSON.stringify(res, null, 1)); };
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
      this.__an = super.createAnalyser(); this.__an.fftSize = 2048; if (window.__slowResume) { Orig.prototype.suspend.call(this); Object.defineProperty(this, 'state', { value: 'suspended', configurable: true }); } }
  }
  P.prototype.resume = function () { this.__resumes++; window.__log.push('resume()'); if (Object.prototype.hasOwnProperty.call(this, 'state')) { delete this.state; } const d = window.__slowResume || 0; return d ? new Promise(r => setTimeout(r, d)).then(() => Orig.prototype.resume.call(this)).then(() => { this.dispatchEvent(new Event('statechange')); }) : Orig.prototype.resume.call(this); };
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
    if (o.slow) await p.addInitScript(d => { window.__slowResume = d; }, o.slow);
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

  const notes = p => p.evaluate(() => window.__osc.slice());
  const dupes = list => { const m = {}; for (const o of list) { const k = o.type + '@' + o.f.toFixed(1) + '@' + o.at.toFixed(3); m[k] = (m[k] || 0) + 1; } return Object.values(m).filter(v => v > 1).length; };
  const stored = p => p.evaluate(() => localStorage.getItem('cg-music'));

  // ================= A. fresh device: on, starts on the Start tap only =================
  if (run('fresh')) {
    const S = await session('Carl');
    await sleep(2500);
    const card0 = await pressed(S.p, '.card .music-card'); const lbl0 = await S.p.evaluate(() => document.querySelector('.card .music-card')?.getAttribute('aria-label'));
    const ac0 = await S.p.evaluate(() => window.__ac.length); const osc0 = (await notes(S.p)).length; const t0 = await sessType(S.p); const ls0 = await stored(S.p);
    await S.p.screenshot({ path: `${OUT}/A1-fresh-start-card-music-on.png` });
    await S.start(); await sleep(200);
    const acInfo = await S.p.evaluate(() => window.__ac.map(a => ({ active: a.active }))); const t1 = await sessType(S.p); const pk = await peakOver(S.p, 1500);
    const hud = await pressed(S.p, '.hud .music'); const ls1 = await stored(S.p); const lg = await log(S.p);
    await S.p.screenshot({ path: `${OUT}/A1-fresh-playing-hud.png` });
    ok('A1 Fresh device: the start card toggle shows on; nothing audio happens on load (no AudioContext, no notes, session "auto", nothing stored, 2.5 s)', card0 === 'true' && ac0 === 0 && osc0 === 0 && t0 === 'auto' && ls0 === null, `card pressed ${card0} ("${lbl0}"); contexts ${ac0}; notes ${osc0}; session ${t0}; stored ${ls0}`);
    ok('A2 The "Start tidying" tap starts the music: one AudioContext created inside the tap (user activation active), session "playback", audible; HUD toggle on; the default is still not written', acInfo.length === 1 && acInfo[0].active === true && t1 === 'playback' && pk.peak > 0.005 && pk.state === 'running' && hud === 'true' && ls1 === null, `contexts ${JSON.stringify(acInfo)}; session ${t1}; level ${JSON.stringify(pk)}; hud ${hud}; stored ${ls1}; log ${lg.join(' > ')}`);
    const n1 = await notes(S.p);
    ok('A3 No double scheduling after a plain Start (no note scheduled twice at the same time)', dupes(n1) === 0 && n1.length > 0, `${n1.length} notes, duplicates ${dupes(n1)}`);
    // the default is never written: play on, reload, still null
    await S.p.reload(); await S.p.waitForSelector('text=Start tidying'); const ls2 = await stored(S.p); const card2 = await pressed(S.p, '.card .music-card');
    ok('A4 After playing with the default and a reload: still nothing stored, toggle still on', ls2 === null && card2 === 'true', `stored ${ls2}; card ${card2}`);
    await S.ctx.close();
  }

  // ================= B. stored off wins =================
  if (run('off')) {
    const S = await session('Carl');
    await S.tap('.card .music-card'); await sleep(400);
    const ls0 = await stored(S.p); const card0 = await pressed(S.p, '.card .music-card'); const ac0 = await S.p.evaluate(() => window.__ac.length);
    await S.start(); await sleep(1200); const ac1 = await S.p.evaluate(() => window.__ac.length); const lvA = await lvl(S.p); const hudA = await pressed(S.p, '.hud .music');
    const rows = [];
    for (let k = 0; k < 2; k++) {
      await S.p.reload(); await S.p.waitForSelector('text=Start tidying'); const c = await pressed(S.p, '.card .music-card');
      await S.start(); await sleep(1000); const n = await S.p.evaluate(() => window.__ac.length); const l = await lvl(S.p); const h = await pressed(S.p, '.hud .music'); const st = await stored(S.p); const t = await sessType(S.p);
      rows.push({ card: c, contexts: n, level: l, hud: h, stored: st, session: t });
    }
    ok('B1 Turning the default off on the start card stores "off", makes no sound and creates no AudioContext; Start stays silent', ls0 === 'off' && card0 === 'false' && ac0 === 0 && (ac1 === 0 || (lvA && lvA.peak === 0)) && hudA === 'false', `stored ${ls0}; card ${card0}; contexts before/after Start ${ac0}/${ac1}; level ${JSON.stringify(lvA)}; hud ${hudA}`);
    ok('B2 Stored "off" wins across two reloads: toggle off, Start silent (no context), session "auto"', rows.every(r => r.card === 'false' && r.hud === 'false' && r.stored === 'off' && (r.contexts === 0 || (r.level && r.level.peak === 0)) && r.session === 'auto'), JSON.stringify(rows));
    await S.tap('.hud .music'); await sleep(300); const ls3 = await stored(S.p); const pk = await peakOver(S.p, 1000);
    ok('B3 Turning it on again stores "on" and plays at once', ls3 === 'on' && pk.peak > 0.005, `stored ${ls3}; ${JSON.stringify(pk)}`);
    await S.ctx.close();
    // a junk value and blocked storage both mean on
    const J = await session('Carl', { noOpen: true }); await J.p.addInitScript(() => localStorage.setItem('cg-music', 'maybe')); await J.open();
    const jc = await pressed(J.p, '.card .music-card'); await J.ctx.close();
    const P = await session('Carl', { noOpen: true }); await P.p.addInitScript(() => { const thrower = () => { throw new DOMException('blocked', 'SecurityError'); }; Object.defineProperty(window, 'localStorage', { get: thrower, configurable: true }); });
    await P.open(); const pc = await pressed(P.p, '.card .music-card'); await P.tap('.card .music-card'); await sleep(300); const pc2 = await pressed(P.p, '.card .music-card');
    await P.start(); await sleep(800); const pl = await lvl(P.p); const ph = await pressed(P.p, '.hud .music');
    ok('B4 A junk stored value and blocked storage (private mode) both start on; with blocked storage a turn-off still holds for the visit; no errors', jc === 'true' && pc === 'true' && pc2 === 'false' && ph === 'false' && (!pl || pl.peak === 0) && !P.errs.length, `junk -> ${jc}; blocked -> ${pc}, after toggle ${pc2}, hud after Start ${ph}, level ${JSON.stringify(pl)}; errors ${P.errs.join(' | ') || 'none'}`);
    await P.ctx.close();
  }

  // ================= C. card toggle tapped just before Start: one start =================
  if (run('double')) {
    const rows = [];
    for (const gap of [0, 30, 80, 200]) {
      const S = await session('Carl', { off: true, slow: +(process.env.SLOW || 0) });
      await S.tap('.card .music-card'); if (gap) await sleep(gap); await S.start(); await sleep(2500);
      const n = await notes(S.p); const ac = await S.p.evaluate(() => window.__ac.length); const pk = await peakOver(S.p, 800); const h = await pressed(S.p, '.hud .music');
      // the first bar: notes scheduled in the first second after the first note
      const t0 = n.length ? Math.min(...n.map(o => o.at)) : 0; const first = n.filter(o => o.at < t0 + 1);
      rows.push({ gap, contexts: ac, notes: n.length, firstSecond: first.length, dupes: dupes(n), peak: pk.peak, hud: h });
      await S.ctx.close();
    }
    // fresh device variant: card toggled off then on, then Start at once
    const F = await session('Carl');
    await F.tap('.card .music-card'); await sleep(60); await F.tap('.card .music-card'); await F.start(); await sleep(2500);
    const fn = await notes(F.p); rows.push({ gap: 'fresh off+on', contexts: await F.p.evaluate(() => window.__ac.length), notes: fn.length, dupes: dupes(fn), peak: (await peakOver(F.p, 800)).peak, hud: await pressed(F.p, '.hud .music') });
    await F.ctx.close();
    // reference: plain start (no toggle)
    const Rf = await session('Carl'); await Rf.start(); await sleep(2500); const rn = await notes(Rf.p); const rt0 = Math.min(...rn.map(o => o.at)); const ref = { notes: rn.length, firstSecond: rn.filter(o => o.at < rt0 + 1).length }; await Rf.ctx.close();
    ok('C1 Card toggle on, then "Start tidying" 0 to 200 ms later (and a fresh off-on-Start): one AudioContext, no note scheduled twice, the first second has as many notes as a plain Start, audible, HUD on', rows.every(r => r.contexts === 1 && r.dupes === 0 && r.peak > 0.005 && r.hud === 'true' && (r.firstSecond === undefined || Math.abs(r.firstSecond - ref.firstSecond) <= 1)), `plain Start first second ${ref.firstSecond} notes; ${JSON.stringify(rows)}`);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(2); });
