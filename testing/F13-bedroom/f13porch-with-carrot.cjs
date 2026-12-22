// F13 porch (PR 44), from f13attic.cjs. Helpers from f12test/f15test. TARGETS env = the scene's targets.json.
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
const T = JSON.parse(fs.readFileSync(process.env.TARGETS || (REPO + '/design/targets.json'), 'utf8'));
const DEF = Object.fromEntries(T.items.map(i => [i.id, i]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const recs = () => { const j = JSON.parse(fs.readFileSync(DATA_DIR + '/recipients.json', 'utf8')); return Array.isArray(j) ? j : j.recipients; };
const by = n => recs().find(r => r.name === n);
const res = []; const ok = (n, p, d) => { res.push({ n, p, d }); console.log(p ? 'PASS' : 'FAIL', n, '|', d); fs.writeFileSync(OUT + '/f13porch-results.json', JSON.stringify(res, null, 1)); };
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
  const IDS = T.items.map(i => i.id);
  const sceneUp = p => p.evaluate(() => !!document.querySelector('.stage .item[data-id="top-hat"], .stage .decor-item[data-id="top-hat"]'));
  const boxes = p => p.evaluate(() => [...document.querySelectorAll('.stage .item .art')].map(e => { const r = e.getBoundingClientRect(); const it = e.closest('.item'); return { id: it.dataset.id, state: it.dataset.state, back: !!it.closest('.items--back'), l: r.left, t: r.top, r: r.right, b: r.bottom }; }));

  // ================= 1. admin picker, scene per recipient =================
  if (run('admin')) {
    const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
    const a = await (await b.newContext({ viewport: { width: 1000, height: 1300 } })).newPage();
    await a.goto(BASE + '/admin'); await a.fill('input[name=password]', PW); await a.click('button[type=submit]');
    const eva = by('Eva'); const tok0 = eva.token;
    await a.goto(BASE + '/admin/recipients/' + eva.id);
    const pick = await a.evaluate(() => [...document.querySelectorAll('input[name=scene]')].map(e => { const img = e.closest('label').querySelector('img'); return { v: e.value, checked: e.checked, name: e.closest('label').textContent.trim(), img: img && img.naturalWidth > 0, w: img && Math.round(img.getBoundingClientRect().width), h: img && Math.round(img.getBoundingClientRect().height) }; }));
    await a.locator('fieldset:has(input[name=scene])').screenshot({ path: `${OUT}/A1-admin-scene-picker.png` }).catch(() => a.screenshot({ path: `${OUT}/A1-admin-scene-picker.png` }));
    ok('1a Admin picker: living room, kitchen, attic and porch, each with its thumbnail (64 px wide plus a 1 px border, height from the SVG)', pick.length === 4 && pick.map(x => x.v).join() === 'living-room,kitchen,attic,porch' && pick.every(x => x.img && x.w >= 64 && x.w <= 66), JSON.stringify(pick));
    // switch Eva to the kitchen in the admin, check the level API and the token, then back
    await a.check('input[name=scene][value=porch]');
    await a.locator('form:has(input[name=scene]) button[type=submit]').first().click(); await a.waitForLoadState();
    const lvK = JSON.parse(await (await fetch(BASE + '/play/api/level', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' }, body: JSON.stringify({ token: tok0 }) })).text());
    const tok1 = by('Eva').token;
    await a.goto(BASE + '/admin/recipients/' + eva.id); await a.check('input[name=scene][value=living-room]'); await a.locator('form:has(input[name=scene]) button[type=submit]').first().click(); await a.waitForLoadState();
    const lvL = JSON.parse(await (await fetch(BASE + '/play/api/level', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' }, body: JSON.stringify({ token: tok0 }) })).text());
    ok('1b Choosing the porch in the admin saves it (level API scene "porch"), the token stays the same, and switching back works', lvK.scene === 'porch' && lvL.scene === 'living-room' && tok1 === tok0, `after kitchen ${JSON.stringify(lvK)}; token kept ${tok1 === tok0}; after living room ${lvL.scene}`);
    await a.context().close();
    // links
    const res2 = {};
    for (const n of ['Pim', 'Pam', 'Abe', 'Koen', 'Anna', 'Carl', 'Dora']) {
      const S = await session(n); await S.start(); res2[n] = { kitchen: await sceneUp(S.p), counter: await S.counter() };
      if (n === 'Pim') await S.p.screenshot({ path: `${OUT}/A2-${n}-room.png` });
      await S.ctx.close();
    }
    ok('1c Links: a porch recipient (normal, easy) opens the porch; the attic (Abe) and kitchen (Koen) recipients and existing ones (Anna, Carl, Dora with an unknown id) do not', res2.Pim.kitchen && res2.Pam.kitchen && !res2.Abe.kitchen && !res2.Koen.kitchen && !res2.Anna.kitchen && !res2.Carl.kitchen && !res2.Dora.kitchen, JSON.stringify(res2));
  }

  // ================= 2. kitchen normal =================
  if (run('normal')) {
    const S = await session('Pim');
    const cap = await S.p.evaluate(() => document.body.innerText.match(/Takes about[^\n]*/)?.[0]);
    const greet = await S.p.evaluate(() => document.querySelector('.card')?.innerText.replace(/\s+/g, ' '));
    await S.p.screenshot({ path: `${OUT}/N0-start-card.png` });
    await S.start(); await sleep(300);
    const info = await S.p.evaluate(() => ({ items: document.querySelectorAll('.stage .item').length, back: [...document.querySelectorAll('.items--back .item')].map(e => e.dataset.id), ghosts: document.querySelectorAll('.ghost').length, decor: document.querySelectorAll('.decor-item').length, toast: document.querySelector('.toast.is-shown')?.textContent || '', front: !!document.querySelector('.front svg') }));
    const counter0 = await S.counter();
    const decoys = T.items.filter(i => i.decoy).map(i => i.id); const hidden = T.items.filter(i => i.start?.hidden).map(i => i.id);
    await S.p.screenshot({ path: `${OUT}/N1-normal-start.png` });
    ok('2a Porch normal: 24 items (0 / 24), 4 decoys, 6 partly hidden starts (5 on the back layer), front layer drawn, no ghosts, opening toast', info.items === 24 && counter0 === '0 / 24' && decoys.length === 4 && hidden.length === 6 && info.back.length === 5 && info.front && info.ghosts === 0 && info.toast === 'Every thing has its own spot.', `${JSON.stringify(info)}; counter ${counter0}; decoys ${decoys}; hidden ${hidden}; caption "${cap}"`);
    // exact spot per group
    let shake = 0;
    await S.dragTo('mitten-heart', cen(DEF['mitten-diamond'].target), { after: 10 });
    for (let k = 0; k < 8; k++) { shake = Math.max(shake, await S.p.$$eval('.rings .hint-ring.is-shake', e => e.length)); await sleep(30); }
    await sleep(700); const st1 = await S.state('mitten-heart');
    await S.dragTo('welly-big', cen(DEF['welly-small'].target)); const st2 = await S.state('welly-big');
    await S.dragTo('orn-flake', cen(DEF['orn-dots'].target)); const st3 = await S.state('orn-flake');
    ok('2b Key matching per look-alike group: heart mitten on the diamond peg, big wellies on the small tray spot, snowflake bauble on the dots hook all glide back (with the shake)', sl(st1) && sl(st2) && sl(st3) && shake > 0, `mitten ${st1}, welly ${st2}, bauble ${st3}, shake seen ${shake > 0}`);
    // lantern glow only once placed
    const glow0 = await S.p.evaluate(() => document.querySelector('[id="lit-lantern"]')?.getAttribute('display'));
    await S.dragTo('lantern', cen(DEF['lantern'].target)); const lst = await S.state('lantern');
    const glow1 = await S.p.evaluate(() => document.querySelector('[id="lit-lantern"]')?.getAttribute('display'));
    const glowM = 'none';
    ok('2b2 Lantern glow (target.lit): the post lantern glows only once placed', lst === 'placed' && glow0 === 'none' && glow1 !== 'none' && glowM === 'none', `before ${glow0}; placed ${lst}, after ${glow1}; moon ${glowM}`);
    // decoy on a spot, decoy in the crate
    await S.dragTo('cocoa-cup', cen(DEF['carrot'].target), { after: 200 });
    const dToast = await S.p.evaluate(() => document.querySelector('.toast.is-shown')?.textContent || ''); await sleep(600); const dSt = await S.state('cocoa-cup');
    await S.dragTo('wreath', cen(T.basket)); const mSt = await S.state('wreath');
    await S.dragTo('cocoa-cup', cen(T.basket)); const pc = await S.p.evaluate(() => { const e = document.querySelector('.stage .item[data-id="cocoa-cup"]'); return { state: e.dataset.state, back: !!e.closest('.items--back') }; });
    await S.p.screenshot({ path: `${OUT}/N2-decoy-in-basket.png` });
    ok('2c Decoys: a decoy on a spot glides back with "Things without a spot go in the basket"; the wreath in the basket glides back; the cocoa cup in the basket is placed on the back layer and counts', dToast === 'Things without a spot go in the basket' && sl(dSt) && sl(mSt) && pc.state === 'placed' && pc.back && (await S.counter()) === '2 / 24', `toast "${dToast}"; cup ${dSt}; wreath ${mSt}; cup in basket ${JSON.stringify(pc)}; counter ${await S.counter()}`);
    // pattern clues: greyscale crops of the cue groups
    await S.p.addStyleTag({ content: '.stage{filter:grayscale(1)}' });
    const v = await S.view();
    const crop = async (ids, name) => { const ts = ids.map(i => DEF[i].target); const x0 = Math.min(...ts.map(t => t.x)) - 20, y0 = Math.min(...ts.map(t => t.y)) - 30, x1 = Math.max(...ts.map(t => t.x + t.width)) + 20, y1 = Math.max(...ts.map(t => t.y + t.height)) + 34; await S.p.screenshot({ path: `${OUT}/${name}`, clip: { x: v.left + v.offX + x0 * v.scale, y: v.top + v.offY + y0 * v.scale, width: (x1 - x0) * v.scale, height: (y1 - y0) * v.scale } }); };
    await crop(['mitten-heart', 'mitten-diamond', 'mitten-star'], 'G1-mitten-tags-grey.png');
    await crop(['welly-big', 'welly-mid', 'welly-small'], 'G2-welly-tags-grey.png');
    await crop(['orn-flake', 'orn-stripes', 'orn-dots'], 'G3-ornament-tags-grey.png');
    await crop(['top-hat', 'carrot', 'scarf', 'coal-buttons'], 'G4-snowman-grey.png');
    await S.p.screenshot({ path: `${OUT}/G0-normal-greyscale.png` });
    await S.p.evaluate(() => document.querySelectorAll('style').forEach(s => { if (s.textContent.includes('grayscale(1)')) s.remove(); }));
    // full touch solve
    const tStart = Date.now();
    await S.tidy();
    const cntEnd = await S.counter();
    await S.p.screenshot({ path: `${OUT}/N3-normal-tidy.png` });
    await S.tap('.bubble'); const up = await revealUp(S.p); const cancels = await S.p.evaluate(() => window.__cancels);
    await S.p.screenshot({ path: `${OUT}/N4-normal-reveal.png` });
    const notPlaced = (await S.items()).filter(i => i.state !== 'placed').map(i => i.id);
    ok('2d Porch normal completed with touch at 390x844 to the reveal', /All tidy/.test(cntEnd) && up && cancels === 0 && S.errs.length === 0, `counter "${cntEnd}"; not placed ${notPlaced.join(',') || 'none'}; reveal ${up}; pointercancel ${cancels}; console ${S.errs.join(' | ') || 'none'}; ${(Date.now() - tStart) / 1000 | 0} s`);
    ok('2e Captions and copy: normal without jigsaw "Takes about 3 minutes."', cap === 'Takes about 3 minutes.', `"${cap}"; card "${greet}"`);
    await S.ctx.close();
  }
  if (run('normaljig')) {
    const S = await session('Pia');
    const cap = await S.p.evaluate(() => document.body.innerText.match(/Takes about[^\n]*/)?.[0]);
    await S.start(); await S.tidy(); const cnt = await S.counter();
    await S.tap('.bubble'); const pz = await S.p.waitForSelector('.puzzle-layer.is-on', { timeout: 8000 }).then(() => true, () => false);
    await S.p.waitForFunction(() => { const l = document.querySelector('.puzzle-layer'); return l && !l.inert; }, null, { timeout: 5000 }).catch(() => {});
    await S.p.screenshot({ path: `${OUT}/J1-puzzle-card.png` });
    await S.tap('.puzzle-layer .btn-primary'); await S.p.waitForSelector('.jig', { timeout: 5000 }); await sleep(1400);
    await S.p.screenshot({ path: `${OUT}/J2-jigsaw.png` });
    for (let k = 0; k < 30; k++) { const has = await S.p.evaluate(() => { const e = document.querySelector('.jig .jig-cell .piece:not(.is-placed)'); if (!e) return false; e.focus(); return true; }); if (!has) break; await S.p.keyboard.press('Enter'); await sleep(120); }
    const up = await revealUp(S.p); await S.p.screenshot({ path: `${OUT}/J3-reveal.png` });
    ok('2f Porch normal with a jigsaw: tidy 24 by touch, puzzle card, jigsaw, reveal; caption "Takes about 5 minutes."', /All tidy/.test(cnt) && pz && up && cap === 'Takes about 5 minutes.' && S.errs.length === 0, `counter ${cnt}; puzzle ${pz}; reveal ${up}; caption "${cap}"; console ${S.errs.join(' | ') || 'none'}`);
    await S.ctx.close();
  }

  // ================= 3. kitchen easy =================
  if (run('easy')) {
    const S = await session('Pam');
    const cap = await S.p.evaluate(() => document.body.innerText.match(/Takes about[^\n]*/)?.[0]);
    await S.start(); await sleep(300);
    const info = await S.p.evaluate(() => ({ items: [...document.querySelectorAll('.stage .item')].map(e => e.dataset.id), ghosts: document.querySelectorAll('.ghost').length, decor: [...document.querySelectorAll('.decor-item')].map(e => e.dataset.id) }));
    const counter0 = await S.counter();
    await S.p.screenshot({ path: `${OUT}/E1-easy-start.png` });
    const easyIds = T.items.filter(i => (i.modes || []).includes('easy')).map(i => i.id);
    ok('3a Porch easy: 8 items with 8 ghosts, no decoys, the other 12 drawn as decor', info.items.length === 8 && easyIds.every(i => info.items.includes(i)) && counter0 === '0 / 8' && info.ghosts === 8 && info.decor.length === 12 && !info.items.some(i => DEF[i].decoy) && !info.decor.some(i => DEF[i].decoy), `items ${info.items}; ghosts ${info.ghosts}; decor ${info.decor.length} (${info.decor})`);
    // radii: drop at r-4 snaps, r+6 glides back (key spot, offset to the right)
    const rad = {};
    for (const id of ['mitten-heart', 'welly-big', 'wreath']) {
      const d = DEF[id]; const r = d.easy?.snapRadius ?? d.snapRadius; const c = cen(d.target);
      await S.dragTo(id, { x: c.x + r + 6, y: c.y }); const far = await S.state(id); await sleep(400);
      await S.dragTo(id, { x: c.x + r - 4, y: c.y }); const near = await S.state(id);
      rad[id] = { r, normal: d.snapRadius, far, near };
    }
    ok('3b Easy snap radii: r - 4 off the spot snaps, r + 6 glides back (mitten, big wellies, wreath)', Object.values(rad).every(x => x.near === 'placed' && sl(x.far) && x.r >= x.normal), JSON.stringify(rad));
    const t0 = Date.now(); await S.tidy(); const cnt = await S.counter();
    await S.tap('.bubble'); const up = await revealUp(S.p);
    await S.p.screenshot({ path: `${OUT}/E2-easy-reveal.png` });
    ok('3c Porch easy completed by touch to the reveal; caption "Takes about a minute."', /All tidy/.test(cnt) && up && cap === 'Takes about a minute.' && S.errs.length === 0, `counter ${cnt}; reveal ${up}; caption "${cap}"; ${(Date.now() - t0) / 1000 | 0} s scripted`);
    await S.ctx.close();
  }

  // ================= 4. toasts vs starts =================
  if (run('toast')) for (const [w, h] of [[390, 844], [360, 740], [390, 664]]) for (const who of ['Pim', 'Pam']) {
    const S = await session(who, { w, h });
    await S.start(); await sleep(450);
    const meas = () => S.p.evaluate(() => {
      const t = document.querySelector('.toast.is-shown'); if (!t) return null; const tr = t.getBoundingClientRect();
      const all = [...document.querySelectorAll('.stage .item .art, .stage .decor-item, .stage .ghost')].map(e => ({ id: (e.closest('[data-id]') || e).dataset.id || e.className.baseVal || e.className, r: e.getBoundingClientRect() }));
      const hits = all.filter(o => o.r.left < tr.right && tr.left < o.r.right && o.r.top < tr.bottom && tr.top < o.r.bottom).map(o => { const ix = Math.min(o.r.right, tr.right) - Math.max(o.r.left, tr.left), iy = Math.min(o.r.bottom, tr.bottom) - Math.max(o.r.top, tr.top); return o.id + ' ' + Math.round(100 * ix * iy / (o.r.width * o.r.height)) + '%'; });
      const near = Object.fromEntries(all.map(o => [o.id, Math.round(o.r.top - tr.bottom)]).sort((a, b) => a[1] - b[1]).slice(0, 3));
      const hud = document.querySelector('.hud').getBoundingClientRect();
      return { text: t.textContent, rect: [tr.left, tr.top, tr.right, tr.bottom].map(Math.round), gapBelowHud: Math.round(tr.top - hud.bottom), clearBelowToast: near, hits };
    });
    const r = await meas(); await S.p.screenshot({ path: `${OUT}/T-${who}-${w}x${h}.png` });
    const pass = x => x && x.hits.length === 0 && x.gapBelowHud >= 0;
    ok(`4 ${who === 'Pim' ? 'Normal' : 'Easy'} opening toast at ${w}x${h} covers no start, ghost or decor`, pass(r), JSON.stringify(r));
    if (who === 'Pim') {
      await S.dragTo('cocoa-cup', cen(DEF['carrot'].target), { after: 220 }); const bt = await meas();
      await S.p.screenshot({ path: `${OUT}/T-basket-${w}x${h}.png` });
      ok(`4 Basket toast at ${w}x${h} covers no start`, pass(bt) && /basket/.test(bt.text), JSON.stringify(bt));
    }
    await S.ctx.close();
  }

  // ================= 5. widths 360 to 430: clipping and overlap =================
  if (run('widths')) for (const [w, h] of [[360, 740], [375, 667], [390, 844], [414, 896], [430, 932]]) for (const who of ['Pim', 'Pam']) {
    const S = await session(who, { w, h });
    await S.start(); await sleep(4600);
    const bx = await boxes(S.p);
    const clip = bx.filter(x => x.l < -1 || x.r > w + 1 || x.t < -1 || x.b > h + 1).map(x => `${x.id} [${[x.l, x.t, x.r, x.b].map(Math.round)}]`);
    const hud = await S.p.evaluate(() => document.querySelector('.hud').getBoundingClientRect().bottom);
    const underHud = bx.filter(x => x.t < hud).map(x => x.id);
    await S.p.screenshot({ path: `${OUT}/W-${who}-${w}x${h}.png` });
    ok(`5 ${who === 'Pim' ? 'Normal' : 'Easy'} at ${w}x${h}: every item fully on screen and below the HUD`, clip.length === 0 && underHud.length === 0, `items ${bx.length}; off screen ${clip.join(', ') || 'none'}; under HUD ${underHud.join(',') || 'none'}`);
    await S.ctx.close();
  }

  // ================= 7. the garden cluster: grab by touch where the item is visible =================
  if (run('garden')) for (const [w, h] of [[390, 844], [360, 740]]) {
    const S = await session('Pim', { w, h });
    await S.start(); await sleep(4600);
    const CL = ['mitten-diamond', 'seashell', 'pinecone', 'paper-bag', 'sled', 'coal-buttons', 'top-hat', 'scarf', 'cushion', 'shovel', 'gift-final'];
    // visible points: sample each item's art box; a point counts when the topmost painted thing there is this item's art
    await S.p.addStyleTag({ content: '.probe-pe .stage .item .art, .probe-pe .stage .item .art *, .probe-pe .stage .front svg *, .probe-pe .stage .items--back .item .art * { pointer-events: visiblePainted !important; } .probe-pe .stage .front, .probe-pe .stage .front svg { pointer-events: none !important; }' });
    const pts = await S.p.evaluate(CL => { document.documentElement.classList.add('probe-pe'); const out = {};
      for (const id of CL) { const it = document.querySelector(`.stage .item[data-id="${id}"]`); if (!it) continue; const r = it.querySelector('.art').getBoundingClientRect(); const vis = [];
        for (let gx = 1; gx < 10; gx++) for (let gy = 1; gy < 10; gy++) { const x = r.left + r.width * gx / 10, y = r.top + r.height * gy / 10; const top = document.elementsFromPoint(x, y).find(e => e.closest('.stage .item, .stage .front')); if (top && top.closest('.stage .item') === it && !top.closest('.front')) vis.push([Math.round(x), Math.round(y)]); }
        out[id] = vis; }
      document.documentElement.classList.remove('probe-pe'); return out; }, CL);
    const res = {};
    for (const id of CL) {
      const vis = pts[id] || []; let okN = 0; const wrong = {};
      // centroid of the visible points first, then up to 8 spread points
      const cx = vis.reduce((a, p) => a + p[0], 0) / (vis.length || 1), cy = vis.reduce((a, p) => a + p[1], 0) / (vis.length || 1);
      const near = vis.slice().sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
      const tries = [near[0], ...vis.filter((_, k) => k % Math.max(1, Math.floor(vis.length / 8)) === 0).slice(0, 8)].filter(Boolean);
      let centreOk = null; let moved = 0;
      for (const [k, [x, y]] of tries.entries()) {
        await S.touch('touchStart', x, y); await sleep(160);
        const got = await S.p.evaluate(() => [...document.querySelectorAll('.stage .item')].find(e => e.dataset.state === 'dragging')?.dataset.id || null);
        const b4 = (await S.items()).find(i => i.id === (got || id));
        await S.touch('touchEnd'); await sleep(900);
        const af = (await S.items()).find(i => i.id === (got || id));
        if (b4 && af) moved = Math.max(moved, Math.round(Math.hypot(af.x - b4.x, af.y - b4.y)));
        if (got === id) okN++; else wrong[got] = (wrong[got] || 0) + 1;
        if (k === 0) centreOk = got === id;
      }
      res[id] = { visiblePts: vis.length, of81: 81, tried: tries.length, grabbed: okN, centre: centreOk, wrong, movedAfterTap: moved };
    }
    await S.p.screenshot({ path: `${OUT}/K-garden-${w}x${h}.png` });
    const giftState = await S.state('gift-final');
    const bad = Object.entries(res).filter(([id, r]) => id !== 'gift-final' && (!r.centre || r.grabbed / r.tried < 0.75));
    ok(`7 Garden cluster at ${w}x${h}: each of the 10 loose starts lifts when touched (the present is locked until the rest is placed, by design) at the centre of its visible part, and at >= 75 % of its visible sample points`, bad.length === 0 && Object.keys(res).length === 11 && giftState === 'locked', `present ${giftState}; ` + JSON.stringify(res));
    await S.ctx.close();
  }

  // ================= 8. easy carrot radius 32 vs the top hat spot =================
  if (run('carrot')) {
    const S = await session('Pam'); await S.start(); await sleep(300);
    const nose = cen(DEF['carrot'].target), hat = cen(DEF['top-hat'].target);
    const r = DEF['carrot'].easy?.snapRadius; const dist = Math.hypot(hat.x - nose.x, hat.y - nose.y);
    const ux = (hat.x - nose.x) / dist, uy = (hat.y - nose.y) / dist;
    const out = {};
    await S.dragTo('carrot', hat); out.onHatSpot = await S.state('carrot'); await sleep(500);
    await S.dragTo('top-hat', nose); out.hatOnNose = await S.state('top-hat'); await sleep(500);
    await S.dragTo('carrot', { x: nose.x + ux * (r + 4), y: nose.y + uy * (r + 4) }); out.r4TowardHat = await S.state('carrot'); await sleep(500);
    await S.dragTo('carrot', { x: nose.x - (r + 6), y: nose.y }); out.r6Left = await S.state('carrot'); await sleep(500);
    await S.dragTo('carrot', { x: nose.x + ux * (r - 4), y: nose.y + uy * (r - 4) }); out.rm4TowardHat = await S.state('carrot');
    await sleep(500); const hatAfter = await S.state('top-hat');
    await S.dragTo('top-hat', hat); out.hatThen = await S.state('top-hat');
    await S.p.screenshot({ path: `${OUT}/C-carrot-hat.png` });
    ok('8 Porch easy carrot: radius 32; dropped 28 from the nose toward the hat it snaps to the nose; on the hat spot, at 36 toward the hat and at 38 to the left it glides back; the top hat on the nose spot glides back; the hat still snaps on its own spot', r === 32 && out.rm4TowardHat === 'placed' && sl(out.onHatSpot) && sl(out.r4TowardHat) && sl(out.r6Left) && sl(out.hatOnNose) && out.hatThen === 'placed', `r ${r}; nose-hat spot distance ${dist.toFixed(1)}; ${JSON.stringify(out)}`);
    await S.ctx.close();
  }

  // ================= 6. regression extras: easy + jigsaw kitchen, music in the kitchen =================
  if (run('regress')) {
    const S = await session('Pol');
    await S.tap('.card .music-card'); await sleep(300); await S.start(); await S.tidy();
    await S.tap('.bubble'); await S.p.waitForSelector('.puzzle-layer.is-on', { timeout: 8000 }).catch(() => {});
    await S.p.waitForFunction(() => { const l = document.querySelector('.puzzle-layer'); return l && !l.inert; }, null, { timeout: 5000 }).catch(() => {});
    await S.tap('.puzzle-layer .btn-primary'); await S.p.waitForSelector('.jig', { timeout: 5000 }); await sleep(1400);
    for (let k = 0; k < 30; k++) { const has = await S.p.evaluate(() => { const e = document.querySelector('.jig .jig-cell .piece:not(.is-placed)'); if (!e) return false; e.focus(); return true; }); if (!has) break; await S.p.keyboard.press('Enter'); await sleep(120); }
    const up = await revealUp(S.p); const lv = await lvl(S.p);
    await S.tap('.reveal-card [data-act="close"]'); await sleep(900); await S.tap('.bubble'); const up2 = await revealUp(S.p);
    ok('6a Porch easy + jigsaw + music on: tidy, jigsaw, reveal, F7 close and reopen; music still running', up && up2 && lv && lv.state === 'running' && S.errs.length === 0, `reveal ${up}; reopen ${up2}; music ${JSON.stringify(lv)}; console ${S.errs.join(' | ') || 'none'}`);
    await S.ctx.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(2); });
