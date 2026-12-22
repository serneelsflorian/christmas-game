// F14 photo jigsaw: reference implementation (docs/design/jigsaw.md).
// Plain browser JS, no dependencies. Inlined into design/jigsaw-preview.html by
// design/build-jigsaw-preview.mjs. The builder can port it to src/jigsaw.ts as is:
//   cutGrid()      piece grid (cols x rows) from photo ratio, difficulty and the board size on this phone
//   makeCut()      random tab/blank per inner edge, seedable (mulberry32)
//   piecePath()    one piece outline as an SVG path, in board units
//   jigsawLayout() board and tray rects in CSS px for a viewport
//   createJigsaw() the playable screen: tray, drag and snap, peek, counter, solve, "Solve it for me"
(function () {
  'use strict';

  // ---------- constants (mirrored as tokens in design/tokens.css, F14 block) ----------
  const C = {
    target: { normal: 35, easy: 12 },
    minBody: 44, // smallest piece body on the board, CSS px (touch target)
    ratioMin: 9 / 16, // photos taller than 9:16 are centre-cropped (focus 40 % from the top)
    ratioMax: 3 / 2, // photos wider than 3:2 are centre-cropped
    cropFocusY: 0.4,
    tinyPhoto: 480, // short side under this many px: always the easy grid
    BW: 1000, // board width in board units
    tab: 0.25, // tab height, fraction of S = min(cell w, cell h)
    pad: 0.3, // piece box padding around the body, fraction of S (tab 0.25 x jitter 1.08 + outline)
    gap: 12, // board to tray, CSS px
    side: 16, // board side margin, CSS px
    mat: 6, // cream mat around the photo, CSS px (inside the 2 px ink border)
    trayCell: 88, // tray cell, CSS px
    trayGap: 4,
    trayPad: 8,
    trayTwoRowsMinH: 640, // visible height (minus safe areas) needed for 2 tray rows
    lift: 1.06,
    fingerGap: 10, // lifted piece's bottom edge sits this far above the fingertip
    snapMin: 24, // snap radius floor, CSS px
    helpAfter: 120000, // "Solve it for me" shows after 2 min (at once if solved before on this device)
  };

  // ---------- seedable PRNG ----------
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // ---------- photo crop ----------
  const clampRatio = (w, h) => Math.min(C.ratioMax, Math.max(C.ratioMin, w / h));

  // ---------- grid ----------
  // Every (cols, rows) with cols, rows >= 2 whose cell is >= minBody CSS px on this board and whose cell ratio
  // (w / h) is within 0.75 .. 1.33 is a candidate. Pick the lowest
  //   score = |cols * rows - N| / N + 0.5 * |ln(cellW / cellH)|
  // (closest to N pieces, then the most square cells). N = 35 (normal) or 12 (easy, and any photo whose
  // short side is under 480 px). If nothing qualifies (a board under 2 x 44 px, never on a phone), use 2 x 2.
  function cutGrid(ratio, mode, boardW, boardH, photoShortSide) {
    const N = photoShortSide && photoShortSide < C.tinyPhoto ? C.target.easy : C.target[mode] || C.target.normal;
    let best = { cols: 2, rows: 2, score: Infinity };
    for (let cols = 2; cols <= 12; cols++) for (let rows = 2; rows <= 16; rows++) {
      const cw = boardW / cols, ch = boardH / rows, cr = cw / ch;
      if (cw < C.minBody || ch < C.minBody || cr < 0.75 || cr > 1.33) continue;
      const score = Math.abs(cols * rows - N) / N + 0.5 * Math.abs(Math.log(cr));
      if (score < best.score) best = { cols, rows, score };
    }
    const { cols, rows } = best;
    return { cols, rows, count: cols * rows, bodyW: boardW / cols, bodyH: boardH / rows };
  }

  // ---------- cut: one random tab per inner edge ----------
  // h[r][c]: horizontal edge on top of row r (r = 1..rows-1), v[r][c]: vertical edge left of col c (c = 1..cols-1).
  // dir +1 bulges down / right, -1 up / left. pos: tab centre along the edge (0.5 +- 0.07). size: 0.92 .. 1.08.
  function makeCut(cols, rows, seed) {
    const rnd = mulberry32(seed >>> 0);
    const edge = () => ({ dir: rnd() < 0.5 ? -1 : 1, pos: 0.5 + (rnd() - 0.5) * 0.14, size: 0.92 + rnd() * 0.16, neck: (rnd() - 0.5) * 0.03 });
    const h = [], v = [];
    for (let r = 0; r < rows; r++) {
      h.push([]); v.push([]);
      for (let c = 0; c < cols; c++) {
        h[r].push(r > 0 ? edge() : null);
        v[r].push(c > 0 ? edge() : null);
      }
    }
    return { cols, rows, seed: seed >>> 0, h, v, rnd };
  }

  // Tab template in S units: [along, out] points of 4 cubic segments, from the tab's left base to its right base.
  // Proportions: base width 0.20 S, neck 0.14 S, head 0.30 S wide, height 0.25 S (C.tab).
  const TAB = [
    [-0.10, 0],
    [[-0.05, 0], [-0.04, 0.05], [-0.07, 0.09]],
    [[-0.11, 0.15], [-0.15, 0.25], [0, 0.25]],
    [[0.15, 0.25], [0.11, 0.15], [0.07, 0.09]],
    [[0.04, 0.05], [0.05, 0], [0.10, 0]],
  ];

  // Global edge from A to B (axis aligned) as cubic segments [[p1,p2,p3],...] starting at A.
  function edgeSegs(A, B, e, S) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
    const n = [-u[1], u[0]]; // for a left->right edge n = (0, 1): +dir bulges down; top->bottom: n = (-1, 0)... see below
    if (!e) return [[A, B, B]];
    // make +dir bulge down for horizontal edges and right for vertical edges
    const nn = Math.abs(u[0]) > 0.5 ? [0, 1] : [1, 0];
    const k = S * e.size;
    const at = (a, o) => {
      const along = e.pos * L + a * k + (o > 0 ? e.neck * k * Math.sign(a) : 0);
      const out = o * k * e.dir;
      return [A[0] + u[0] * along + nn[0] * out, A[1] + u[1] * along + nn[1] * out];
    };
    void n;
    const p0 = at(TAB[0][0], TAB[0][1]);
    const segs = [[A, p0, p0]];
    for (let i = 1; i < TAB.length; i++) segs.push(TAB[i].map(([a, o]) => at(a, o)));
    segs.push([segs[segs.length - 1][2], B, B]);
    return segs;
  }
  function reverseSegs(start, segs) {
    // segs start at `start`; returns the same curve walked backwards
    const pts = [start];
    for (const s of segs) pts.push(s[2]);
    const out = [];
    for (let i = segs.length - 1; i >= 0; i--) out.push([segs[i][1], segs[i][0], pts[i]]);
    return out;
  }
  const f = (n) => Math.round(n * 100) / 100;
  // Piece outline in board units, clockwise: top (L->R), right (T->B), bottom (R->L), left (B->T).
  function piecePath(cut, geo, c, r) {
    const { cw, ch, S } = geo;
    const x0 = c * cw, y0 = r * ch, x1 = x0 + cw, y1 = y0 + ch;
    const top = edgeSegs([x0, y0], [x1, y0], cut.h[r][c], S);
    const right = edgeSegs([x1, y0], [x1, y1], c + 1 < cut.cols ? cut.v[r][c + 1] : null, S);
    const bottom = reverseSegs([x0, y1], edgeSegs([x0, y1], [x1, y1], r + 1 < cut.rows ? cut.h[r + 1][c] : null, S));
    const left = reverseSegs([x0, y0], edgeSegs([x0, y0], [x0, y1], cut.v[r][c], S));
    let d = `M${f(x0)} ${f(y0)}`;
    for (const s of [...top, ...right, ...bottom, ...left]) d += `C${f(s[0][0])} ${f(s[0][1])} ${f(s[1][0])} ${f(s[1][1])} ${f(s[2][0])} ${f(s[2][1])}`;
    return d + 'Z';
  }

  // ---------- layout (CSS px) ----------
  // HUD: safe-top + 12 + 48. Board area: from safe-top + 72 to the tray top - 12, 16 px sides.
  // Tray: bottom sheet, 2 rows of 88 px when (height - safe areas) >= 640, else 1 row.
  function jigsawLayout(vw, vh, safe, ratio) {
    const st = safe.top || 0, sb = safe.bottom || 0, sl = safe.left || 0, sr = safe.right || 0;
    const rows = vh - st - sb >= C.trayTwoRowsMinH ? 2 : 1;
    const trayH = 2 + C.trayPad * 2 + rows * C.trayCell + (rows - 1) * C.trayGap + sb;
    const area = { x: sl + C.side, y: st + 72, w: vw - sl - sr - 2 * C.side, h: vh - st - 72 - trayH - C.gap };
    const inner = { w: area.w - 2 * (C.mat + 2), h: area.h - 2 * (C.mat + 2) };
    let bw = inner.w, bh = bw / ratio;
    if (bh > inner.h) { bh = inner.h; bw = bh * ratio; }
    bw = Math.floor(bw); bh = Math.floor(bh);
    const board = { x: Math.round(area.x + (area.w - bw) / 2), y: Math.round(area.y + (area.h - bh) / 2), w: bw, h: bh };
    return { board, area, tray: { y: vh - trayH, h: trayH, rows }, trayRows: rows };
  }

  // ---------- the playable screen ----------
  const NS = 'http://www.w3.org/2000/svg';
  let uid = 0;

  function createJigsaw(host, opts) {
    const o = Object.assign({ mode: 'normal', seed: (Math.random() * 2 ** 32) >>> 0, safe: { top: 0, bottom: 0 }, icons: {}, copy: {}, solvedBefore: false, onSolved: () => {}, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, helpAfter: C.helpAfter }, opts);
    const T = Object.assign({
      counterLabel: (n, t) => `${n} of ${t} pieces placed`,
      solved: 'Solved!', solvedLive: 'Puzzle solved! Your present is opening.',
      hint: 'Drag the pieces onto the photo. Edges first.',
      peek: 'Peek at the photo', help: 'Solve it for me',
      piece: (i, t, edge) => `Piece ${i} of ${t}${edge ? ', edge' : ''}. Press Enter to place it.`,
      board: 'Puzzle board', tray: 'Loose pieces',
    }, o.copy);
    const id = ++uid;
    const LIFT = o.reduced ? 1.02 : C.lift; // = --lift-scale-jig
    const photo = o.photo;
    const ratio = clampRatio(photo.width, photo.height);
    const BW = C.BW, BH = BW / ratio;
    // crop: cover the board, centred horizontally, 40 % from the top vertically
    const sc = Math.max(BW / photo.width, BH / photo.height);
    const img = { w: photo.width * sc, h: photo.height * sc };
    img.x = (BW - img.w) / 2; img.y = (BH - img.h) * C.cropFocusY;

    const root = document.createElement('div');
    root.className = 'jig';
    root.innerHTML = `
      <header class="hud jig-hud">
        <button class="icon-btn jig-peek" type="button" aria-pressed="false" aria-label="${T.peek}">${o.icons.peek || ''}</button>
        <div class="counter" role="status"><span class="counter-row" aria-hidden="true"><span class="counter-icon">${o.icons.piece || ''}</span><span class="counter-text"></span></span><span class="counter-bar" aria-hidden="true"><i></i></span><span class="sr-only"></span></div>
        ${o.musicButton || '<span class="hud-spacer"></span>'}
      </header>
      <div class="jig-frame"><div class="jig-board" role="img" aria-label="${T.board}">
        <svg class="jig-slots" aria-hidden="true"></svg>
        <div class="jig-placed"></div>
        <img class="jig-full" alt="" aria-hidden="true">
        <div class="jig-glint" aria-hidden="true"></div>
      </div></div>
      <section class="jig-tray" aria-label="${T.tray}"><div class="jig-tray-scroll"></div></section>
      <button class="jig-help" type="button" hidden>${T.help}</button>
      <div class="jig-drag" aria-hidden="true"></div>
      <div class="jig-fx" aria-hidden="true"></div>
      <p class="toast jig-toast" role="status" aria-live="polite"></p>`;
    host.append(root);
    const $ = (s) => root.querySelector(s);
    const frame = $('.jig-frame'), board = $('.jig-board'), slotsSvg = $('.jig-slots'), placedLayer = $('.jig-placed');
    const full = $('.jig-full'), tray = $('.jig-tray'), scroller = $('.jig-tray-scroll'), drag = $('.jig-drag');
    const peekBtn = $('.jig-peek'), counter = $('.counter'), counterText = $('.counter-text'), counterBar = $('.counter-bar i'), counterSr = $('.counter .sr-only');
    const toast = $('.jig-toast'), helpBtn = $('.jig-help'), fx = $('.jig-fx');
    full.src = photo.src;
    if (o.mode === 'easy') root.classList.add('is-easy');

    // layout + grid (grid is fixed for the whole play; resize only rescales)
    let L = jigsawLayout(innerWidth, innerHeight, o.safe, ratio);
    const grid = cutGrid(ratio, o.mode, L.board.w, L.board.h, Math.min(photo.width, photo.height));
    const cut = makeCut(grid.cols, grid.rows, o.seed);
    const geo = { cw: BW / grid.cols, ch: BH / grid.rows };
    geo.S = Math.min(geo.cw, geo.ch);
    const pad = C.pad * geo.S;
    const total = grid.count;

    // board slots (dashed outlines) + easy ghost, in board units
    slotsSvg.setAttribute('viewBox', `0 0 ${BW} ${f(BH)}`);
    slotsSvg.setAttribute('preserveAspectRatio', 'none');
    let slotPaths = '';
    const pieces = [];
    for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) {
      const d = piecePath(cut, geo, c, r);
      const edge = r === 0 || c === 0 || r === grid.rows - 1 || c === grid.cols - 1;
      pieces.push({ i: pieces.length, c, r, d, edge, placed: false });
      slotPaths += `<path d="${d}"/>`;
    }
    slotsSvg.innerHTML = `<image class="jig-ghost" href="${photo.src}" x="${f(img.x)}" y="${f(img.y)}" width="${f(img.w)}" height="${f(img.h)}" preserveAspectRatio="none"/><g class="jig-slot-lines">${slotPaths}</g>`;

    // piece elements
    for (const p of pieces) {
      const x0 = p.c * geo.cw - pad, y0 = p.r * geo.ch - pad, w = geo.cw + 2 * pad, h = geo.ch + 2 * pad;
      p.box = { x0, y0, w, h };
      const el = document.createElement('div');
      el.className = 'piece' + (p.edge ? ' is-edge' : '');
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
      el.dataset.i = p.i;
      const cid = `jc${id}-${p.i}`;
      el.innerHTML = `<svg viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}" aria-hidden="true"><clipPath id="${cid}"><path d="${p.d}"/></clipPath>` +
        `<image href="${photo.src}" x="${f(img.x)}" y="${f(img.y)}" width="${f(img.w)}" height="${f(img.h)}" preserveAspectRatio="none" clip-path="url(#${cid})"/>` +
        `<path class="piece-line" d="${p.d}"/></svg>`;
      p.el = el;
    }
    // tray order: edge pieces first, each group shuffled (seeded)
    const rnd = mulberry32((o.seed ^ 0x9e3779b9) >>> 0);
    const order = [...shuffle(pieces.filter((p) => p.edge), rnd), ...shuffle(pieces.filter((p) => !p.edge), rnd)];
    order.forEach((p, n) => {
      p.el.setAttribute('aria-label', T.piece(n + 1, total, p.edge));
      const cell = document.createElement('div');
      cell.className = 'jig-cell';
      cell.append(p.el);
      p.cell = cell;
      scroller.append(cell);
    });

    let k = 1, trayScale = 1, placedCount = 0, solved = false, held = null;
    function applyLayout() {
      L = jigsawLayout(innerWidth, innerHeight, o.safe, ratio);
      const b = L.board, m = C.mat + 2;
      Object.assign(frame.style, { left: b.x - m + 'px', top: b.y - m + 'px', width: b.w + 2 * m + 'px', height: b.h + 2 * m + 'px' });
      root.style.setProperty('--tray-h', L.tray.h + 'px');
      root.style.setProperty('--tray-rows', L.tray.rows);
      k = b.w / BW;
      const boxW = (geo.cw + 2 * pad) * k, boxH = (geo.ch + 2 * pad) * k;
      trayScale = Math.min(1, (C.trayCell - 6) / Math.max(boxW, boxH));
      root.style.setProperty('--box-w', boxW + 'px');
      root.style.setProperty('--box-h', boxH + 'px');
      root.style.setProperty('--tray-scale', trayScale);
      for (const p of pieces) if (p.placed) placeOnBoard(p);
      updateFade();
    }
    function placeOnBoard(p) {
      Object.assign(p.el.style, { left: p.box.x0 * k + 'px', top: p.box.y0 * k + 'px' });
    }
    function slotCentre(p) {
      const r = board.getBoundingClientRect();
      return { x: r.left + (p.c + 0.5) * geo.cw * k, y: r.top + (p.r + 0.5) * geo.ch * k };
    }
    function snapR() { return Math.max(C.snapMin, 0.5 * Math.min(geo.cw, geo.ch) * k); }
    function updateCounter(bump) {
      counterText.innerHTML = solved ? T.solved : `<b>${placedCount}</b> / ${total}`;
      counterBar.style.width = (placedCount / total) * 100 + '%';
      counterSr.textContent = solved ? T.solvedLive : T.counterLabel(placedCount, total);
      if (bump && !o.reduced) counter.animate([{ scale: 1 }, { scale: 1.12, offset: 0.4 }, { scale: 1 }], { duration: 300, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
    }
    function updateFade() {
      const more = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2;
      tray.classList.toggle('has-more', more);
      tray.classList.toggle('has-less', scroller.scrollLeft > 2);
    }
    scroller.addEventListener('scroll', updateFade, { passive: true });

    // ---------- toast ----------
    let toastT = 0;
    function showToast(text, ms) {
      toast.textContent = text;
      toast.classList.add('is-shown');
      clearTimeout(toastT);
      toastT = setTimeout(() => toast.classList.remove('is-shown'), ms || 3000);
    }
    const hideToast = () => { clearTimeout(toastT); toast.classList.remove('is-shown'); };

    // ---------- peek ----------
    function setPeek(on) {
      peekBtn.setAttribute('aria-pressed', String(on));
      root.classList.toggle('is-peek', on);
    }
    peekBtn.addEventListener('click', () => setPeek(peekBtn.getAttribute('aria-pressed') !== 'true'));

    // ---------- FLIP for the tray when a cell leaves ----------
    function removeCell(p) {
      const cells = [...scroller.children].filter((c) => c !== p.cell);
      const before = new Map(cells.map((c) => [c, c.getBoundingClientRect()]));
      p.cell.remove();
      if (o.reduced) return updateFade();
      for (const c of cells) {
        const a = before.get(c), b = c.getBoundingClientRect();
        const dx = a.left - b.left, dy = a.top - b.top;
        if (dx || dy) c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      }
      updateFade();
    }

    // ---------- drag and snap ----------
    // A piece in the tray: horizontal swipes scroll the tray (touch-action: pan-x), a vertical-ish move
    // (|dy| >= 0.8 |dx| after 6 px) or a 350 ms hold lifts it. Mouse: horizontal drags scroll the tray by script.
    function centreOf(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    function liftTarget(fx_, fy) {
      const bodyH = geo.ch * k * LIFT;
      return { x: fx_, y: fy - bodyH / 2 - C.fingerGap };
    }
    function setDragPos(p, x, y) {
      p.el.style.left = x + 'px';
      p.el.style.top = y + 'px';
    }
    function lift(p, ev) {
      if (held || solved) return;
      held = p;
      hideToast();
      helpBtn.classList.add('is-hidden');
      setPeek(false);
      const from = centreOf(p.el);
      p.cell.classList.add('is-empty');
      drag.append(p.el);
      p.el.classList.add('is-lifted');
      p.el.getAnimations().forEach((a) => a.cancel());
      const t = liftTarget(ev.clientX, ev.clientY);
      p.pos = t;
      setDragPos(p, t.x, t.y);
      const dur = o.reduced ? 0 : 140;
      p.el.animate([{ translate: `${from.x - t.x}px ${from.y - t.y}px`, scale: trayScale }, { translate: '0px 0px', scale: LIFT }], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    function move(p, ev) {
      const t = liftTarget(ev.clientX, ev.clientY);
      p.pos = t;
      setDragPos(p, t.x, t.y);
      const s = slotCentre(p);
      board.classList.toggle('is-near', Math.hypot(t.x - s.x, t.y - s.y) <= snapR() * 1.6);
    }
    function drop(p) {
      held = null;
      board.classList.remove('is-near');
      helpBtn.classList.remove('is-hidden');
      const s = slotCentre(p);
      if (Math.hypot(p.pos.x - s.x, p.pos.y - s.y) <= snapR()) commit(p, p.pos, LIFT);
      else returnToTray(p);
    }
    function commit(p, from, fromScale) {
      p.placed = true;
      placedCount++;
      p.el.classList.remove('is-lifted');
      p.el.classList.add('is-placed');
      p.el.tabIndex = -1;
      p.el.removeAttribute('role');
      p.el.removeAttribute('aria-label');
      if (p.cell.isConnected) removeCell(p);
      placedLayer.append(p.el);
      placeOnBoard(p);
      const s = slotCentre(p);
      const dur = o.reduced ? 120 : 200;
      p.el.animate([
        { translate: `${from.x - s.x}px ${from.y - s.y}px`, scale: fromScale, offset: 0 },
        { translate: '0px 0px', scale: fromScale, offset: 0.5, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        { translate: '0px 0px', scale: o.reduced ? 1 : 0.98, offset: 0.75 },
        { translate: '0px 0px', scale: 1, offset: 1 },
      ], { duration: dur * 2, easing: 'linear' });
      if (!o.reduced) p.el.animate([{ filter: 'brightness(1.25)' }, { filter: 'brightness(1)' }], { duration: 280, delay: dur });
      setTimeout(() => updateCounter(true), dur);
      if (placedCount === total) setTimeout(celebrate, dur);
    }
    function returnToTray(p) {
      const from = centreOf(p.el);
      p.cell.classList.remove('is-empty');
      p.el.classList.remove('is-lifted');
      p.cell.append(p.el);
      p.el.style.left = p.el.style.top = '';
      const to = centreOf(p.el);
      const dur = o.reduced ? 160 : 360;
      p.el.animate([
        { translate: `${from.x - to.x}px ${from.y - to.y}px`, scale: LIFT, rotate: '0deg' },
        { translate: '0px 0px', scale: trayScale, rotate: o.reduced ? '0deg' : '3deg', offset: 0.8 },
        { translate: '0px 0px', scale: trayScale, rotate: '0deg' },
      ], { duration: dur, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', composite: 'replace' });
    }

    let gesture = null;
    function onDown(ev) {
      const el = ev.target.closest('.piece');
      if (!el || solved || held || gesture || ev.button > 0) return; // one pointer at a time
      const p = pieces[+el.dataset.i];
      if (p.placed) return;
      gesture = { p, id: ev.pointerId, x: ev.clientX, y: ev.clientY, sl: scroller.scrollLeft, mode: 'pending', type: ev.pointerType };
      gesture.hold = setTimeout(() => { if (gesture && gesture.mode === 'pending') { gesture.mode = 'drag'; lift(p, { clientX: gesture.lx ?? gesture.x, clientY: gesture.ly ?? gesture.y }); } }, 350);
      addEventListener('pointermove', onMove, { passive: false });
      addEventListener('pointerup', onUp);
      addEventListener('pointercancel', onCancel);
    }
    function onMove(ev) {
      if (!gesture || ev.pointerId !== gesture.id) return;
      gesture.lx = ev.clientX; gesture.ly = ev.clientY;
      const dx = ev.clientX - gesture.x, dy = ev.clientY - gesture.y;
      if (gesture.mode === 'pending' && Math.hypot(dx, dy) > 6) {
        clearTimeout(gesture.hold);
        if (Math.abs(dy) >= 0.8 * Math.abs(dx)) { gesture.mode = 'drag'; lift(gesture.p, ev); }
        else gesture.mode = gesture.type === 'mouse' ? 'scroll' : 'native';
      }
      if (gesture.mode === 'drag') { ev.preventDefault(); move(gesture.p, ev); }
      else if (gesture.mode === 'scroll') scroller.scrollLeft = gesture.sl - dx;
    }
    function end() {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onCancel);
      if (gesture) clearTimeout(gesture.hold);
      gesture = null;
    }
    function onUp(ev) {
      if (!gesture || ev.pointerId !== gesture.id) return;
      const g = gesture;
      end();
      if (g.mode === 'drag') drop(g.p);
    }
    function onCancel(ev) {
      if (!gesture || ev.pointerId !== gesture.id) return;
      const g = gesture;
      end();
      if (g.mode === 'drag') { board.classList.remove('is-near'); held = null; returnToTray(g.p); }
    }
    scroller.addEventListener('pointerdown', onDown);
    scroller.addEventListener('dragstart', (e) => e.preventDefault());

    // keyboard / screen reader: Enter or Space places the focused piece
    scroller.addEventListener('keydown', (ev) => {
      const el = ev.target.closest('.piece');
      if (!el || (ev.key !== 'Enter' && ev.key !== ' ')) return;
      ev.preventDefault();
      const p = pieces[+el.dataset.i];
      const next = p.cell.nextElementSibling || p.cell.previousElementSibling;
      placeFromTray(p);
      next?.querySelector('.piece')?.focus({ preventScroll: false });
    });
    function placeFromTray(p) {
      if (p.placed || solved) return;
      const from = centreOf(p.el);
      commit(p, from, trayScale);
    }

    // ---------- "Solve it for me" ----------
    let helpT = setTimeout(showHelp, o.solvedBefore ? 0 : o.helpAfter);
    function showHelp() {
      if (solved) return;
      helpBtn.hidden = false;
    }
    helpBtn.addEventListener('click', solveForMe);
    function solveForMe() {
      helpBtn.hidden = true;
      const rest = [...scroller.children].map((c) => pieces[+c.querySelector('.piece').dataset.i]).filter((p) => !p.placed);
      rest.forEach((p, n) => setTimeout(() => placeFromTray(p), o.reduced ? 0 : n * 60));
    }

    // ---------- solved ----------
    function celebrate() {
      if (solved) return;
      solved = true;
      clearTimeout(helpT);
      helpBtn.hidden = true;
      setPeek(false);
      root.classList.add('is-solved');
      updateCounter(true);
      counter.classList.add('is-done');
      if (o.icons.check) counter.querySelector('.counter-icon').innerHTML = o.icons.check;
      if (!o.reduced) sparkles();
      setTimeout(() => o.onSolved(api), o.reduced ? 1300 : 1400);
    }
    function sparkles() {
      const r = board.getBoundingClientRect(), hr = root.getBoundingClientRect();
      const spots = [[r.left - 2, r.top + 0.18 * r.height, 22, 300], [r.right + 2, r.top + 0.5 * r.height, 18, 420], [r.left + 0.62 * r.width, r.bottom + 4, 16, 540], [r.left + 0.3 * r.width, r.top - 4, 14, 660]];
      for (const [x, y, s, delay] of spots) {
        const sp = document.createElement('span');
        sp.className = 'jig-sparkle';
        sp.innerHTML = o.icons.sparkle || '';
        Object.assign(sp.style, { left: x - hr.left - s / 2 + 'px', top: y - hr.top - s / 2 + 'px', width: s + 'px', height: s + 'px' });
        fx.append(sp);
        sp.animate([{ scale: 0.2, rotate: '-30deg', opacity: 0 }, { scale: 1, rotate: '0deg', opacity: 1, offset: 0.4 }, { scale: 0.9, opacity: 0 }], { duration: 520, delay, fill: 'both', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      }
    }

    // ---------- init ----------
    applyLayout();
    updateCounter(false);
    const onResize = () => {
      if (gesture && gesture.mode === 'drag') { const g = gesture; end(); board.classList.remove('is-near'); held = null; returnToTray(g.p); }
      applyLayout();
    };
    addEventListener('resize', onResize);
    const onHidden = () => { if (document.hidden && gesture && gesture.mode === 'drag') onResize(); };
    document.addEventListener('visibilitychange', onHidden);

    const api = {
      root, pieces, grid, cut, total, geo,
      get k() { return k; }, get trayScale() { return trayScale; }, get solved() { return solved; }, get placed() { return placedCount; },
      layout: () => L,
      slotCentre, snapR, placeFromTray, solveForMe, setPeek, showToast, showHelp,
      liftOffset: () => geo.ch * k * LIFT / 2 + C.fingerGap,
      /** state helpers for the preview frames */
      placeInstant(p) { const a = o.reduced; o.reduced = true; placeFromTray(p); o.reduced = a; p.el.getAnimations().forEach((x) => x.finish()); },
      liftAt(p, x, y) { lift(p, { clientX: x, clientY: y }); move(p, { clientX: x, clientY: y }); p.el.getAnimations().forEach((x2) => x2.finish()); },
      destroy() { clearTimeout(helpT); clearTimeout(toastT); removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onHidden); end(); root.remove(); },
    };
    return api;
  }

  window.Jigsaw = { C, mulberry32, clampRatio, cutGrid, makeCut, piecePath, jigsawLayout, createJigsaw };
})();
