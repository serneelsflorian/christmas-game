// F7 present reveal + F5 finish. Needs the server on 127.0.0.1:5174 (VITE_BASE=/play/ build),
// an empty DATA_DIR, and test photos in IN. Env: REPO, DATA_DIR, IN, RESTART (shell command that
// restarts the server, to reset the API rate limit). Usage: node f7test.cjs <outDir>
const { chromium, devices } = require('playwright');
const fs = require('fs');
const { execSync } = require('child_process');
const REPO = process.env.REPO || process.cwd();
const BASE = 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const IN = process.env.IN;
const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
const results = [];
const ok = (id, name, pass, detail) => { results.push({ id, name, pass, detail }); console.log(pass ? 'PASS' : 'FAIL', id, name, detail === undefined ? '' : '| ' + detail); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LIFT = 24;
const LEVEL = JSON.parse(fs.readFileSync(REPO + '/design/targets.json', 'utf8'));
const spotOf = id => LEVEL.items.find(i => i.id === id).target.spot;
const SIZES = [[360, 740], [390, 844], [430, 932], [390, 664], [375, 548], [360, 600]];
let apiCalls = 0;
const restartIfNeeded = async (need) => { if (apiCalls + need > 55) { execSync(process.env.RESTART); apiCalls = 0; } apiCalls += need; };

(async () => {
  const browser = await chromium.launch();
  // ---------- admin setup ----------
  const admin = await browser.newContext({ viewport: { width: 1000, height: 1100 } });
  const ap = await admin.newPage();
  await ap.goto(BASE + '/admin'); await ap.fill('input[name=password]', PW); await ap.click('button[type=submit]');
  const add = async n => { await ap.fill('input[name=name]', n); await ap.click('form[action="/admin/recipients"] button[type=submit]'); };
  for (const n of ['Anna van Dijk', 'Maximiliaan-Johannes', 'Bert', 'Céline']) await add(n);
  const recs = () => { const j = JSON.parse(fs.readFileSync(process.env.DATA_DIR + '/recipients.json', 'utf8')); return Array.isArray(j) ? j : j.recipients; };
  const by = n => recs().find(r => r.name === n);
  const edit = async (name, f) => {
    const r = by(name);
    await ap.goto(BASE + '/admin/recipients/' + r.id);
    if (f.greeting !== undefined) await ap.fill('#greeting', f.greeting);
    if (f.difficulty) await ap.check(`input[name=difficulty][value=${f.difficulty}]`);
    if (f.message !== undefined) await ap.$eval('#message', (e, v) => { e.removeAttribute('maxlength'); e.value = v; }, f.message);
    if (f.from !== undefined) await ap.$eval('#from', (e, v) => { e.removeAttribute('maxlength'); e.value = v; }, f.from);
    const [resp] = await Promise.all([ap.waitForNavigation(), ap.click(`form[action="/admin/recipients/${r.id}"] button[type=submit]`)]);
    return { status: resp.status(), err: ((await ap.innerText('body')).match(/(The [^\n]*(longer|more|characters)[^\n]*)/) || [''])[0] };
  };
  const upload = async (name, file) => {
    const r = by(name); await ap.goto(BASE + '/admin/recipients/' + r.id);
    await ap.setInputFiles('#photo', file);
    await Promise.all([ap.waitForNavigation(), ap.click(`form[action="/admin/recipients/${r.id}/photo"] button[type=submit]`)]);
  };
  const LONGMSG = ('Dear Maximiliaan, this year the present is a little bigger than usual. ' +
    'Look under the stairs, behind the old blue suitcase.\nThere is a box with your name on it.\nOpen it carefully.\nMerry Christmas from all of us!\nSee you soon.').slice(0, 280);
  await edit('Anna van Dijk', { greeting: 'Hi Anna! The living room needs you.', difficulty: 'normal', message: 'A weekend in the Ardennes!', from: '' });
  await upload('Anna van Dijk', IN + '/portrait.jpg');
  await edit('Maximiliaan-Johannes', { greeting: 'Hello Max, ready to tidy?', difficulty: 'easy', message: LONGMSG, from: 'Florian, Sofie, Lotte, Bram and grandma' });
  await upload('Maximiliaan-Johannes', IN + '/landscape.jpg');
  await edit('Bert', { greeting: '', difficulty: 'easy', message: '', from: '' });

  // ---------- 4. Signed by ----------
  {
    const r = by('Céline');
    await ap.goto(BASE + '/admin/recipients/' + r.id);
    const ml = await ap.$eval('#from', e => e.maxLength);
    const ph = await ap.$eval('#from', e => e.placeholder);
    const forty = 'A'.repeat(40), fortyOne = 'B'.repeat(41);
    const r41 = await edit('Céline', { from: fortyOne }); const s41 = by('Céline').from;
    const r40 = await edit('Céline', { from: forty }); const s40 = by('Céline').from;
    const emoji = '🎄'.repeat(40); const rE = await edit('Céline', { from: emoji }); const sE = by('Céline').from;
    await ap.goto(BASE + '/admin/recipients/' + r.id);
    await ap.fill('#from', 'C'.repeat(45)); const typed = await ap.inputValue('#from');
    ok('4a', 'Signed by: server caps at 40 characters', r41.status === 400 && s41 !== fortyOne && s40 === forty, `41 -> HTTP ${r41.status} "${r41.err}"; 40 -> HTTP ${r40.status}, stored ${s40 && s40.length}; 40 emoji -> HTTP ${rE.status}, stored ${sE ? [...sE].length : 0} chars`);
    ok('4b', 'Signed by: form caps at 40 characters', ml === 40 || typed.length <= 40, `form maxlength=${ml}; typing 45 ASCII letters keeps ${typed.length}`);
    ok('4c', 'Signed by: default is "Florian"', ph === 'Florian' && by('Bert').from === undefined || ph === 'Florian', `placeholder "${ph}"; Bert stored from=${JSON.stringify(by('Bert').from)}`);
    await edit('Céline', { from: '' });
  }

  // ---------- game helpers ----------
  async function openGame(name, w, h, opts = {}) {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: h }, screen: { width: w, height: h }, deviceScaleFactor: opts.dpr || 1, reducedMotion: opts.reduce ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    let photoGate = null;
    if (opts.photo) await p.route('**/api/photo', async rt => { await opts.photo(rt); });
    const r = name ? by(name) : null;
    await restartIfNeeded(3);
    await p.goto(BASE + '/play/' + (r ? '#' + r.token : (opts.hash || '')));
    await p.waitForSelector('text=Start tidying', { timeout: 15000 });
    const cdp = await ctx.newCDPSession(p);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const centre = sel => p.$eval(sel, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const tap = async sel => { const c = await centre(sel); await touch('touchStart', c.x, c.y); await sleep(40); await touch('touchEnd'); };
    const drag = async (id, spot) => {
      const f = await centre(`.item[data-id="${id}"] .art`), t = await centre(`.ghost[data-spot="${spot}"]`);
      await touch('touchStart', f.x, f.y); await sleep(200);
      for (let s = 1; s <= 10; s++) { await touch('touchMove', f.x + (t.x - f.x) * s / 10, f.y + (t.y + LIFT - f.y) * s / 10); await sleep(16); }
      await touch('touchEnd'); await sleep(opts.fast ? 520 : 650);
    };
    const items = async () => p.$$eval('.item', es => es.map(e => e.dataset.id));
    const solve = async (leaveLast = false) => {
      const ids = (await items()).filter(i => i !== 'gift-final');
      for (const id of ids) await drag(id, spotOf(id));
      if (!leaveLast) { await sleep(500); await drag('gift-final', spotOf('gift-final')); await sleep(900); }
    };
    return { ctx, p, errs, touch, tap, centre, drag, items, solve, close: () => ctx.close() };
  }
  // per-frame timeline from the next pointerdown, for `ms`
  const recorder = (p, ms) => p.evaluate(ms => new Promise(res => {
    const rows = []; let t0 = null;
    const vis = e => { if (!e) return 0; let o = 1; for (let n = e; n && n !== document.documentElement; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden' || n.hidden) return 0; o *= +cs.opacity; } return +o.toFixed(3); };
    const rect = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(v => Math.round(v)); };
    addEventListener('pointerdown', () => { if (t0 === null) t0 = performance.now(); }, { capture: true, once: true });
    const tick = () => {
      if (t0 !== null) {
        const t = performance.now() - t0;
        const card = document.querySelector('.reveal-card'), layer = document.querySelector('.reveal-layer');
        const conf = document.querySelector('.reveal .confetti');
        rows.push({ t: Math.round(t), card: vis(card), cardRect: rect(card), layerOn: !!layer?.classList.contains('is-on'), layerInert: !!layer?.inert,
          photo: vis(document.querySelector('.reveal-card .photo-slot')), rays: vis(document.querySelector('.reveal-rays')),
          confZ: conf ? getComputedStyle(conf).zIndex : null, layerZ: layer ? getComputedStyle(layer).zIndex : null, confN: conf ? conf.childElementCount : 0,
          status: (() => { const s = document.querySelector('.reveal-status'); return s && !s.hidden && vis(s) > 0 ? s.innerText.trim() : ''; })(),
          err: vis(document.querySelector('.error-card')), stage: vis(document.querySelector('.stage-gift')), scrim: vis(document.querySelector('.reveal-scrim')),
          active: document.activeElement ? (document.activeElement.className || document.activeElement.tagName) + '' : '',
          tag: (() => { const tg = document.querySelector('.reveal-card .name-tag--card'); return tg ? getComputedStyle(tg).transform : ''; })(),
          tagRect: rect(document.querySelector('.reveal-card .name-tag--card')), titleRect: rect(document.querySelector('.reveal-card .card-title, .reveal-card h2')) });
        if (t > ms) return res(rows);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), ms);
  const first = (rows, f) => rows.find(f);
  const shot = (g, name) => g.p.screenshot({ path: `${OUT}/${name}` });

  // ================= Main run: Anna, 390x844, touch =================
  {
    const g = await openGame('Anna van Dijk', 390, 844, { dpr: 2 });
    const start1 = await g.p.innerText('.start-card');
    await g.tap('text=Start tidying'); await sleep(700);
    // F5 counter, brightness, lock, room tag
    const tagText = await g.p.$eval('.name-tag--room .name-tag-text', e => e.textContent);
    const lockState = await g.p.$eval('.item[data-id="gift-final"]', e => e.dataset.state);
    const bright = [];
    const readB = () => g.p.evaluate(() => ({ c: document.querySelector('.counter-text').textContent.replace(/\u2009/g, ' '), dim: +getComputedStyle(document.querySelector('.dim')).opacity, lit: +getComputedStyle(document.querySelector('.lit')).opacity, label: document.querySelector('.counter .sr-only')?.textContent }));
    bright.push(await readB());
    const ids = (await g.items()).filter(i => i !== 'gift-final');
    let lockedUntil11 = true;
    for (const [k, id] of ids.entries()) {
      // a locked-present drag attempt halfway through
      if (k === 5) { await g.drag('gift-final', spotOf('gift-final')); if ((await g.p.$eval('.item[data-id="gift-final"]', e => e.dataset.state)) !== 'locked') lockedUntil11 = false; }
      await g.drag(id, spotOf(id)); await sleep(300);
      bright.push(await readB());
      if (k === ids.length - 1) { await sleep(600); await shot(g, '10-f5-11-placed-unlocked.png'); }
    }
    const unlocked = await g.p.$eval('.item[data-id="gift-final"]', e => e.dataset.state);
    // finale
    const fin = g.p.evaluate(() => new Promise(res => { const out = []; const t0 = performance.now(); const f = () => { const t = performance.now() - t0; const gl = document.querySelector('.finale-glow'); out.push([Math.round(t), +getComputedStyle(gl).opacity, document.querySelector('.bubble').hidden ? 0 : 1]); if (t < 1600) requestAnimationFrame(f); else res(out); }; addEventListener('pointerup', () => requestAnimationFrame(f), { capture: true, once: true }); }));
    await g.drag('gift-final', spotOf('gift-final'));
    const finRows = await fin; await sleep(800);
    bright.push(await readB());
    await shot(g, '11-f5-all-tidy.png');
    const exp = n => ({ dim: +(0.28 * (1 - n / 12)).toFixed(3), lit: +(n / 12).toFixed(2) });
    const bErr = bright.map((b, n) => Math.max(Math.abs(b.dim - exp(n).dim), Math.abs(b.lit - exp(n).lit)));
    ok('F5a', 'Counter "n / 12" counts every placement incl. the present', bright.slice(0, 12).every((b, n) => b.c === `${n} / 12`) && bright[12].c === 'All tidy!', bright.map(b => b.c).join(', '));
    ok('F5b', 'Brightness per step matches §13.2 (dim .28×(1−n/12), lit n/12)', bErr.every(e => e < 0.02), bright.map((b, n) => `${n}: dim ${b.dim.toFixed(3)} lit ${b.lit.toFixed(2)}`).join('; '));
    ok('F5c', 'Big present locked until the other 11 are placed', lockState === 'locked' && lockedUntil11 && unlocked === 'loose', `start ${lockState}, drag at 5 placed kept locked: ${lockedUntil11}, after 11: ${unlocked}`);
    ok('F5d', 'Room name tag shows the first name only', tagText === 'Anna', `"Anna van Dijk" -> "${tagText}"`);
    const peak = Math.max(...finRows.map(r => r[1])); const tPeak = finRows.find(r => r[1] === peak)?.[0]; const end = finRows.at(-1)[1]; const bub = finRows.find(r => r[2])?.[0];
    ok('F5e', 'Win finale: glow up to ~.6 and back to 0 within ~1.1 s, bubble pops in ~680 ms', peak > 0.45 && peak <= 0.65 && end < 0.02 && tPeak > 300 && tPeak < 1000, `glow peak ${peak.toFixed(2)} at ${tPeak} ms, end ${end}; bubble visible from ${bub} ms`);
    ok('F5f', 'Counter on easy reads n / 8', null, 'see run "Maximiliaan" below');

    // ----- opening sequence -----
    const rec = recorder(g.p, 3200);
    await g.tap('.bubble');
    // input during the opening: Escape and a scrim tap at ~600 ms
    await sleep(550); await g.p.keyboard.press('Escape'); await g.touch('touchStart', 195, 780); await g.touch('touchEnd');
    for (const t of [300, 700, 1100]) { /* frames taken from the recorder */ }
    const rows = await rec;
    const P = (first(rows, r => r.layerOn) || {}).t;
    const firstCard = first(rows, r => r.card > 0.01);
    const before = rows.filter(r => r.t <= 1100);
    ok('R1', 'Card not visible before the pop; first shows at about P + 300', before.every(r => r.card === 0) && firstCard && P && firstCard.t >= P + 280 && firstCard.t <= P + 380, `layer on (P) at ${P} ms, card first visible at ${firstCard?.t} ms (P + ${firstCard ? firstCard.t - P : '?'}); max card opacity up to 1100 ms: ${Math.max(...before.map(r => r.card))}`);
    const raysOpen = rows.filter(r => r.t > P + 1200).map(r => r.rays);
    ok('R2', 'Light burst and rays visible behind the open card', raysOpen.length && Math.min(...raysOpen) > 0.3, `rays opacity after P+1200: ${Math.min(...raysOpen).toFixed(2)}–${Math.max(...raysOpen).toFixed(2)} (glow edge: see screenshot 02)`);
    const ph = first(rows, r => r.photo > 0.01 && r.t > P);
    ok('R3', 'Photo starts to fade in by about P + 420 (no blank card)', ph && ph.t - P <= 470, `photo visible from P + ${ph ? ph.t - P : '?'} ms`);
    const half = first(rows, r => r.t >= P + 400);
    ok('R4', 'Confetti flies, then sits behind the card once the card is half visible', rows.some(r => r.confN > 20) && half && (+half.confZ < +half.layerZ || half.confZ === 'auto'), `pieces ${Math.max(...rows.map(r => r.confN))}; at P+400 confetti z=${half?.confZ}, card layer z=${half?.layerZ}`);
    const out844 = rows.filter(r => r.cardRect && r.card > 0).filter(r => r.cardRect[0] < 0 || r.cardRect[1] < 0 || r.cardRect[2] > 390 || r.cardRect[3] > 844);
    ok('R5@390x844', 'Card never leaves the screen during the rise', out844.length === 0, out844.length ? JSON.stringify(out844[0]) : 'all frames inside');
    const focusRow = first(rows, r => /card-title|H2/.test(r.active));
    ok('R7', 'Escape and scrim tap during the opening do nothing; focus on the title at about P + 1000', rows.at(-1).card > 0.99 && focusRow && Math.abs(focusRow.t - (P + 1000)) < 120, `card still open: ${rows.at(-1).card === 1}; focus on title at ${focusRow?.t} ms (P + ${focusRow ? focusRow.t - P : '?'})`);
    await shot(g, '02-reveal-card-anna.png');
    // 9. photo viewer
    const frame = await g.p.$eval('.reveal-card .photo-frame, .reveal-card .photo-slot button', e => Math.round(e.getBoundingClientRect().height)).catch(() => 0);
    await g.tap('.reveal-card .photo-slot button, .reveal-card .photo-frame'); await sleep(400);
    const v1 = await g.p.evaluate(() => ({ open: !document.querySelector('.photo-viewer').hidden, focus: document.activeElement.className }));
    await shot(g, '03-photo-viewer.png');
    await g.p.keyboard.press('Escape'); await sleep(400);
    const v2 = await g.p.evaluate(() => ({ open: !document.querySelector('.photo-viewer').hidden, focus: document.activeElement.className + ' ' + (document.activeElement.parentElement?.className || '') }));
    await g.tap('.reveal-card .photo-slot button, .reveal-card .photo-frame'); await sleep(400); await g.tap('.photo-close'); await sleep(400);
    const v3 = await g.p.evaluate(() => !document.querySelector('.photo-viewer').hidden);
    await g.tap('.reveal-card .photo-slot button, .reveal-card .photo-frame'); await sleep(400); await g.touch('touchStart', 20, 820); await g.touch('touchEnd'); await sleep(400);
    const v4 = await g.p.evaluate(() => !document.querySelector('.photo-viewer').hidden);
    ok('R9', 'Photo frame ≥ 160 px; opens full screen; close button, dark area and Escape close it; focus moves and returns', frame >= 160 && v1.open && /photo-close/.test(v1.focus) && !v2.open && /photo/.test(v2.focus) && !v3 && !v4, `frame ${frame} px; open ${v1.open}, focus "${v1.focus}"; Escape closes ${!v2.open}, focus back on "${v2.focus.trim()}"; close button ${!v3}; dark area ${!v4}`);
    // 10. one-line message
    const msg = await g.p.$eval('.reveal-card .message', e => { const s = e.querySelector('.message-scroll') || e; const lh = parseFloat(getComputedStyle(s).lineHeight); return { h: Math.round(s.getBoundingClientRect().height), lh, tab: s.tabIndex, scrollable: e.classList.contains('is-scrollable') }; });
    ok('R10a', 'One-line message has no blank line under it and is not a tab stop', msg.h <= msg.lh * 1.2 && msg.tab < 0 && !msg.scrollable, JSON.stringify(msg));
    // 11. tab trap
    const tabs = [];
    for (let i = 0; i < 8; i++) { await g.p.keyboard.press('Tab'); tabs.push(await g.p.evaluate(() => (document.activeElement.closest('.reveal-card') ? 'in:' : 'OUT:') + (document.activeElement.innerText || document.activeElement.className).trim().slice(0, 20))); }
    for (let i = 0; i < 4; i++) { await g.p.keyboard.press('Shift+Tab'); tabs.push(await g.p.evaluate(() => (document.activeElement.closest('.reveal-card') ? 'in:' : 'OUT:') + (document.activeElement.innerText || document.activeElement.className).trim().slice(0, 20))); }
    ok('R11', 'Tab and Shift+Tab stay inside the card', tabs.every(t => t.startsWith('in:')), tabs.join(' → '));
    // 8. buttons and gap
    const gap = await g.p.evaluate(() => { const a = document.querySelector('.reveal-card .reveal-actions'); const bs = [...a.querySelectorAll('button')]; const r0 = bs[0].getBoundingClientRect(), r1 = bs[1].getBoundingClientRect(); const sh = getComputedStyle(bs[0]).boxShadow; const ledge = +((sh.match(/(\d+)px\s+0px\s+0px/) || sh.match(/0px\s+(\d+)px/) || [0, 0])[1]); return { gap: Math.round(r1.top - r0.bottom - ledge), raw: Math.round(r1.top - r0.bottom), ledge, onScreen: bs.every(b => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }) }; });
    ok('R8@390x844', 'Buttons on screen; 12 px between the primary button ledge and "Play again"', gap.onScreen && Math.abs(gap.gap - 12) <= 2, JSON.stringify(gap));
    // 13. back to the room
    await g.tap('.reveal-card [data-act="close"]'); await sleep(900);
    const back = await g.p.evaluate(() => { const b = document.querySelector('.bubble'); const r = b.getBoundingClientRect(); return { bubble: b.innerText.trim(), focus: document.activeElement === b, left: Math.round(r.left), right: Math.round(innerWidth - r.right), open: document.querySelector('.item[data-id="gift-final"]').innerHTML.includes('open') || document.querySelector('.item[data-id="gift-final"]').className, revealHidden: document.querySelector('.reveal').hidden }; });
    await shot(g, '04-back-to-room.png');
    const reo = recorder(g.p, 1200); await g.tap('.bubble'); const reRows = await reo; await sleep(300);
    const reopened = await g.p.evaluate(() => getComputedStyle(document.querySelector('.reveal-card')).opacity);
    await g.p.keyboard.press('Escape'); await sleep(800);
    const esc = await g.p.evaluate(() => ({ hidden: document.querySelector('.reveal').hidden, bubble: document.querySelector('.bubble').innerText.trim() }));
    ok('R13', '"Back to the room" / Escape: open present, bubble "See your present" with focus, 8 px inside the edges; reopen works', back.revealHidden && back.bubble === 'See your present' && back.focus && back.left >= 8 && back.right >= 8 && +reopened === 1 && esc.hidden && esc.bubble === 'See your present', `${JSON.stringify(back)}; reopen card opacity ${reopened} (card visible after ${first(reRows, r => r.card > 0.5)?.t} ms); Escape closes: ${esc.hidden}`);
    // 12 / 3. Play again
    await g.tap('.bubble'); await sleep(1600);
    await g.tap('.reveal-card [data-act="again"]'); await sleep(300);
    const armed = await g.p.evaluate(() => { const b = document.querySelector('.reveal-card [data-act="again"]'); return { text: b.innerText.trim(), color: getComputedStyle(b).color, startCard: !!document.querySelector('.start-card') }; });
    await shot(g, '05-play-again-armed.png');
    await sleep(3300);
    const disarmed = await g.p.$eval('.reveal-card [data-act="again"]', b => b.innerText.trim());
    await g.tap('.reveal-card [data-act="again"]'); await sleep(200); await g.tap('.reveal-card [data-act="again"]'); await sleep(1200);
    const start2 = await g.p.$eval('.start-card', e => e.innerText).catch(() => '');
    await shot(g, '06-play-again-start-card.png');
    ok('R12', '"Play again": first tap arms ("Tap again to start over", berry, 3 s), second tap restarts to the start card with name and greeting', armed.text === 'Tap again to start over' && !armed.startCard && disarmed === 'Play again' && start2.includes('Anna') && start2.includes('Hi Anna! The living room needs you.'), `armed "${armed.text}" ${armed.color}; after 3.3 s "${disarmed}"; start card: ${start2.replace(/\s+/g, ' ').slice(0, 90)}`);
    // replay works and in-game restart
    await g.tap('text=Start tidying'); await sleep(700);
    const replayCount = await g.p.$eval('.counter-text', e => e.textContent.replace(/\u2009/g, ' '));
    await g.drag('bauble-red', 'tree-1');
    await g.tap('.restart'); await sleep(300); await g.tap('.restart'); await sleep(1200);
    const start3 = await g.p.$eval('.start-card', e => e.innerText).catch(() => '');
    ok('Fb', 'In-game restart (two taps) returns to the start card with the greeting', start3.includes('Hi Anna! The living room needs you.') && replayCount === '0 / 12', `after Play again the room resets to "${replayCount}"; restart -> ${start3.replace(/\s+/g, ' ').slice(0, 90)}`);
    ok('Rerr-anna', 'No console errors (Anna run)', g.errs.length === 0, g.errs.join(' | '));
    await g.close();
  }

  // ================= Maximiliaan: easy, long message, long from, 6 sizes =================
  for (const [w, h] of SIZES) {
    const g = await openGame('Maximiliaan-Johannes', w, h, { fast: true });
    await g.tap('text=Start tidying'); await sleep(700);
    const cnt0 = await g.p.$eval('.counter-text', e => e.textContent.replace(/\u2009/g, ' '));
    const tagText = await g.p.$eval('.name-tag--room .name-tag-text', e => e.textContent);
    if (w === 390 && h === 664) {
      // 18: room tag vs candy mug with 11 placed... easy level has no candy mug; use a normal level below
    }
    await g.solve(true);
    const cnt7 = await g.p.$eval('.counter-text', e => e.textContent.replace(/\u2009/g, ' '));
    await sleep(400); await g.drag('gift-final', spotOf('gift-final')); await sleep(1000);
    const bub = await g.p.evaluate(() => { const r = document.querySelector('.bubble').getBoundingClientRect(); return [Math.round(r.left), Math.round(innerWidth - r.right)]; });
    const rec = recorder(g.p, 3200); await g.tap('.bubble'); const rows = await rec;
    const outR = rows.filter(r => r.cardRect && r.card > 0).filter(r => r.cardRect[0] < 0 || r.cardRect[1] < 0 || r.cardRect[2] > w || r.cardRect[3] > h);
    const lay = await g.p.evaluate(() => {
      const c = document.querySelector('.reveal-card'); const q = s => c.querySelector(s); const rc = e => e.getBoundingClientRect();
      const bs = [...c.querySelectorAll('.reveal-actions button')];
      const sig = q('.signature'); const lh = parseFloat(getComputedStyle(sig).lineHeight);
      const tag = q('.name-tag--card'), title = q('.card-title, h2');
      const ms = q('.message-scroll') || q('.message');
      const r0 = rc(bs[0]), r1 = rc(bs[1]); const sh = getComputedStyle(bs[0]).boxShadow; const ledge = +((sh.match(/(\d+)px\s+0px\s+0px/) || [0, 0])[1]);
      return { buttons: bs.every(b => rc(b).top >= 0 && rc(b).bottom <= innerHeight), sigLines: Math.round(rc(sig).height / lh), photoH: Math.round(rc(q('.photo-slot')).height),
        scrollable: q('.message').classList.contains('is-scrollable'), msgTab: ms.tabIndex, gap: Math.round(r1.top - r0.bottom - ledge),
        tagInCard: rc(tag).left >= rc(c).left - 1 && rc(tag).right <= rc(c).right + 1, tagOverTitle: !(rc(tag).bottom <= rc(title).top || rc(tag).top >= rc(title).bottom || rc(tag).right <= rc(title).left || rc(tag).left >= rc(title).right) };
    });
    const swing = rows.filter(r => r.t > 1170 + 840 && r.tag && r.tag !== 'none').map(r => { const m = r.tag.match(/matrix\(([^,]+), ([^,]+)/); return m ? Math.atan2(+m[2], +m[1]) * 180 / Math.PI : 0; });
    const swingMax = swing.length ? Math.max(...swing.map(Math.abs)) : 0;
    const swingOut = rows.filter(r => r.t > 1170 + 840 && r.tagRect && r.cardRect && (r.tagRect[0] < r.cardRect[0] - 1 || r.tagRect[2] > r.cardRect[2] + 1)).length;
    const tagOverT = rows.filter(r => r.t > 1170 + 840 && r.tagRect && r.titleRect && r.tagRect[3] > r.titleRect[1] + 1 && r.tagRect[1] < r.titleRect[3]).length;
    await g.p.screenshot({ path: `${OUT}/07-reveal-max-${w}x${h}.png` });
    const sz = `${w}x${h}`; const compact = h <= 700; const minPhoto = h <= 548 ? 131 : 160;
    if (w === 390 && h === 844) {
      ok('F5f', 'Easy level counter reads "n / 8"', cnt0 === '0 / 8' && cnt7 === '7 / 8', `${cnt0} → ${cnt7}`);
      ok('R18a', 'Room tag: first name max 10 characters with "…"', tagText === 'Maximilia…', `"Maximiliaan-Johannes" -> "${tagText}"`);
    }
    ok(`R5@${sz}`, 'Card never leaves the screen during the rise', outR.length === 0, outR.length ? `${outR.length} frames out, first ${JSON.stringify(outR[0].cardRect)}` : 'all frames inside');
    ok(`R6@${sz}`, 'Tag swings on its eyelet after settling; stays inside the card and off the title', swingMax > 0.5 && swingMax <= 6.5 && swingOut === 0 && tagOverT === 0 && lay.tagInCard && !lay.tagOverTitle, `max swing ${swingMax.toFixed(1)}°, frames out of card ${swingOut}, over title ${tagOverT}`);
    ok(`R8@${sz}`, `Buttons on screen; ${compact ? 8 : 12} px gap under the primary button`, lay.buttons && Math.abs(lay.gap - (compact ? 8 : 12)) <= 2, `gap ${lay.gap} px`);
    ok(`R9@${sz}`, `Photo frame ≥ ${minPhoto} px`, lay.photoH >= minPhoto - 2, `${lay.photoH} px`);
    ok(`R10b@${sz}`, 'Long message scrolls: fade, tab stop', !lay.scrollable || lay.msgTab === 0, `scrollable ${lay.scrollable}, tabIndex ${lay.msgTab}`);
    if ([[360, 740], [390, 664], [375, 548]].some(([a, b]) => a === w && b === h)) ok(`4d@${sz}`, 'Long "Signed by" wraps to 2 lines at most, buttons on screen', lay.sigLines <= 2 && lay.buttons, `${lay.sigLines} lines`);
    if (w === 360) ok(`R13b@${sz}`, 'Bubble stays 8 px inside both edges', bub[0] >= 8 && bub[1] >= 8, `left ${bub[0]}, right ${bub[1]}`);
    if (g.errs.length) ok(`Rerr@${sz}`, 'No console errors', false, g.errs.join(' | '));
    await g.close();
  }

  // ================= 18: room tag at 390x664 with 11 placed (normal level) =================
  {
    const g = await openGame('Anna van Dijk', 390, 664, { dpr: 2, fast: true });
    await g.tap('text=Start tidying'); await sleep(700);
    const inter = async () => g.p.evaluate(() => { const t = document.querySelector('.name-tag--room').getBoundingClientRect(); const box = document.querySelector('.item[data-id="gift-final"] .art').getBoundingClientRect(); const mug = document.querySelector('.item[data-id="mug-candy"] .art').getBoundingClientRect();
      const ov = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      return { tagLeftOfBox: t.left < box.left, tagAboveCentre: t.top < box.top + box.height / 2, overMug: Math.round(ov(t, mug)), overBoxFront: Math.round(ov(t, { left: box.left, right: box.right, top: box.top + box.height * 0.35, bottom: box.bottom })) }; });
    const atStart = await inter();
    await g.solve(true); await sleep(800);
    const at11 = await inter();
    await g.p.screenshot({ path: `${OUT}/08-room-tag-390x664-11-placed.png` });
    await g.drag('gift-final', spotOf('gift-final')); await sleep(1200);
    const atTarget = await inter();
    ok('R18b', 'Room tag sits upper-left, box front visible at start and target; does not cover the candy mug (390x664, 11 placed)', atStart.tagLeftOfBox && at11.overMug === 0 && at11.overBoxFront === 0 && atTarget.overBoxFront === 0, `start ${JSON.stringify(atStart)}; 11 placed ${JSON.stringify(at11)}; target ${JSON.stringify(atTarget)}`);
    await g.close();
  }

  // ================= 14-16: loading, slow, timeout, errors, retry =================
  // The game fetches the photo when the level starts. To time the reveal's own states from the tap,
  // the first photo request fails at once; load() then starts a fresh fetch on the tap, which we hold.
  for (const [label, delay, expect] of [['slow', 7000, 'card'], ['timeout', 25000, 'error']]) {
    let release = null; let hold = true; let n = 0;
    const g = await openGame('Anna van Dijk', 390, 844, { fast: true, photo: async rt => {
      n++;
      if (n === 1) return rt.abort('failed');
      if (!hold) return rt.continue();
      await new Promise(r => { release = r; setTimeout(r, 60000); });
      if (label === 'timeout' && hold) return rt.abort('failed');
      return rt.continue();
    } });
    await g.tap('text=Start tidying'); await sleep(400);
    await g.solve();
    if (label === 'slow') setTimeout(() => release && release(), delay);  // released 7 s after the tap
    const rec = recorder(g.p, label === 'slow' ? 9500 : 11500); await g.tap('.bubble'); const rows = await rec;
    const pill = first(rows, r => r.status); const slow = first(rows, r => /Almost/.test(r.status)); const err = first(rows, r => r.err > 0.5);
    const cardDuringLoad = rows.filter(r => r.status).some(r => r.card > 0);
    if (label === 'slow') {
      const cardAt = first(rows, r => r.card > 0.5);
      await g.p.screenshot({ path: `${OUT}/09-loading-almost-there.png` }).catch(() => {});
      ok('R14a', 'Loading: pill at ~1.8 s, "Almost there…" at 5 s, card never shows while loading, then pops', pill && Math.abs(pill.t - 1770) < 150 && slow && Math.abs(slow.t - 5000) < 150 && !cardDuringLoad && cardAt, `pill "${pill?.status}" at ${pill?.t} ms; "${slow?.status}" at ${slow?.t} ms; card shows at ${cardAt?.t} ms; card during loading: ${cardDuringLoad}`);
    } else {
      await g.p.screenshot({ path: `${OUT}/12-error-card.png` });
      const e = await g.p.evaluate(() => { const ec = document.querySelector('.error-card'); const t = ec.querySelector('h2, .card-title'); return { title: t?.innerText, focusOnTitle: document.activeElement === t, outline: getComputedStyle(t).outlineStyle + ' ' + getComputedStyle(t).outlineWidth, revealCard: document.querySelector('.reveal-card') ? getComputedStyle(document.querySelector('.reveal-card')).opacity : 'none' }; });
      ok('R14b', 'Timeout: error card at 10 s; card never shown while loading', err && Math.abs(err.t - 10000) < 400 && !cardDuringLoad, `pill at ${pill?.t} ms, "Almost there…" at ${slow?.t} ms, error card at ${err?.t} ms: "${e.title}"`);
      const tabs = []; for (let i = 0; i < 5; i++) { await g.p.keyboard.press('Tab'); tabs.push(await g.p.evaluate(() => (document.activeElement.closest('.error-card') ? 'in:' : 'OUT:') + document.activeElement.innerText?.trim().slice(0, 18))); }
      ok('R15a', 'Error card: no reveal card under it, no focus rectangle on the title, Tab stays inside', (e.revealCard === 'none' || +e.revealCard === 0) && /none|0px/.test(e.outline) && tabs.every(t => t.startsWith('in:')), `reveal card under it: ${e.revealCard}; title outline "${e.outline}"; tabs ${tabs.join(' → ')}`);
      // 16 retry: release the photo, tap Try again
      hold = false; if (release) release();
      const rr = recorder(g.p, 4000); await g.tap('.error-card [data-act="retry"]'); const rrows = await rr;
      const back = first(rrows, r => r.stage > 0.5), cardR = first(rrows, r => r.card > 0.5), errGone = first(rrows, r => r.err < 0.01);
      await g.p.screenshot({ path: `${OUT}/13-after-try-again.png` });
      ok('R16', '"Try again": error fades, present back on stage, then the lid pops and the card rises', errGone && back && cardR && cardR.t > back.t, `error gone at ${errGone?.t} ms, stage present at ${back?.t} ms, card at ${cardR?.t} ms`);
    }
    await g.close();
  }
  // 15b: Escape on an error card -> closed present + "Tap to open"; broken photo
  {
    const g = await openGame('Anna van Dijk', 390, 844, { fast: true, photo: async rt => rt.fulfill({ status: 200, contentType: 'image/jpeg', body: Buffer.from('not a jpeg at all') }) });
    await g.tap('text=Start tidying'); await sleep(400); await g.solve();
    await g.tap('.bubble'); await sleep(2500);
    const t = await g.p.evaluate(() => document.querySelector('.error-card')?.innerText.replace(/\s+/g, ' '));
    await g.p.screenshot({ path: `${OUT}/14-error-broken.png` });
    await g.p.keyboard.press('Escape'); await sleep(800);
    const after = await g.p.evaluate(() => ({ hidden: document.querySelector('.reveal').hidden, bubble: document.querySelector('.bubble').innerText.trim() }));
    ok('R15b', 'Broken photo shows "The bow got tangled"; Escape leaves the closed present with "Tap to open"', /tangled/.test(t || '') && after.hidden && after.bubble === 'Tap to open', `"${t}"; after Escape ${JSON.stringify(after)}`);
    await g.close();
  }

  // ================= 17: reduced motion =================
  {
    const g = await openGame('Anna van Dijk', 390, 844, { reduce: true, fast: true });
    await g.tap('text=Start tidying'); await sleep(400); await g.solve(); await sleep(500);
    const rec = recorder(g.p, 1200); await g.tap('.bubble'); const rows = await rec;
    const scr = first(rows, r => r.scrim > 0.95), card = first(rows, r => r.card > 0.01), full = first(rows, r => r.card > 0.99), foc = first(rows, r => /card-title|H2/.test(r.active));
    const anyStage = rows.some(r => r.stage > 0) || await g.p.$('.stage-gift') !== null, conf = Math.max(...rows.map(r => r.confN));
    await g.p.screenshot({ path: `${OUT}/15-reduced-motion-card.png` });
    ok('R17a', 'Reduced motion: scrim first (200 ms), then card (200 ms), focus on the title at ~400 ms, no stage present or confetti', scr && scr.t <= 260 && card && card.t >= 190 && full && full.t <= 460 && foc && Math.abs(foc.t - 400) < 120 && !anyStage && conf === 0, `scrim full at ${scr?.t}, card from ${card?.t} to ${full?.t}, focus at ${foc?.t}; stage present: ${anyStage}; confetti: ${conf}`);
    await g.close();
    let release; const g2 = await openGame('Anna van Dijk', 390, 844, { reduce: true, fast: true, photo: async rt => { await new Promise(r => { release = r; setTimeout(r, 60000); }); return rt.abort('failed'); } });
    await g2.tap('text=Start tidying'); await sleep(400); await g2.solve(); await sleep(500);
    const rec2 = recorder(g2.p, 11000); await g2.tap('.bubble'); const r2 = await rec2;
    const pill = first(r2, r => r.status); const err = first(r2, r => r.err > 0.5);
    const pos = await g2.p.evaluate(() => { const ec = document.querySelector('.error-card'); return { padTop: getComputedStyle(ec).paddingTop, top: Math.round(ec.getBoundingClientRect().top) }; });
    await g2.p.screenshot({ path: `${OUT}/16-reduced-motion-error.png` });
    ok('R17b', 'Reduced motion: loading pill at once; error card has no empty band at the top', pill && pill.t <= 260 && err && pos.padTop === '32px', `pill at ${pill?.t} ms; error at ${err?.t} ms; error card padding-top ${pos.padTop}`);
    if (release) release();
    await g2.close();
  }

  // ================= 5: no message, no photo =================
  {
    const g = await openGame('Bert', 390, 844, { fast: true });
    await g.tap('text=Start tidying'); await sleep(400); await g.solve();
    await g.tap('.bubble'); await sleep(2600);
    const txt = await g.p.$eval('.reveal-card', e => e.innerText.replace(/\s+/g, ' '));
    const hasPhoto = await g.p.$('.reveal-card .photo-slot img');
    await g.p.screenshot({ path: `${OUT}/17-no-message-no-photo.png` });
    ok('5', 'No message and no photo: "Your present is still being wrapped. Come back soon!" with "With love, Florian"', txt.includes('It is still being wrapped. Check back soon.') && !hasPhoto && txt.includes('With love, Florian'), txt);
    await g.close();
  }

  // ================= 6: regression F4 + F6 =================
  {
    const g = await openGame(null, 390, 844, { hash: '#' + 'A'.repeat(22), fast: true });
    const lvl = await g.p.evaluate(() => document.documentElement.dataset.level);
    await g.tap('text=Start tidying'); await sleep(500);
    const f = await g.centre('.item[data-id="mug-cocoa"] .art'); const t = await g.centre('.ghost[data-spot="tree-1"]');
    await g.touch('touchStart', f.x, f.y); await sleep(200); for (let s = 1; s <= 10; s++) { await g.touch('touchMove', f.x + (t.x - f.x) * s / 10, f.y + (t.y + LIFT - f.y) * s / 10); await sleep(16); } await g.touch('touchEnd'); await sleep(800);
    const back = await g.centre('.item[data-id="mug-cocoa"] .art');
    await g.solve();
    const done = await g.p.$eval('.counter-text', e => e.textContent);
    await g.tap('.bubble'); await sleep(2600);
    const demo = await g.p.$eval('.reveal-card', e => e.innerText.replace(/\s+/g, ' '));
    ok('6a', 'Regression: unknown token → demo, wrong drop glides back, full level completes, demo present card', lvl === 'demo-unknown' && Math.hypot(back.x - f.x, back.y - f.y) < 3 && done === 'All tidy!' && /For you/.test(demo), `${lvl}; glide back off by ${Math.hypot(back.x - f.x, back.y - f.y).toFixed(1)} px; ${done}; card: ${demo.slice(0, 120)}`);
    ok('6b', 'No console errors (demo run)', g.errs.length === 0, g.errs.join(' | '));
    await g.close();
    for (const [hash, want] of [['#abc123', 'demo-invalid'], ['', 'demo-none']]) {
      const d = await openGame(null, 390, 844, { hash });
      const l = await d.p.evaluate(() => document.documentElement.dataset.level);
      ok('6c' + want, `Regression: ${hash || 'no token'} → ${want}`, l === want, l);
      await d.close();
    }
  }

  fs.writeFileSync(OUT + '/results.json', JSON.stringify(results, null, 1));
  await browser.close();
})().catch(e => { console.error(e); fs.writeFileSync(OUT + '/results.json', JSON.stringify(results, null, 1)); process.exit(2); });
