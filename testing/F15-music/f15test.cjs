// F15 music (PR 40). Helpers copied from f12test.cjs.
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
const res = []; const ok = (n, p, d) => { res.push({ n, p, d }); console.log(p ? 'PASS' : 'FAIL', n, '|', d); fs.writeFileSync(OUT + '/f15-results.json', JSON.stringify(res, null, 1)); };
let calls = 0;
const NET = [];
// audio probe: counts AudioContexts (with the user-activation state at creation), taps the destination
// with an analyser for a level reading, and logs every oscillator start (type, freq, at, clock)
const AUDIO_PROBE = () => {
  const Orig = window.AudioContext; window.__ac = []; window.__osc = []; window.__acEarly = 0;
  class P extends Orig {
    constructor(...a) { super(...a); const ua = navigator.userActivation; window.__ac.push({ ctx: this, t: performance.now(), active: ua ? ua.isActive : null, been: ua ? ua.hasBeenActive : null });
      this.__an = super.createAnalyser(); this.__an.fftSize = 2048; }
  }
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

  // ================= 1. off by default, toggles in three places =================
  if (run('off')) {
    const S = await session('Carl');
    await sleep(2000);
    const card = await btn(S.p, '.card .music-card');
    const pre = await S.p.evaluate(() => ({ ac: window.__ac.length, ls: localStorage.getItem('cg-music') }));
    const eyebrow = await S.p.evaluate(() => { const c = document.querySelector('.card'); const b = c.querySelector('.music-card').getBoundingClientRect(); const texts = [...c.querySelectorAll('p, h1, h2, .eyebrow')].filter(e => !e.contains(c.querySelector('.music-card'))).map(e => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 24), r: [r.left, r.top, r.right, r.bottom].map(Math.round) }; }); return { btn: [b.left, b.top, b.right, b.bottom].map(Math.round), texts }; });
    await S.p.screenshot({ path: `${OUT}/A1-start-card-music-off.png` });
    await S.start(); await sleep(1500);
    const hud = await btn(S.p, '.hud .music');
    const post = await S.p.evaluate(() => ({ ac: window.__ac.length, osc: window.__osc.length, hudOrder: [...document.querySelector('.hud').children].map(e => e.className.split(' ')[0] + (e.classList.contains('music') ? '.music' : '')) }));
    await S.p.screenshot({ path: `${OUT}/A2-room-hud-music-off.png` });
    ok('1a Off by default: no AudioContext and no oscillator before a tap on the toggle (start card 2 s, then "Start tidying" and 1.5 s in the room); nothing stored', pre.ac === 0 && post.ac === 0 && post.osc === 0 && pre.ls === null, `before start ${JSON.stringify(pre)}; after start ${JSON.stringify(post)}`);
    ok('1b Toggles on the start card (top-right, aria-label Music, pressed false, off icon) and in the room HUD right slot ([restart] [counter] [music])', card && card.label === 'Music' && card.pressed === 'false' && card.icon === 'off' && hud && hud.label === 'Music' && hud.pressed === 'false' && hud.icon === 'off' && hud.visible && hud.box[2] === 44 && /music/.test(post.hudOrder[2] || ''), `card ${JSON.stringify(card)}; hud ${JSON.stringify(hud)}; hud order ${post.hudOrder.join(' ')}; card text boxes ${JSON.stringify(eyebrow)}`);
    // 2a tap the HUD toggle (touch) -> plays
    await S.tap('.hud .music'); await sleep(250);
    const t1 = await toastTxt(S.p);
    const on1 = await peakOver(S.p, 1800);
    const h1 = await btn(S.p, '.hud .music'); const ls1 = await ls(S.p);
    const ac1 = await S.p.evaluate(() => window.__ac.map(a => ({ active: a.active })));
    await S.p.screenshot({ path: `${OUT}/B1-hud-music-on-toast.png` });
    ok('2a A touch tap on the HUD toggle starts it: one AudioContext created inside the tap, running, audible level at the output, "♪ Now playing: …" toast, button pressed with the on icon (gold-light), "cg-music" = "on"', ac1.length === 1 && ac1[0].active !== false && on1.state === 'running' && on1.peak > 0.005 && /^♪ Now playing: /.test(t1) && h1.pressed === 'true' && h1.icon === 'on' && h1.playing && ls1 === 'on', `contexts ${JSON.stringify(ac1)}; level ${JSON.stringify(on1)}; toast "${t1}"; button ${JSON.stringify(h1)}; stored ${ls1}`);
    // 2b off again
    await S.tap('.hud .music'); await sleep(900);
    const off1 = await lvl(S.p); const h2 = await btn(S.p, '.hud .music'); const ls2 = await ls(S.p);
    ok('2b A second tap turns it off: faded out and the context suspended, button off, "cg-music" = "off"', off1.state === 'suspended' && off1.peak < 0.001 && h2.pressed === 'false' && h2.icon === 'off' && ls2 === 'off', `level ${JSON.stringify(off1)}; button ${JSON.stringify(h2)}; stored ${ls2}`);
    // keyboard: Enter on the focused toggle
    await S.p.focus('.hud .music'); await S.p.keyboard.press('Enter'); await sleep(1200);
    const kb = await lvl(S.p); const hk = await btn(S.p, '.hud .music');
    await S.p.focus('.hud .music'); await S.p.keyboard.press('Space'); await sleep(900);
    const kb2 = await lvl(S.p);
    ok('2c Keyboard: Enter turns it on, Space turns it off (same context reused)', kb.state === 'running' && kb.peak > 0.005 && hk.pressed === 'true' && kb2.state === 'suspended' && kb.n === 1, `after Enter ${JSON.stringify(kb)} ${hk.pressed}; after Space ${JSON.stringify(kb2)}`);
    await S.ctx.close();
  }

  // ================= 2. remembered per device, card toggle, page hidden =================
  if (run('remember')) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const S = await session('Carl', { ctx });
    await S.tap('.card .music-card'); await sleep(1500);
    const c1 = await btn(S.p, '.card .music-card'); const l1 = await lvl(S.p); const tc = await toastTxt(S.p);
    await S.p.screenshot({ path: `${OUT}/C1-start-card-music-on.png` });
    await S.start(); await sleep(800);
    const h1 = await btn(S.p, '.hud .music'); const l2 = await peakOver(S.p, 800);
    ok('2d The start card toggle is the same setting: tapping it plays at once; after "Start tidying" the HUD toggle shows on and the music keeps playing (one context)', c1.pressed === 'true' && c1.icon === 'on' && l1.state === 'running' && h1.pressed === 'true' && l2.peak > 0.005 && l2.state === 'running', `card ${JSON.stringify(c1)}; level on card ${JSON.stringify(l1)}; toast "${tc}"; hud ${JSON.stringify(h1)}; level in room ${JSON.stringify(l2)}`);
    // page hidden: real tab switch first (a second page brought to front), else a simulated visibilitychange
    const other = await ctx.newPage(); await other.goto('about:blank'); await other.bringToFront(); await sleep(600);
    let realHidden = await S.p.evaluate(() => document.hidden);
    if (!realHidden) await S.p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(1500);
    const hid = await lvl(S.p); const oscHid0 = await S.p.evaluate(() => window.__osc.length); await sleep(1000); const oscHid1 = await S.p.evaluate(() => window.__osc.length);
    if (!realHidden) await S.p.evaluate(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); }); else { await S.p.bringToFront(); }
    await other.close();
    const back = await peakOver(S.p, 2500);
    const osc = await S.p.evaluate(() => window.__osc);
    const gaps = oscGaps(osc);
    ok(`2e Page hidden (${realHidden ? 'real tab switch' : 'simulated visibilitychange'}): context suspended and no new notes while hidden; visible again: running and audible`, hid.state === 'suspended' && oscHid1 === oscHid0 && back.state === 'running' && back.peak > 0.005, `hidden ${JSON.stringify(hid)}, oscillators ${oscHid0} -> ${oscHid1} over 1 s; back ${JSON.stringify(back)}`);
    ok('2f No clashing notes: the melody stays one voice, no two note starts closer than 0.1 s over the whole run, including across the hide and resume', gaps.minGap >= 0.1 && gaps.notes > 10, JSON.stringify(gaps));
    // remembered on: reload
    await S.p.reload(); await S.p.waitForSelector('text=Start tidying'); await sleep(2000);
    const r0 = await S.p.evaluate(() => ({ ac: window.__ac.length })); const rc = await btn(S.p, '.card .music-card');
    await S.p.screenshot({ path: `${OUT}/C2-reload-remembered-on.png` });
    await S.start(); await sleep(300); const rt = await toastTxt(S.p); const r1 = await peakOver(S.p, 1500); const rh = await btn(S.p, '.hud .music');
    ok('2g Remembered on this device: after a reload the card toggle shows on, but nothing plays on load (no AudioContext in 2 s); it starts on the "Start tidying" tap, with no "Now playing" toast', r0.ac === 0 && rc.pressed === 'true' && r1.state === 'running' && r1.peak > 0.005 && !/Now playing/.test(rt) && rh.pressed === 'true', `on load ${JSON.stringify(r0)}, card ${rc.pressed}; after start ${JSON.stringify(r1)}, toast "${rt}", hud ${rh.pressed}`);
    // remembered off
    await S.tap('.hud .music'); await sleep(600);
    await S.p.reload(); await S.p.waitForSelector('text=Start tidying'); const ro = await btn(S.p, '.card .music-card'); await S.start(); await sleep(1200);
    const r2 = await S.p.evaluate(() => window.__ac.length);
    ok('2h Remembered off: after a reload the toggle shows off and "Start tidying" creates no AudioContext', ro.pressed === 'false' && r2 === 0, `card ${ro.pressed}; contexts ${r2}`);
    await ctx.close();
  }

  // ================= 2i. through the jigsaw, reveal and Play again (Bert: easy + jigsaw) =================
  if (run('flow')) {
    const S = await session('Bert');
    await S.tap('.card .music-card'); await sleep(300); await S.start();
    await S.tidy();
    const lt = await peakOver(S.p, 600);
    await S.tap('.bubble'); await S.p.waitForSelector('.puzzle-layer.is-on', { timeout: 8000 }).catch(() => {});
    await S.p.waitForFunction(() => { const l = document.querySelector('.puzzle-layer'); return l && !l.inert; }, null, { timeout: 5000 }).catch(() => {});
    const lp = await peakOver(S.p, 600);
    await S.tap('.puzzle-layer .btn-primary'); await S.p.waitForSelector('.jig', { timeout: 5000 }); await sleep(1400);
    const jb = await btn(S.p, '.jig .music'); const lj = await peakOver(S.p, 1000);
    const tabOrder = await S.p.evaluate(() => [...document.querySelectorAll('.jig button, .jig [tabindex="0"]')].filter(e => e.tabIndex >= 0 && !e.disabled && e.getClientRects().length).slice(0, 6).map(e => e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20)));
    await S.p.screenshot({ path: `${OUT}/D1-jigsaw-hud-music-on.png` });
    // real Tab walk: Peek then Music
    await S.p.focus('.jig .jig-peek, .jig [aria-label="Peek at the photo"]').catch(() => {});
    await S.p.keyboard.press('Tab'); const afterPeek = await S.p.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    // toggle in the jigsaw: off and on again, toast goes to the jigsaw
    await S.tap('.jig .music'); await sleep(700); const jOff = await lvl(S.p);
    await S.tap('.jig .music'); await sleep(250); const jt = await toastTxt(S.p); const jOn = await peakOver(S.p, 1200);
    await S.p.screenshot({ path: `${OUT}/D2-jigsaw-now-playing.png` });
    ok('2i Plays through the tidy-up, the puzzle card and the jigsaw; the jigsaw HUD has its own toggle (pressed, on icon), Tab goes Peek -> Music, and off/on there works with the "Now playing" toast in the jigsaw', lt.peak > 0.005 && lp.peak > 0.005 && lj.peak > 0.005 && jb && jb.pressed === 'true' && jb.icon === 'on' && afterPeek === 'Music' && jOff.state === 'suspended' && jOn.state === 'running' && /Now playing/.test(jt), `room ${JSON.stringify(lt)}; puzzle card ${JSON.stringify(lp)}; jigsaw ${JSON.stringify(lj)}; jig button ${JSON.stringify(jb)}; focusables ${JSON.stringify(tabOrder)}; Tab after Peek -> ${afterPeek}; jig off ${JSON.stringify(jOff)}; jig on ${JSON.stringify(jOn)} toast "${jt}"`);
    for (let k = 0; k < 20; k++) { const has = await S.p.evaluate(() => { const e = document.querySelector('.jig .jig-cell .piece:not(.is-placed)'); if (!e) return false; e.focus(); return true; }); if (!has) break; await S.p.keyboard.press('Enter'); await sleep(120); }
    const up = await revealUp(S.p); const lr = await peakOver(S.p, 1500);
    await S.p.screenshot({ path: `${OUT}/D3-reveal-music-on.png` });
    await sleep(800); await S.tap('.reveal-card [data-act="again"]'); await sleep(900); await S.tap('.reveal-card [data-act="again"]').catch(() => {}); await S.p.waitForSelector('text=Start tidying', { timeout: 6000 }).catch(() => {}); await sleep(600);
    const la = await peakOver(S.p, 1000); const ca = await btn(S.p, '.card .music-card');
    await S.start(); await sleep(600); const ha = await btn(S.p, '.hud .music'); const lb = await peakOver(S.p, 1000);
    const nCtx = await S.p.evaluate(() => window.__ac.length);
    const gaps = oscGaps(await S.p.evaluate(() => window.__osc));
    await S.p.screenshot({ path: `${OUT}/D4-play-again-music-on.png` });
    ok('2j Plays through the reveal and "Play again": audible on the reveal, on the new start card (toggle on) and in the new room (HUD on), one AudioContext throughout, no clashing notes', up && lr.peak > 0.005 && la.peak > 0.005 && ca && ca.pressed === 'true' && ha.pressed === 'true' && lb.peak > 0.005 && nCtx === 1 && gaps.minGap >= 0.1 && S.errs.length === 0, `reveal ${up} ${JSON.stringify(lr)}; start card ${JSON.stringify(la)} ${ca && ca.pressed}; room ${JSON.stringify(lb)} ${ha.pressed}; contexts ${nCtx}; ${JSON.stringify(gaps)}; console ${S.errs.join(' | ') || 'none'}`);
    await S.ctx.close();
  }

  // ================= 1c reduced motion, 360 layout =================
  if (run('layout')) {
    for (const o of [{ w: 360, h: 740 }, { w: 390, h: 844, reduced: true }]) {
      const S = await session('Anna', o);
      const cap = await S.p.evaluate(() => document.body.innerText.match(/Takes about[^\n]*/)?.[0]);
      const g = await S.p.evaluate(() => { const c = document.querySelector('.card'); const b = c.querySelector('.music-card').getBoundingClientRect(); const ey = c.querySelector('.eyebrow, .card-eyebrow, p'); const t = c.querySelector('h1, h2, .card-title'); const r = x => x && x.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(ey); const er = range.getBoundingClientRect(); return { btn: [b.left, b.top, b.right, b.bottom].map(Math.round), eyebrowText: ey.textContent.trim(), eyebrowRight: Math.round(er.right), gapX: Math.round(b.left - er.right), titleTop: Math.round(r(t).top), gapY: Math.round(r(t).top - b.bottom) }; });
      await S.p.screenshot({ path: `${OUT}/E-start-card-${o.w}${o.reduced ? '-reduced' : ''}.png` });
      await S.start(); await S.tap('.hud .music'); await sleep(1200);
      const anim = await S.p.evaluate(() => getComputedStyle(document.querySelector('.hud .music svg')).animationName);
      const hud = await S.p.evaluate(() => { const h = document.querySelector('.hud').getBoundingClientRect(); const c = document.querySelector('.hud .counter').getBoundingClientRect(); return { hudMid: Math.round(h.left + h.width / 2), counterMid: Math.round(c.left + c.width / 2) }; });
      ok(`1c Layout at ${o.w}${o.reduced ? ' reduced motion' : ''}: card toggle clear of the eyebrow and title, counter centred, "Takes about 5 minutes." with a jigsaw, sway ${o.reduced ? 'off' : 'on'}`, g.gapX >= 8 && cap === 'Takes about 5 minutes.' && Math.abs(hud.hudMid - hud.counterMid) <= 1 && (o.reduced ? anim === 'none' : anim === 'music-bob'), `${JSON.stringify(g)}; caption "${cap}"; ${JSON.stringify(hud)}; svg animation ${anim}`);
      await S.ctx.close();
    }
  }

  // ================= mask: the off icon in each place (shared mask id) =================
  if (run('mask')) {
    const S = await session('Bert');
    const iconInk = sel => S.p.evaluate(sel => { const sv = document.querySelector(sel + ' svg'); const g = sv && sv.querySelector('g[mask]'); const id = g && /#([^)"]+)/.exec(g.getAttribute('mask'))[1]; const m = id && document.getElementById(id); const host = m && m.closest('button'); let hid = null; for (let d = m; d && d !== document.documentElement; d = d.parentElement) { const cs = getComputedStyle(d); if (cs.visibility === 'hidden' || cs.display === 'none') { hid = d.tagName.toLowerCase() + '.' + (d.className.baseVal ?? d.className) + ' ' + (cs.display === 'none' ? 'display:none' : 'visibility:hidden'); break; } } return { maskOwner: host ? host.className + (host === sv.closest('button') ? ' (own)' : ' (another copy)') : null, ownerHidden: hid }; }, sel);
    const shot = async (sel, name) => { const e = await S.p.$(sel); if (e) await e.screenshot({ path: `${OUT}/${name}` }); };
    const card = await iconInk('.card .music-card'); await shot('.card .music-card', 'M1-card-off-icon.png');
    await S.start(); await sleep(700);
    const hud = await iconInk('.hud .music'); await shot('.hud .music', 'M2-hud-off-icon.png');
    await S.tidy();
    await S.tap('.bubble'); await S.p.waitForSelector('.puzzle-layer.is-on', { timeout: 8000 }).catch(() => {});
    await S.p.waitForFunction(() => { const l = document.querySelector('.puzzle-layer'); return l && !l.inert; }, null, { timeout: 5000 }).catch(() => {});
    await S.tap('.puzzle-layer .btn-primary'); await S.p.waitForSelector('.jig', { timeout: 5000 }); await sleep(1400);
    const jig = await iconInk('.jig .music'); await shot('.jig .music', 'M3-jigsaw-off-icon.png');
    const ids = await S.p.evaluate(() => [...document.querySelectorAll('mask')].map(m => m.id));
    ok('M ids: every painted mask id is unique', ids.length >= 2 && new Set(ids).size === ids.length, ids.join(', '));
    ok('M The off icon resolves its slash-gap mask in a visible copy in each place (start card, room HUD, jigsaw HUD)', [card, hud, jig].every(x => x.ownerHidden === null && / \(own\)$/.test(x.maskOwner)), `card ${JSON.stringify(card)}; hud ${JSON.stringify(hud)}; jigsaw ${JSON.stringify(jig)}`);
    await S.ctx.close();
  }

  // ================= 3. no audio files, no audio requests =================
  const aud = NET.filter(n => n.type === 'media' || /^AUDIO/.test(n.type) || /\.(mp3|ogg|wav|m4a|aac|opus|flac|mid|midi|webm)(\?|$)/i.test(n.url));
  const hosts = [...new Set(NET.map(n => new URL(n.url).host))];
  ok('3 No audio requests: no media resource type, no audio content type, no audio file URL; every request stays on the test server', aud.length === 0 && hosts.every(h => h === '127.0.0.1:5174' || h === ''), `requests ${NET.length}; audio ${JSON.stringify(aud)}; hosts ${hosts.join(', ')}`);
  await b.close();
})().catch(e => { console.error(e); process.exit(2); });
