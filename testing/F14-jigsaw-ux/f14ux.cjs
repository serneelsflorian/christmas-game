// F14 jigsaw UX (PR 35). Server on :5174 with the f14data recipients (Anna normal + landscape jigsaw,
// Bert easy + portrait jigsaw, Carl no jigsaw); adds Eva (normal + portrait jigsaw).
// Env: REPO, DATA_DIR, IN7, RESTART, ONLY (comma list of sections). Usage: node f14ux.cjs <outDir>
const { chromium, devices } = require('playwright');
const fs = require('fs');
const { execSync } = require('child_process');
const BASE = 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const { REPO, DATA_DIR, IN7 } = process.env;
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const run = s => !ONLY.length || ONLY.includes(s);
const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
const LEVEL = JSON.parse(fs.readFileSync(REPO + '/design/targets.json', 'utf8'));
const spotOf = id => LEVEL.items.find(i => i.id === id).target.spot;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const recs = () => { const j = JSON.parse(fs.readFileSync(DATA_DIR + '/recipients.json', 'utf8')); return Array.isArray(j) ? j : j.recipients; };
const by = n => recs().find(r => r.name === n);
const res = []; const ok = (n, p, d) => { res.push({ n, p, d }); console.log(p ? 'PASS' : 'FAIL', n, '|', d); fs.writeFileSync(OUT + '/ux-results.json', JSON.stringify(res, null, 1)); };
let calls = 0;
const SIZES = process.env.SIZES ? JSON.parse(process.env.SIZES) : [[360, 740], [390, 844], [430, 932]];

(async () => {
  const b = await chromium.launch();
  if (!by('Eva')) {
    const a = await (await b.newContext()).newPage();
    await a.goto(BASE + '/admin'); await a.fill('input[name=password]', PW); await a.click('button[type=submit]');
    await a.fill('input[name=name]', 'Eva'); await a.click('form[action="/admin/recipients"] button[type=submit]');
    const r = by('Eva');
    await a.goto(BASE + '/admin/recipients/' + r.id); await a.fill('#message', 'Theatre tickets!');
    await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${r.id}"] button[type=submit]`)]);
    await a.goto(BASE + '/admin/recipients/' + r.id); await a.setInputFiles('#jigsaw', IN7 + '/portrait.jpg');
    await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${r.id}/jigsaw"] button[type=submit]`)]);
    await a.context().close();
  }

  async function session(name, o = {}) {
    if (calls + 3 > 48) { execSync(process.env.RESTART); calls = 0; } calls += 3;
    const ctx = o.ctxObj || await b.newContext({ ...devices['iPhone 13'], viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: 2, ...(o.reduced ? { reducedMotion: 'reduce' } : {}) });
    const p = await ctx.newPage(); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { window.__cancels = 0; window.addEventListener('pointercancel', () => window.__cancels++, true); });
    const jreq = [];
    await p.route('**/api/jigsaw', async rt => { jreq.push(Date.now()); if (o.jigsaw) return o.jigsaw(rt, jreq.length); return rt.continue(); });
    const cdp = await ctx.newCDPSession(p);
    const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const c = s => p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const tap = async s => { const q = await c(s); await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
    const drag = async (f, t, steps = 10, hold = 60, up = 0) => { await touch('touchStart', f.x, f.y); await sleep(hold); if (up) { for (let k = 1; k <= 3; k++) { await touch('touchMove', f.x, f.y - up * k / 3); await sleep(16); } f = { x: f.x, y: f.y - up }; } for (let s = 1; s <= steps; s++) { await touch('touchMove', f.x + (t.x - f.x) * s / steps, f.y + (t.y - f.y) * s / steps); await sleep(16); } await touch('touchEnd'); };
    const S = { ctx, p, errs, jreq, touch, tap, drag, c };
    S.open = async () => { await p.goto(BASE + '/play/#' + by(name).token); await p.waitForSelector('text=Start tidying'); };
    S.tidy = async () => {
      await tap('text=Start tidying'); await sleep(600);
      const ids = (await p.$$eval('.item', es => es.map(e => e.dataset.id))).filter(i => i !== 'gift-final').concat('gift-final');
      for (const id of ids) { const f = await c(`.item[data-id="${id}"] .art`), t = await c(`.ghost[data-spot="${spotOf(id)}"]`); await drag(f, { x: t.x, y: t.y + 24 }); await sleep(id === 'gift-final' ? 1200 : 550); }
    };
    // present tap -> puzzle card -> "Solve the puzzle" -> jigsaw ready (after the spill)
    S.toCard = async () => { await tap('.bubble'); await p.waitForSelector('.puzzle-layer.is-on', { timeout: 8000 }).catch(() => {}); await p.waitForFunction(() => { const l = document.querySelector('.puzzle-layer'); return l && !l.inert; }, null, { timeout: 5000 }).catch(() => {}); };
    S.toJigsaw = async () => { await S.toCard(); await tap('.puzzle-layer .btn-primary'); await p.waitForSelector('.jig', { timeout: 5000 }); await sleep(o.reduced ? 400 : 1400); };
    if (!o.noOpen) await S.open();
    return S;
  }
  const state = p => p.evaluate(() => {
    const root = document.querySelector('.jig'); if (!root) return null;
    const board = root.querySelector('.jig-board').getBoundingClientRect();
    const cols = +root.dataset.cols, rows = +root.dataset.rows;
    const sc = root.querySelector('.jig-tray-scroll');
    const pieces = [...root.querySelectorAll('.piece')].map(e => {
      const r = (e.querySelector('.piece-line') || e).getBoundingClientRect(); const cell = e.closest('.jig-cell');
      return { i: +e.dataset.i, placed: e.classList.contains('is-placed'), lifted: e.classList.contains('is-lifted'), inTray: !!cell && !e.classList.contains('is-placed'), rect: [r.left, r.top, r.right, r.bottom], cell: cell ? (q => [q.left, q.top, q.right, q.bottom])(cell.getBoundingClientRect()) : null, label: e.getAttribute('aria-label'), d: e.querySelector('path')?.getAttribute('d') };
    });
    const tray = root.querySelector('.jig-tray').getBoundingClientRect();
    return { cols, rows, total: cols * rows, placed: +root.dataset.placed, board: [board.left, board.top, board.width, board.height], tray: [tray.left, tray.top, tray.right, tray.bottom], scrollLeft: sc.scrollLeft, scrollW: sc.scrollWidth, clientW: sc.clientWidth, trayRows: +getComputedStyle(root).getPropertyValue('--tray-rows'), cell: parseFloat(getComputedStyle(root).getPropertyValue('--jig-tray-cell')), counter: root.querySelector('.counter-text').textContent, counterSr: root.querySelector('.jig-counter .sr-only').textContent, help: (h => !h.hidden && !h.classList.contains('is-sr'))(root.querySelector('.jig-help')), helpHidden: root.querySelector('.jig-help').classList.contains('is-hidden'), toast: root.querySelector('.jig-toast.is-shown')?.textContent || '', peek: root.querySelector('.jig-peek').getAttribute('aria-pressed'), solved: root.classList.contains('is-solved'), cancels: window.__cancels, pieces, vw: innerWidth, vh: innerHeight };
  });
  const slot = (st, i) => { const [bx, by_, bw, bh] = st.board; const c = i % st.cols, r = Math.floor(i / st.cols); return { x: bx + (c + 0.5) * bw / st.cols, y: by_ + (r + 0.5) * bh / st.rows, ch: bh / st.rows }; };
  // finger position so that the lifted body centre lands on `t` (centre = finger - (0, ch*1.06/2 + 10))
  const fingerFor = (t, ch, lift = 1.06) => ({ x: t.x, y: t.y + ch * lift / 2 + 10 });
  const bring = (p, i) => p.evaluate(i => { const e = document.querySelector(`.jig .piece[data-i="${i}"]`); const sc = document.querySelector('.jig-tray-scroll'); const cell = e.closest('.jig-cell'); sc.scrollLeft = cell.offsetLeft - 30; }, i).then(() => sleep(120));
  const grabOf = async (p, i) => p.evaluate(i => { const e = document.querySelector(`.jig .piece[data-i="${i}"]`); const r = e.getBoundingClientRect(); for (const [fx, fy] of [[.5, .5], [.45, .45], [.55, .55], [.5, .4], [.5, .6], [.4, .5], [.6, .5]]) { const x = r.left + r.width * fx, y = r.top + r.height * fy; const h = document.elementFromPoint(x, y); if (h && h.closest('.piece') === e) return { x, y }; } return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, i);
  async function placeByTouch(S, i, miss = 6) {
    await bring(S.p, i); const st = await state(S.p); const s = slot(st, i); const g = await grabOf(S.p, i);
    const f = fingerFor({ x: s.x + miss, y: s.y - miss }, s.ch);
    await S.drag(g, f, 12, 60, 24); await sleep(450);
  }
  async function solveByTouch(S) {
    let n = 0;
    for (let guard = 0; guard < 80; guard++) {
      const st = await state(S.p); if (!st || st.solved) break;
      const next = st.pieces.find(q => q.inTray && !q.placed); if (!next) break;
      await placeByTouch(S, next.i); n++;
    }
    return n;
  }
  const revealUp = p => p.waitForFunction(() => { const c = document.querySelector('.reveal-card'); return c && +getComputedStyle(c).opacity > 0.99; }, null, { timeout: 10000 }).then(() => true, () => false);

  // ================= 1 + 2: layout, tray, gestures, count, own-slot snap at 3 widths =================
  if (run('layout')) for (const [w, h] of SIZES) for (const who of ['Eva', 'Bert']) {
    const S = await session(who, { w, h });
    await S.tidy(); await S.toJigsaw();
    const st = await state(S.p);
    const tag = `${who === 'Eva' ? 'normal' : 'easy'} portrait ${w}x${h}`;
    await S.p.screenshot({ path: `${OUT}/L-${w}-${who === 'Eva' ? 'normal' : 'easy'}-start.png` });
    // no overlap: every tray piece inside its own cell (tabs may reach 2 px into the 4 px gap), cells disjoint
    const inCell = st.pieces.filter(q => q.inTray).every(q => q.rect[0] >= q.cell[0] - 2.5 && q.rect[1] >= q.cell[1] - 2.5 && q.rect[2] <= q.cell[2] + 2.5 && q.rect[3] <= q.cell[3] + 2.5);
    const cells = st.pieces.filter(q => q.cell).map(q => q.cell);
    const tp = st.pieces.filter(q => q.inTray); let pieceOverlap = 0, maxOut = 0; for (const q of tp) maxOut = Math.max(maxOut, q.cell[0] - q.rect[0], q.cell[1] - q.rect[1], q.rect[2] - q.cell[2], q.rect[3] - q.cell[3]); for (let a = 0; a < tp.length; a++) for (let c2 = a + 1; c2 < tp.length; c2++) { const A = tp[a].rect, B = tp[c2].rect; if (A[0] < B[2] - 0.5 && B[0] < A[2] - 0.5 && A[1] < B[3] - 0.5 && B[1] < A[3] - 0.5) pieceOverlap++; }
    let cellOverlap = 0; for (let a = 0; a < cells.length; a++) for (let c2 = a + 1; c2 < cells.length; c2++) { const A = cells[a], B = cells[c2]; if (A[0] < B[2] - 0.5 && B[0] < A[2] - 0.5 && A[1] < B[3] - 0.5 && B[1] < A[3] - 0.5) cellOverlap++; }
    const boardClear = st.board[1] + st.board[3] <= st.tray[1];
    ok(`1a ${tag}: tray pieces sit in their own cells, no overlap, board above the tray, tray scrolls sideways`, inCell && pieceOverlap === 0 && cellOverlap === 0 && boardClear && st.vw === w, `${st.trayRows} tray row(s) x cell ${st.cell}px; ${st.pieces.length} pieces, outline boxes inside their cell (2.5 px tolerance) ${inCell}, worst overflow ${maxOut.toFixed(1)} px; overlapping piece outline boxes ${pieceOverlap}; overlapping cells ${cellOverlap}; board ${st.board.map(Math.round).join(',')} tray top ${Math.round(st.tray[1])}; scroll ${st.scrollW}>${st.clientW}`);
    // 2a: area-based count
    const N = who === 'Bert' ? 12 : Math.min(35, Math.max(16, Math.round(st.board[2] * st.board[3] / 58 / 58)));
    const cw = st.board[2] / st.cols, chh = st.board[3] / st.rows;
    ok(`2a ${tag}: piece count ${who === 'Bert' ? '12 (easy)' : 'area-based, within 16..35'}; bodies >= 44 px`, (who === 'Bert' ? st.total === 12 : st.total >= 16 && st.total <= 35 && Math.abs(st.total - N) <= Math.max(3, N * 0.15)) && cw >= 44 && chh >= 44, `${st.cols}x${st.rows} = ${st.total} (formula target ${N} from board ${Math.round(st.board[2])}x${Math.round(st.board[3])}); body ${cw.toFixed(0)}x${chh.toFixed(0)} px`);
    // 1b: 10 deg swipe on a piece scrolls the tray, lifts nothing
    const first = st.pieces.find(q => q.inTray);
    const g = await grabOf(S.p, first.i);
    const sl0 = (await state(S.p)).scrollLeft;
    await S.drag(g, { x: g.x - 150, y: g.y - 26 }, 12); await sleep(700);
    const s1 = await state(S.p);
    ok(`1b ${tag}: a 10° swipe on a piece scrolls the tray and lifts nothing`, (s1.scrollW <= s1.clientW || s1.scrollLeft > sl0 + 100) && !s1.pieces.some(q => q.lifted) && s1.placed === 0, `scrollLeft ${sl0} -> ${Math.round(s1.scrollLeft)}${s1.scrollW <= s1.clientW ? ' (all pieces fit: nothing to scroll)' : ''}; lifted ${s1.pieces.some(q => q.lifted)}`);
    // 1c: diagonal lift (40 deg up-right, then held, then a 60 px sideways pull) never cancels
    await S.p.evaluate(() => { document.querySelector('.jig-tray-scroll').scrollLeft = 0; }); await sleep(200);
    const s2 = await state(S.p); const pc = s2.pieces.find(q => q.inTray && q.rect[0] > 20 && q.rect[2] < w - 20);
    const g2 = await grabOf(S.p, pc.i);
    await S.touch('touchStart', g2.x, g2.y); await sleep(50);
    for (let k = 1; k <= 8; k++) { await S.touch('touchMove', g2.x + k * 4.6, g2.y - k * 3.9); await sleep(16); }
    for (let k = 1; k <= 8; k++) { await S.touch('touchMove', g2.x + 36.8 + k * 7.5, g2.y - 31); await sleep(16); }
    const mid = await state(S.p); const lifted = mid.pieces.find(q => q.i === pc.i).lifted;
    await S.touch('touchEnd'); await sleep(700);
    const s3 = await state(S.p);
    // 1d: 350 ms hold then a sideways pull also lifts
    const g3 = await grabOf(S.p, pc.i);
    await S.touch('touchStart', g3.x, g3.y); await sleep(450);
    for (let k = 1; k <= 8; k++) { await S.touch('touchMove', g3.x - k * 8, g3.y); await sleep(16); }
    const mid2 = await state(S.p); const lifted2 = mid2.pieces.find(q => q.i === pc.i).lifted;
    await S.touch('touchEnd'); await sleep(700);
    const s4 = await state(S.p);
    ok(`1c ${tag}: a 40° diagonal lift from the tray lifts and stays lifted through a sideways pull; a 350 ms hold + sideways pull lifts too; no pointercancel; dropped off-slot pieces go back to the tray`, lifted && lifted2 && s4.cancels === 0 && s3.pieces.find(q => q.i === pc.i).inTray && s4.pieces.find(q => q.i === pc.i).inTray, `diagonal lifted ${lifted}; hold-lift ${lifted2}; pointercancel ${s4.cancels}; back in tray ${s4.pieces.find(q => q.i === pc.i).inTray}`);
    // 2b: own slot only. Drop piece i exactly on a neighbour's slot: back to tray. Then on its own (6 px off): placed.
    const i = pc.i; const nb = (i % s4.cols) < s4.cols - 1 ? i + 1 : i - 1;
    await bring(S.p, i); let sx = await state(S.p);
    await S.drag(await grabOf(S.p, i), fingerFor(slot(sx, nb), slot(sx, nb).ch), 12, 60, 24); await sleep(700);
    const sWrong = await state(S.p);
    // instrumented own-slot drop
    await bring(S.p, i); const sy = await state(S.p); const sl6 = slot(sy, i); const g6 = await grabOf(S.p, i); const f6 = fingerFor({ x: sl6.x + 6, y: sl6.y - 6 }, sl6.ch);
    const hitI = await S.p.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.piece')?.dataset.i, g6);
    await S.touch('touchStart', g6.x, g6.y); await sleep(60); for (let k = 1; k <= 3; k++) { await S.touch('touchMove', g6.x, g6.y - 8 * k); await sleep(16); }
    for (let k = 1; k <= 12; k++) { await S.touch('touchMove', g6.x + (f6.x - g6.x) * k / 12, g6.y + (f6.y - g6.y) * k / 12); await sleep(16); }
    const pre = await S.p.evaluate(i => { const e = document.querySelector(`.jig .piece[data-i="${i}"]`); const r = e.getBoundingClientRect(); return { lifted: e.classList.contains('is-lifted'), cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; }, i);
    await S.touch('touchEnd'); await sleep(450);
    S._dbg6 = { hitI, i, grab: g6, slot: { x: +sl6.x.toFixed(1), y: +sl6.y.toFixed(1) }, finger: f6, pre };
    const sRight = await state(S.p); const dbg = await S.p.evaluate(i => { const e = document.querySelector(`.jig .piece[data-i="${i}"]`); return { cls: e.className, parent: e.parentElement.className }; }, i);
    ok(`2b ${tag}: a piece dropped on a neighbour's slot glides back to the tray; on its own slot (6 px off) it snaps in`, sWrong.placed === 0 && sWrong.pieces.find(q => q.i === i).inTray && sRight.placed === 1 && sRight.pieces.find(q => q.i === i).placed, `wrong slot -> placed ${sWrong.placed}, in tray ${sWrong.pieces.find(q => q.i === i).inTray}; own slot -> placed ${sRight.placed} (${JSON.stringify(dbg)}) ${JSON.stringify(S._dbg6)}`);
    if (w === 390) {
      // full solve by touch, seamless photo, flow to the reveal
      const n = await solveByTouch(S);
      const Z = Date.now();
      let solvedAt = null, goneAt = null;
      while (Date.now() - Z < 6000) { const s = await S.p.evaluate(() => ({ solved: document.querySelector('.jig .counter-text')?.textContent, gone: !document.querySelector('.jig') })); if (!solvedAt && s.solved === 'Solved!') solvedAt = Date.now() - Z; if (s.gone) { goneAt = Date.now() - Z; break; } if (solvedAt && !goneAt && Date.now() - Z > solvedAt + 700 && !S._shot) { S._shot = 1; await S.p.screenshot({ path: `${OUT}/F-${who}-solved-seamless.png` }); const seam = await S.p.evaluate(() => { const r = document.querySelector('.jig'); return { full: +getComputedStyle(r.querySelector('.jig-full')).opacity, slots: +getComputedStyle(r.querySelector('.jig-slots')).opacity, lines: [...r.querySelectorAll('.piece-line')].map(e => +getComputedStyle(e).strokeOpacity).reduce((a, b) => Math.max(a, b), 0), focus: document.activeElement?.className }; }); S._seam = seam; } await sleep(40); }
      const up = await revealUp(S.p);
      const card = await S.p.evaluate(() => document.querySelector('.reveal-card')?.innerText.replace(/\s+/g, ' '));
      await sleep(800); await S.p.screenshot({ path: `${OUT}/F-${who}-reveal.png` });
      ok(`2c ${tag}: solved completely by touch; the solved photo is seamless (outlines and slot lines at 0, full photo at 1)`, S._seam && S._seam.full > 0.99 && S._seam.slots < 0.01 && S._seam.lines < 0.01, `${n} drags; ${JSON.stringify(S._seam)}`);
      ok(`3c ${tag}: "Solved!" then the board folds into the present and the reveal opens`, solvedAt !== null && goneAt !== null && up && S.errs.length === 0, `"Solved!" at +${solvedAt} ms, jigsaw layer gone at +${goneAt} ms (spec ~200 + 1400 + 620), reveal "${card}"; console ${S.errs.join(' | ') || 'none'}`);
    }
    await S.ctx.close();
  }

  // ================= 3: flow, card, caption =================
  if (run('flow')) {
    const S = await session('Anna');
    const cap = await S.p.evaluate(() => document.body.innerText.match(/Takes about[^\n]*/)?.[0]);
    await S.p.screenshot({ path: `${OUT}/C-anna-start-card.png` });
    await S.tidy();
    const t0 = Date.now(); await S.tap('.bubble');
    await S.p.waitForSelector('.puzzle-layer.is-on', { timeout: 8000 }); const tCard = Date.now() - t0;
    await sleep(900);
    const card = await S.p.evaluate(() => { const l = document.querySelector('.puzzle-layer'); const c = l.querySelector('.card'); return { inert: l.inert, role: c.getAttribute('role'), modal: c.getAttribute('aria-modal'), title: c.querySelector('.card-title').textContent, body: c.querySelector('.card-body').textContent, btn: c.querySelector('.btn-primary').textContent, focus: document.activeElement?.id, lock: !!document.querySelector('.stage-lock'), close: !!c.querySelector('[data-act="close"]'), bodyLines: (() => { const e = c.querySelector('.card-body'); return Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)); })() }; });
    await S.p.screenshot({ path: `${OUT}/C-anna-puzzle-card.png` });
    await S.p.keyboard.press('Escape'); await sleep(300);
    const still = await S.p.$('.puzzle-layer.is-on');
    ok('3a Present tap -> lock -> "One more thing…" card (dialog, no close, Escape does nothing, focus on the title)', card.title === 'One more thing…' && /locked with a puzzle/.test(card.body) && card.btn === 'Solve the puzzle' && card.role === 'dialog' && card.modal === 'true' && !card.inert && card.focus === 'puzzle-title' && card.lock && !card.close && !!still, `card at +${tCard} ms; ${JSON.stringify(card)}; still open after Escape ${!!still}`);
    await S.tap('.puzzle-layer .btn-primary'); await S.p.waitForSelector('.jig'); await sleep(1300);
    const st = await state(S.p);
    await S.p.screenshot({ path: `${OUT}/C-anna-jigsaw-spilled.png` });
    ok('3b "Solve the puzzle" opens the jigsaw: HUD with Peek and counter "0 / n", hint toast, help hidden, focus on the first tray piece', st && /^0 \/ \d+$/.test(st.counter) && st.toast === 'Drag the pieces into the frame.' && !st.help && await S.p.evaluate(() => document.activeElement?.classList.contains('piece')), `counter "${st.counter}", toast "${st.toast}", help shown ${st.help}`);
    ok('6a Start caption with a jigsaw: "Takes about 5 minutes."', cap === 'Takes about 5 minutes.', `"${cap}"`);
    // Peek
    await S.tap('.jig-peek'); await sleep(400);
    const pk = await S.p.evaluate(() => ({ pressed: document.querySelector('.jig-peek').getAttribute('aria-pressed'), cls: document.querySelector('.jig').classList.contains('is-peek'), full: +getComputedStyle(document.querySelector('.jig-full')).opacity }));
    await S.p.screenshot({ path: `${OUT}/P-peek-on.png` });
    await S.tap('.jig-peek'); await sleep(400);
    const pk2 = await S.p.evaluate(() => ({ pressed: document.querySelector('.jig-peek').getAttribute('aria-pressed'), full: +getComputedStyle(document.querySelector('.jig-full')).opacity }));
    await S.tap('.jig-peek'); await sleep(300);
    const s5 = await state(S.p); const pc = s5.pieces.find(q => q.inTray && q.rect[0] > 20 && q.rect[2] < 370); const g = await grabOf(S.p, pc.i);
    await S.touch('touchStart', g.x, g.y); await sleep(50); for (let k = 1; k <= 6; k++) { await S.touch('touchMove', g.x, g.y - k * 6); await sleep(16); }
    const pk3 = await S.p.evaluate(() => document.querySelector('.jig-peek').getAttribute('aria-pressed'));
    await S.touch('touchEnd'); await sleep(600);
    ok('4a Peek toggles the whole photo on and off (aria-pressed), and a lift turns it off', pk.pressed === 'true' && pk.cls && pk.full > 0.99 && pk2.pressed === 'false' && pk2.full < 0.01 && pk3 === 'false', `on ${JSON.stringify(pk)}; off ${JSON.stringify(pk2)}; after a lift ${pk3}`);
    await S.ctx.close();
    const C = await session('Carl');
    const capC = await C.p.evaluate(() => document.body.innerText.match(/Takes about[^\n]*/)?.[0]);
    const capB = await (async () => { const B = await session('Bert'); const x = await B.p.evaluate(() => document.body.innerText.match(/Takes about[^\n]*/)?.[0]); await B.ctx.close(); return x; })();
    await C.tidy(); await C.tap('.bubble'); const up = await revealUp(C.p);
    const noPuzzle = !(await C.p.$('.puzzle-layer')) && !(await C.p.$('.jig'));
    await C.p.screenshot({ path: `${OUT}/R-carl-no-jigsaw-reveal.png` });
    ok('6b No jigsaw (Carl): caption "Takes about 2 minutes.", no request, no puzzle card, present opens as before', capC === 'Takes about 2 minutes.' && C.jreq.length === 0 && up && noPuzzle && C.errs.length === 0, `Carl "${capC}"; Bert (easy + jigsaw) "${capB}"; jigsaw requests ${C.jreq.length}; reveal ${up}`);
    await C.ctx.close();
  }

  // ================= 4: help timing, keyboard, Tab trap =================
  if (run('keys')) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const S = await session('Eva', { ctxObj: ctx });
    await S.tidy(); await S.toJigsaw();
    const tStart = Date.now();
    // Tab order from the start
    const order = [];
    for (let k = 0; k < 60; k++) { await S.p.keyboard.press('Tab'); order.push(await S.p.evaluate(() => { const a = document.activeElement; return a ? (a.classList.contains('piece') ? 'piece' : a.className || a.tagName) + (a.closest('.jig') ? '' : ' OUTSIDE') : 'none'; })); }
    const back = [];
    for (let k = 0; k < 5; k++) { await S.p.keyboard.press('Shift+Tab'); back.push(await S.p.evaluate(() => { const a = document.activeElement; return (a.classList.contains('piece') ? 'piece' : a.className || a.tagName) + (a.closest('.jig') ? '' : ' OUTSIDE'); })); }
    const st0 = await state(S.p);
    const helpInTab = order.some(x => /jig-help/.test(x));
    const uniq = [...new Set(order)];
    ok('4b Tab trap: Tab and Shift+Tab stay inside the jigsaw (Peek, music?, tray pieces)', !order.some(x => /OUTSIDE/.test(x)) && !back.some(x => /OUTSIDE/.test(x)) && order.includes('piece') && order.some(x => /jig-peek/.test(x)), `distinct stops ${JSON.stringify(uniq)}; Shift+Tab ${JSON.stringify(back)}`);
    const vis0 = await S.p.evaluate(() => { const h = document.querySelector('.jig-help'); const r = h.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), clip: getComputedStyle(h).clipPath }; });
    await S.p.evaluate(() => document.querySelector('.jig .jig-cell .piece').focus());
    let focusedHelp = null; for (let k = 0; k < 60; k++) { await S.p.keyboard.press('Tab'); const fh = await S.p.evaluate(() => { const a = document.activeElement; if (!a.classList.contains('jig-help')) return null; const r = a.getBoundingClientRect(); const tray = document.querySelector('.jig-tray').getBoundingClientRect(); const brd = document.querySelector('.jig-board').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), clip: getComputedStyle(a).clipPath, text: a.textContent, top: Math.round(r.top), trayTop: Math.round(tray.top), boardBottom: Math.round(brd.bottom), order: [...document.querySelectorAll('.jig button, .jig [tabindex="0"]')].filter(e => !e.hidden && e.getClientRects().length).map(e => e.className.split(' ')[0]).slice(0, 3) }; }); if (fh) { focusedHelp = fh; break; } }
    await S.p.screenshot({ path: `${OUT}/K-help-skip-link-focused.png` });
    const t40 = Date.now() - tStart;
    ok('4c "Solve it for me" is reachable by keyboard from the start: first in the dialog tab order, visually hidden (1 px, clipped) until keyboard focus, shown in its slot on focus', helpInTab && vis0.w <= 1 && vis0.clip !== 'none' && focusedHelp && focusedHelp.w > 60 && focusedHelp.clip === 'none' && focusedHelp.order[0] === 'jig-help' && focusedHelp.text === 'Solve it for me', `in Tab cycle ${helpInTab} (at ${Math.round(t40 / 1000)} s); unfocused ${JSON.stringify(vis0)}; focused ${JSON.stringify(focusedHelp)}`);
    // Enter places the focused piece, focus to the next piece
    await S.p.evaluate(() => document.querySelector('.jig .jig-cell .piece').focus());
    const before = await S.p.evaluate(() => document.activeElement.dataset.i);
    await S.p.keyboard.press('Enter'); await sleep(500);
    const after = await S.p.evaluate(() => ({ i: document.activeElement.dataset.i, isPiece: document.activeElement.classList.contains('piece'), placed: +document.querySelector('.jig').dataset.placed }));
    await S.p.keyboard.press(' '); await sleep(500);
    const after2 = await S.p.evaluate(() => +document.querySelector('.jig').dataset.placed);
    ok('4d Enter and Space place the focused piece; focus moves to the next tray piece', after.placed === 1 && after2 === 2 && after.isPiece && after.i !== before, `placed ${after.placed} then ${after2}; focus ${before} -> ${after.i}`);
    // help at 60 s
    let shownAt = null;
    while (Date.now() - tStart < 70000) { const s = await state(S.p); if (s.help && !s.helpHidden) { shownAt = Date.now() - tStart; break; } await sleep(250); }
    await S.p.screenshot({ path: `${OUT}/H-help-at-60s.png` });
    const order2 = []; for (let k = 0; k < 50; k++) { await S.p.keyboard.press('Tab'); order2.push(await S.p.evaluate(() => document.activeElement.className)); }
    ok('4e "Solve it for me" shows at 60 s (not before), and is then in the Tab cycle', shownAt !== null && shownAt >= 58500 && shownAt <= 62000 && order2.some(x => /jig-help/.test(x)), `shown ${shownAt} ms after the jigsaw opened (after spill ~${1400} ms); in Tab cycle ${order2.some(x => /jig-help/.test(x))}`);
    // activate by keyboard
    await S.p.evaluate(() => document.querySelector('.jig-help').focus()); await S.p.keyboard.press('Enter');
    let solvedK = false; for (let k = 0; k < 80; k++) { if ((await S.p.evaluate(() => document.querySelector('.jig .counter-text')?.textContent)) === 'Solved!') { solvedK = true; break; } await sleep(100); }
    const focusK = await S.p.evaluate(() => document.activeElement?.className);
    const upK = await revealUp(S.p);
    ok('4f "Solve it for me" by keyboard places every piece, focus on the counter, then the present opens', solvedK && /jig-counter/.test(focusK) && upK, `solved ${solvedK}; focus "${focusK}"; reveal ${upK}`);
    const stored = await S.p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cg-jigsaw:')).map(k => k + '=' + localStorage[k]));
    const tok = by('Eva').token;
    ok('5x Solved flag stored per device as cg-jigsaw:<8 hex of SHA-256(token)>, the token itself not stored', stored.length === 1 && /^cg-jigsaw:[0-9a-f]{8}=1$/.test(stored[0]) && !JSON.stringify(await S.p.evaluate(() => ({ ...localStorage }))).includes(tok), JSON.stringify(stored));
    // Play again: start card, fresh cut, help at once
    const cutA = (await S.p.evaluate(() => 0)) ; // cut of the first play recorded below via d attrs is gone after solve; compare against a stored copy
    await sleep(800); await S.tap('.reveal-card [data-act="again"]'); await sleep(900); await S.tap('.reveal-card [data-act="again"]'); await S.p.waitForSelector('text=Start tidying', { timeout: 6000 }).catch(() => {}); await sleep(600);
    const startCard = await S.p.evaluate(() => /Start tidying/.test(document.body.innerText));
    await S.p.screenshot({ path: `${OUT}/A-play-again-start-card.png` });
    await S.tidy(); await S.toJigsaw();
    const tA = Date.now(); let helpA = null; while (Date.now() - tA < 7000) { const s = await state(S.p); if (s.help && !s.helpHidden) { helpA = Date.now() - tA; break; } await sleep(150); }
    const cutB = (await state(S.p)).pieces.map(q => q.d).join('|');
    S._cutB = cutB;
    await S.p.screenshot({ path: `${OUT}/A-play-again-jigsaw-help.png` });
    ok('5c "Play again" goes back to the start card; the next win brings the jigsaw again with "Solve it for me" offered at once (after the 4 s hint)', startCard && helpA !== null, `start card ${startCard}; help shown ${helpA} ms after the spill`);
    fs.writeFileSync(OUT + '/cutB.txt', cutB);
    await S.p.close();
    // reload in the same context (local flag): help at once
    const S2 = await session('Eva', { ctxObj: ctx });
    await S2.tidy(); await S2.toJigsaw();
    const tR = Date.now(); let helpR = null; while (Date.now() - tR < 7000) { const s = await state(S2.p); if (s.help && !s.helpHidden) { helpR = Date.now() - tR; break; } await sleep(150); }
    const cutC = (await state(S2.p)).pieces.map(q => q.d).join('|');
    ok('4g Reopening the link on the same device after a solve: "Solve it for me" offered at once (after the hint)', helpR !== null && helpR < 5000, `help ${helpR} ms after the spill`);
    ok('5d Each play gets a fresh cut (Play again cut differs from the reload cut)', cutB !== cutC, `different ${cutB !== cutC}`);
    await ctx.close();
  }

  // ================= 5: gate skip, own timeout =================
  if (run('gate')) {
    { const S = await session('Anna', { jigsaw: rt => rt.abort('failed') }); await S.tidy(); const t = Date.now(); await S.tap('.bubble'); const up = await revealUp(S.p); const dt = Date.now() - t; const none = !(await S.p.$('.puzzle-layer')) && !(await S.p.$('.jig'));
      await S.p.screenshot({ path: `${OUT}/G-fetch-fails.png` });
      ok('5a Jigsaw photo failed: no puzzle card, the present opens as without a jigsaw', up && none, `reveal fully up ${dt} ms after the tap`); await S.ctx.close(); }
    { let release; const held = new Promise(r => (release = r));
      const S = await session('Anna', { jigsaw: async rt => { await held; return rt.continue().catch(() => {}); } });
      await S.tidy(); const sinceReq = Date.now() - S.jreq[0];
      const t = Date.now(); await S.tap('.bubble'); const up = await revealUp(S.p); const dt = Date.now() - t; const none = !(await S.p.$('.puzzle-layer')) && !(await S.p.$('.jig'));
      await S.p.screenshot({ path: `${OUT}/G-not-ready-skipped.png` });
      ok('5b Photo not ready at the gate: skipped silently, no note, no wait', up && none && dt < 3000, `tap ${sinceReq} ms after the jigsaw request started; reveal fully up ${dt} ms after the tap`);
      // keep holding until 25 s after the request (past the old 15 s), then deliver; Play again must then bring the jigsaw
      const wait = 25000 - (Date.now() - S.jreq[0]); if (wait > 0) await sleep(wait);
      release(); await sleep(1500);
      await sleep(800); await S.tap('.reveal-card [data-act="again"]'); await sleep(900); await S.tap('.reveal-card [data-act="again"]'); await S.p.waitForSelector('text=Start tidying', { timeout: 6000 }).catch(() => {}); await sleep(600);
      await S.tidy(); await S.toCard();
      const card = !!(await S.p.$('.puzzle-layer.is-on'));
      await S.p.screenshot({ path: `${OUT}/G-delivered-after-25s-then-card.png` });
      ok('5e The jigsaw fetch has its own timeout: delivered 25 s after the request (past the present\'s 15 s), it is used on the next win after Play again', card && S.jreq.length === 1, `puzzle card ${card}; requests ${S.jreq.length}`);
      await S.ctx.close(); }
  }

  // ================= 6: reduced motion =================
  if (run('reduced')) {
    const S = await session('Bert', { reduced: true });
    await S.tidy();
    const t = Date.now(); await S.tap('.bubble');
    await S.p.waitForSelector('.puzzle-layer.is-on', { timeout: 8000 });
    await S.p.waitForFunction(() => !document.querySelector('.puzzle-layer').inert, null, { timeout: 4000 }); const ti = Date.now() - t;
    const card = await S.p.evaluate(() => ({ noGift: document.querySelector('.puzzle-card').classList.contains('no-gift'), lock: !!document.querySelector('.stage-lock'), stage: !!document.querySelector('.stage-present, .stage') }));
    await S.p.screenshot({ path: `${OUT}/M-reduced-card.png` });
    await S.tap('.puzzle-layer .btn-primary'); await S.p.waitForSelector('.jig'); await sleep(250);
    const st = await state(S.p);
    const red = await S.p.evaluate(() => ({ reduced: document.querySelector('.jig').classList.contains('is-reduced'), flying: document.querySelectorAll('.jig .piece.is-flying').length, inTray: document.querySelectorAll('.jig .jig-cell .piece').length }));
    await S.p.screenshot({ path: `${OUT}/M-reduced-jigsaw.png` });
    for (let k = 0; k < 14; k++) { const has = await S.p.evaluate(() => { const e = document.querySelector('.jig .jig-cell .piece:not(.is-placed)'); if (!e) return false; e.focus(); return true; }); if (!has) break; await S.p.keyboard.press('Enter'); await sleep(200); }
    const Z = Date.now(); let solved = null, gone = null; while (Date.now() - Z < 5000) { const s = await S.p.evaluate(() => ({ c: document.querySelector('.jig .counter-text')?.textContent, g: !document.querySelector('.jig') })); if (!solved && s.c === 'Solved!') solved = Date.now() - Z; if (s.g) { gone = Date.now() - Z; break; } await sleep(30); }
    const up = await revealUp(S.p);
    await S.p.screenshot({ path: `${OUT}/M-reduced-reveal.png` });
    ok('6c Reduced motion: card without a present, interactive quickly; jigsaw with every piece already in the tray (no spill) and the hint at once; solved, then the reveal', card.noGift && !card.lock && ti < 1700 && red.reduced && red.flying === 0 && red.inTray === st.total && st.toast === 'Drag the pieces into the frame.' && solved !== null && gone !== null && up && S.errs.length === 0, `card interactive ${ti} ms after the tap (incl. F7 reduced gate); ${JSON.stringify(card)}; ${JSON.stringify(red)}; toast "${st.toast}"; "Solved!" at +${solved} ms, layer gone at +${gone} ms; reveal ${up}`);
    await S.ctx.close();
  }

  // ================= designer fixes (a4ac0a0): tray bottom padding + focus ring; lock card last line =================
  if (run('design')) for (const [w, h] of SIZES) {
    const S = await session('Eva', { w, h });
    await S.tidy(); await S.toCard();
    const lastLine = await S.p.evaluate(() => {
      const e = document.querySelector('.puzzle-card .card-body'); const r = document.createRange(); r.selectNodeContents(e);
      const words = []; const t = e.firstChild; const re = /\S+/g; let m;
      while ((m = re.exec(t.data))) { const rr = document.createRange(); rr.setStart(t, m.index); rr.setEnd(t, m.index + m[0].length); words.push({ w: m[0], top: Math.round(rr.getBoundingClientRect().top) }); }
      const lines = [...new Set(words.map(x => x.top))]; const last = words.filter(x => x.top === lines[lines.length - 1]).map(x => x.w);
      return { lines: lines.length, last: last.join(' '), wrap: getComputedStyle(e).textWrap || getComputedStyle(e).textWrapStyle };
    });
    await S.p.screenshot({ path: `${OUT}/D-${w}-lock-card.png` });
    await S.tap('.puzzle-layer .btn-primary'); await S.p.waitForSelector('.jig'); await sleep(1400);
    await S.p.evaluate(() => { document.querySelector('.jig-tray-scroll').scrollLeft = 0; });
    // focus a piece in the bottom tray row with the keyboard (focus-visible)
    await S.p.evaluate(() => { const ps = [...document.querySelectorAll('.jig .jig-cell .piece')]; ps[0].focus(); });
    await S.p.keyboard.press('Shift+Tab'); await S.p.keyboard.press('Tab');
    const rows = await S.p.evaluate(() => +getComputedStyle(document.querySelector('.jig')).getPropertyValue('--tray-rows'));
    for (let k = 0; k < rows - 1; k++) await S.p.keyboard.press('Tab');
    const ring = await S.p.evaluate(() => {
      const a = document.activeElement; const cell = a.closest('.jig-cell'); const sc = document.querySelector('.jig-tray-scroll'); const tray = document.querySelector('.jig-tray');
      const cs = getComputedStyle(a); const cr = cell.getBoundingClientRect(); const pr = a.getBoundingClientRect(); const sr = sc.getBoundingClientRect(); const tr = tray.getBoundingClientRect();
      const ts = parseFloat(getComputedStyle(document.querySelector('.jig')).getPropertyValue('--tray-scale')) || 1; const ringBottom = pr.bottom + (parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth)) * ts;
      return { trayScale: ts, outline: cs.outlineStyle + ' ' + cs.outlineWidth, cellBottom: Math.round(cr.bottom), ringBottom: +ringBottom.toFixed(1), clipBottom: +sr.bottom.toFixed(1), trayBottom: +tr.bottom.toFixed(1), padBelowCells: +(tr.bottom - cr.bottom).toFixed(1), padStyle: getComputedStyle(tray).paddingBottom, vh: innerHeight };
    });
    const r = ring;
    await S.p.screenshot({ path: `${OUT}/D-${w}-bottom-row-focus.png`, clip: { x: 0, y: r.vh - 160, width: w, height: 160 } });
    const px = require('child_process').execFileSync('python3', ['-I', '-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); W, H = im.size
best = 0; lowest = -1
for y in range(H):
    run = cur = 0
    for x in range(W):
        r, g, b = im.getpixel((x, y))
        if r > 170 and 110 < g < 170 and b < 90: cur += 1; run = max(run, cur)
        else: cur = 0
    if run > 60: lowest = y; best = run
print(lowest, best, H)`, `${OUT}/D-${w}-bottom-row-focus.png`]).toString().trim().split(' ').map(Number);
    r.goldBottomRowPx = px[0]; r.goldRun = px[1]; r.shotH = px[2];
    ok(`D1 ${w}x${h}: lock card body does not end on a single word`, lastLine.last.split(' ').length >= 2, `${lastLine.lines} lines, last line "${lastLine.last}", text-wrap ${lastLine.wrap}`);
    ok(`D2 ${w}x${h}: bottom tray row: focus ring not clipped (ring inside the scroll box) and 12 px padding under the cells`, r.outline.startsWith('solid') && r.ringBottom <= r.clipBottom + 0.5 && r.padBelowCells >= 12 && r.goldRun > 60, JSON.stringify(r));
    await S.ctx.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(2); });
