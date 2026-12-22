// Page script of design/guide-preview.html (built by design/build-guide-preview.mjs). Spec: docs/design/guide.md.
// Views (hash): default = gallery. One state at the device's real size:
//   room:   #coach #start #rings #bubble2 #tip1 #tip2 #tip-decoy #tip2-decoy #nudge #lock #hud
//   jigsaw: #jig-coach #jig-bubble #jig-tip1 #jig-tip2
// Params after "?": scene=living-room|attic|porch|kitchen|bedroom, mode=normal|easy, safe=<top>,<bottom>, tip=<item id>.
// Frozen frames: every animation is shown at a representative moment (no timers), so screenshots are stable.
/* global GUIDE_DATA, Jigsaw, makePhoto */
(function () {
  'use strict';
  const D = GUIDE_DATA;
  const I = D.icons;
  const hash = location.hash.slice(1);
  const [view, hq = ''] = hash.split('?');
  const P = Object.fromEntries(new URLSearchParams(hq));
  const [safeTop, safeBottom] = (P.safe || '0,0').split(',').map(Number);
  const safe = { top: safeTop || 0, bottom: safeBottom || 0 };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const W = 390, H = 844;

  // ---------- copy (docs/design/guide.md section 8; EN only, the game copy is English) ----------
  const T = {
    coach: {
      glow: 'Put each glowing thing in its spot.',
      glowEasy: 'Put each glowing thing on its outline.',
      basket: 'Things with no spot go here',
      help: 'Stuck? Tap the bulb for help.',
      jigDrag: 'Drag each piece up into the frame.',
      jigEdge: 'Start with the flat-edged pieces.',
      jigEdgeEasy: 'Match each piece to the faint photo.',
      jigPeek: 'Tap the photo button to peek.',
    },
    left: (n) => (n === 1 ? '1 thing left to tidy' : `${n} things left to tidy`),
    leftSub: 'They are glowing now.',
    piecesLeft: (n) => (n === 1 ? '1 piece left' : `${n} pieces left`),
    piecesSub: 'Need a hand?',
    tip: 'Give me a tip',
    spot: 'Show me the spot',
    how: 'How to play',
    tip1: (l) => `Try the ${l}.`,
    tip2: 'Here is the spot.',
    tip2Decoy: 'This one has no spot. It goes here.',
    stuck: 'Stuck? Tap the bulb for a tip.',
    lock: 'Opens when the rest is tidy',
    jig1: 'This piece goes in the light.',
    jig2: 'Here is its spot.',
  };
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  if (!view) return gallery();
  if (view.startsWith('jig-')) return jigsawView();
  return roomView();

  // ======================= room =======================
  function roomView() {
    const S = D.scenes[P.scene || 'living-room'];
    const mode = P.mode === 'easy' ? 'easy' : 'normal';
    const items = S.items.filter((i) => i.modes.includes(mode));
    const byId = Object.fromEntries(S.items.map((i) => [i.id, i]));
    const order = S.order.filter((id) => items.some((i) => i.id === id));
    const present = items.find((i) => i.locked);
    const label = (id) => lower(S.labels[id] || id);

    // which things are placed in each frame
    const defaults = {
      'living-room': { tip: 'stocking-frost', decoy: 'yarn-ball' },
      attic: { tip: 'lantern-moon', decoy: 'twine' },
      porch: { tip: 'mitten-star', decoy: 'pinecone' },
      kitchen: { tip: S.order[10], decoy: S.order[S.order.length - 1] },
      bedroom: { tip: S.order[10], decoy: S.order[S.order.length - 1] },
    }[S.id];
    let placed = [];
    let tip = null;
    const st = { rings: false, coach: false, bubble: null, toast: null, nudge: false, open: false, lock: false, tipLevel: 0 };
    switch (view) {
      case 'coach': st.rings = true; st.coach = true; break;
      case 'start': st.rings = true; break;
      case 'rings': placed = order.slice(0, Math.max(0, order.length - 8)); st.rings = true; st.bubble = 'left'; st.open = true; break;
      case 'bubble2': tip = P.tip || defaults.tip; placed = order.slice(0, order.indexOf(tip)); st.rings = true; st.bubble = 'spot'; st.open = true; break;
      case 'tip1': tip = P.tip || defaults.tip; placed = order.slice(0, order.indexOf(tip)); st.tipLevel = mode === 'easy' ? 2 : 1; break;
      case 'tip2': tip = P.tip || defaults.tip; placed = order.slice(0, order.indexOf(tip)); st.tipLevel = 2; break;
      case 'tip-decoy': tip = P.tip || defaults.decoy; placed = order.filter((id) => !byId[id].decoy); st.tipLevel = 1; break;
      case 'tip2-decoy': tip = P.tip || defaults.decoy; placed = order.filter((id) => !byId[id].decoy); st.tipLevel = 2; break;
      case 'nudge': placed = order.slice(0, 9); st.nudge = true; st.toast = T.stuck; break;
      case 'lock': placed = order.slice(0, 6); st.lock = true; break;
      case 'hud': placed = order.slice(0, 5); break;
    }
    if (mode === 'easy' && tip && !order.includes(tip)) { tip = order[3]; placed = order.slice(0, 3); }
    const placedSet = new Set(placed);
    const tipItem = tip ? byId[tip] : null;
    if (tipItem && st.tipLevel) st.toast = st.tipLevel === 1 || mode === 'easy' ? T.tip1(label(tip)) : tipItem.decoy ? T.tip2Decoy : T.tip2;

    const scr = el('div', 'screen');
    scr.style.setProperty('--safe-top', safe.top + 'px');
    scr.style.setProperty('--safe-bottom', safe.bottom + 'px');
    document.body.append(scr);
    scr.insertAdjacentHTML('beforeend', roomSvg(S, mode, items, placedSet, { rings: st.rings, tip: tipItem, tipLevel: st.tipLevel, lock: st.lock }));

    const n = placedSet.size, total = items.length;
    if (view === 'hud') return hudSheet(scr, n, total);
    const hud = el('div', '', hudHtml(n, total, { nudge: st.nudge, open: st.open }));
    scr.append(hud.firstElementChild);
    const chip = scr.querySelector('.help-chip');

    if (st.toast) scr.append(el('p', 'toast toast--top is-shown', esc(st.toast)));
    if (st.coach) {
      const rows = [[I.glow, mode === 'easy' ? T.coach.glowEasy : T.coach.glow]];
      rows.push([I.hint, T.coach.help, 'is-help']);
      panel(scr, chip, 'coach', coachList(rows));
      // in-room notes: the basket rule on the basket (normal), the lock on the present
      if (mode === 'normal') roomNote(scr, S.basket.x + S.basket.width / 2, S.basket.y - 2, I.basket, T.coach.basket);
      if (present) roomNote(scr, present.start.x + present.w / 2, present.start.y - 2, I.lock, T.lock);
    }
    if (st.bubble) {
      const left = items.filter((i) => !placedSet.has(i.id)).length;
      const main = st.bubble === 'spot' ? [I.spot, T.spot] : [I.hintLit, T.tip];
      panel(scr, chip, 'help-bubble', `<p class="help-title">${T.left(left)}<small>${T.leftSub}</small></p>
        <div class="help-actions"><button class="guide-btn is-main" type="button">${main[0]}${main[1]}</button>
        <button class="guide-btn" type="button">${I.how}${T.how}</button></div>`);
    }
    if (st.lock && present) roomNote(scr, present.start.x + present.w / 2, present.start.y - 2, I.lock, T.lock);
  }

  function esc(s) { return s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]); }

  function hudHtml(n, total, { nudge = false, open = false, done = false, icon = I.gift, restart = true, left = null } = {}) {
    const pct = Math.round((n / total) * 100);
    return `<header class="hud">
      ${left ?? `<button class="icon-btn" type="button" aria-label="Start over"${n === 0 || !restart ? ' disabled' : ''}>${I.restart}</button>`}
      <div class="counter-group${done ? ' is-done' : ''}">
        <div class="counter" role="status"><span class="counter-row" aria-hidden="true">${done ? I.check : icon}<span class="counter-text">${done ? 'All tidy!' : `<b>${n}</b>&thinsp;/&thinsp;${total}`}</span></span><span class="counter-bar" aria-hidden="true"><i style="width:${pct}%"></i></span></div>
        <button class="help-chip${nudge ? ' is-nudge' : ''}" type="button" aria-label="Help" aria-haspopup="dialog" aria-expanded="${open}"><span class="ic-off">${I.hint}</span><span class="ic-lit">${I.hintLit}</span></button>
      </div>
      <button class="icon-btn" type="button" aria-label="Music" aria-pressed="false">${I.musicOff}</button>
    </header>`;
  }

  function coachList(rows) {
    return `<ul class="coach-list">${rows.map(([ic, text, cls]) => `<li class="coach-row ${cls || ''}"><span class="coach-ic">${ic}</span><span>${esc(text)}</span></li>`).join('')}</ul>`;
  }

  // a top panel with its tail on the help chip
  function panel(host, chip, cls, inner) {
    const p = el('div', `guide-panel ${cls}`, inner);
    if (cls === 'coach') p.setAttribute('role', 'note');
    else { p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Help'); }
    host.append(p);
    const place = () => {
      const c = chip.getBoundingClientRect(), r = p.getBoundingClientRect();
      p.style.setProperty('--tail-x', `${Math.round(c.left + c.width / 2 - r.left)}px`);
    };
    place();
    document.fonts.ready.then(place);
    addEventListener('resize', place);
    return p;
  }

  // room transform: the scene SVG is contain-fitted (xMidYMid meet) to the screen
  function roomToScreen(x, y) {
    const s = Math.min(innerWidth / W, innerHeight / H);
    return { x: (innerWidth - W * s) / 2 + x * s, y: (innerHeight - H * s) / 2 + y * s, s };
  }

  // an in-room note (CSS px) whose tail tip is at room (x, y): the lock note, the basket note
  function roomNote(host, x, y, icon, text) {
    const a = roomToScreen(x, y);
    const note = el('div', 'lock-note', `${icon}<span>${esc(text)}</span>`);
    note.style.left = a.x + 'px';
    note.style.top = a.y + 'px';
    host.append(note);
    const fit = () => {
      const w = note.offsetWidth, left = Math.min(Math.max(a.x, w / 2 + 8), innerWidth - w / 2 - 8);
      note.style.left = left + 'px';
      note.style.setProperty('--tail-dx', `${a.x - left}px`);
    };
    fit();
    document.fonts.ready.then(fit);
  }

  // ---------- the room as SVG, in room units (same stack as the game, difficulty.md section 6) ----------
  function roomSvg(S, mode, items, placed, { rings = false, tip = null, tipLevel = 0, lock = false } = {}) {
    const p = placed.size / items.length;
    const nest = (a, x, y, w, h, cls = '') => `<svg class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${a.vb}" overflow="visible">${a.inner}</svg>`;
    const startOf = (it) => (mode === 'easy' && it.easy && it.easy.start ? it.easy.start : it.start);
    const allOthers = items.every((i) => i.locked || placed.has(i.id));
    const itemG = (it, box, rot, cls, badge) => {
      const cx = box.x + it.w / 2, cy = box.y + it.h / 2;
      const b = badge && it.lockBadge ? nest(I.badge, box.x + it.lockBadge.x, box.y + it.lockBadge.y, it.lockBadge.size, it.lockBadge.size, 'lock-badge' + (rings || lock ? ' is-hop' : '')) : '';
      return `<g class="item ${cls}" data-id="${it.id}" transform="rotate(${rot} ${cx} ${cy})"><g class="art">${nest(it.art, box.x, box.y, it.w, it.h)}</g>${b}</g>`;
    };
    const out = [`<svg class="scene" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${S.id}">`, S.room];
    out.push(`<rect x="-400" y="-400" width="1190" height="1644" fill="#5B4A6E" opacity="${(0.28 * (1 - p)).toFixed(3)}" style="mix-blend-mode:multiply"/>`);
    out.push(`<g opacity="${p.toFixed(3)}">${S.lit}</g>`);
    if (mode === 'easy') for (const it of items) if (it.ghost && !placed.has(it.id)) out.push(`<g class="ghost">${nest(it.ghost, it.target.x, it.target.y, it.target.width, it.target.height)}</g>`);
    const back = [], top = [];
    if (mode === 'easy') for (const it of S.items) if (it.easy && it.easy.decor) top.push(itemG(it, it.target, 0, 'is-placed'));
    let slot = 0;
    for (const it of items) {
      if (!placed.has(it.id)) continue;
      if (it.decoy) { const s = S.basket.slots[slot++]; back.push(itemG(it, { x: s.x + (s.width - it.w) / 2, y: s.y + (s.height - it.h) / 2 }, 0, 'is-placed')); }
      else top.push(itemG(it, it.target, 0, 'is-placed'));
    }
    const loose = items.filter((it) => !placed.has(it.id));
    for (const it of loose) {
      const s = startOf(it);
      const locked = it.locked && !allOthers;
      const html = itemG(it, s, s.rotation, (locked ? 'is-locked' : 'is-loose') + (tip && tip.id === it.id ? ' is-tipped' : ''), locked);
      (mode === 'normal' && s.layer === 'back' ? back : top).push(html);
    }
    out.push(...back);
    out.push(`<g style="filter:brightness(${(1 - 0.19 * (1 - p)).toFixed(3)})">${S.front}</g>`);

    // rings layer: above the front furniture, below the items (so hidden starts show a ring over the furniture)
    const ringOf = (it) => {
      const s = startOf(it);
      return { cx: s.x + it.w / 2, cy: s.y + it.h / 2, r: Math.min(44, Math.max(20, 0.41 * Math.hypot(it.w, it.h) + 6)) };
    };
    const ringSvg = (c, cls, delay) => {
      const k = Math.SQRT1_2, sx = c.cx + c.r * k, sy = c.cy - c.r * k, ss = 13;
      return `<g class="g-ring ${cls}" style="animation-delay:${delay}ms,${delay + 280}ms"><circle class="halo" cx="${c.cx}" cy="${c.cy}" r="${c.r}"/><circle class="edge" cx="${c.cx}" cy="${c.cy}" r="${c.r}"/><circle class="core" cx="${c.cx}" cy="${c.cy}" r="${c.r}"/>` +
        `<g class="spark">${nest(I.sparkleParts, sx - ss / 2, sy - ss / 2, ss, ss)}</g></g>`;
    };
    const ringsOut = [];
    if (rings) {
      const list = loose.filter((it) => !(it.locked && !allOthers)).map((it) => ({ it, c: ringOf(it) })).sort((a, b) => a.c.cy - b.c.cy || a.c.cx - b.c.cx);
      list.forEach(({ it, c }, i) => ringsOut.push(ringSvg(c, tip && it.id === tip.id ? 'is-tip' : '', i * 25)));
    }
    let holes = [];
    if (tip && tipLevel) {
      const c = ringOf(tip);
      ringsOut.push(ringSvg(c, 'is-tip', 0));
      holes.push({ cx: c.cx, cy: c.cy, r: c.r + 10 });
      const t = tip.decoy ? S.basket : tip.target;
      const tcx = t.x + t.width / 2, tcy = t.y + t.height / 2, half = Math.hypot(t.width, t.height) / 2;
      if (tipLevel === 1) {
        const a = area(tip.id, tcx, tcy, half);
        holes.push({ cx: a.cx, cy: a.cy, r: a.r, area: true });
      } else {
        const pad = 4;
        ringsOut.push(`<g class="g-spot"><rect class="edge" x="${t.x - pad}" y="${t.y - pad}" width="${t.width + 2 * pad}" height="${t.height + 2 * pad}" rx="8"/><rect class="dash" x="${t.x - pad}" y="${t.y - pad}" width="${t.width + 2 * pad}" height="${t.height + 2 * pad}" rx="8"/></g>`);
        holes.push({ cx: tcx, cy: tcy, r: half + 16 });
      }
    }
    out.push(...ringsOut);
    out.push(...top);
    if (holes.length) out.push(spotlight(holes));
    out.push('</svg>');
    return out.join('\n');
  }

  // Area of a level-1 tip (guide.md section 5.3): a circle of radius 84 that holds the spot, its centre moved off the
  // spot by a fixed amount in a direction from the item id, so the spot is never simply "the middle of the light".
  function area(id, sx, sy, half) {
    const R = 84;
    let h = 0;
    for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const ang = ((h % 360) * Math.PI) / 180;
    const d = Math.max(0, Math.min(0.4 * R, R - half - 8));
    let cx = sx + Math.cos(ang) * d, cy = sy + Math.sin(ang) * d;
    // keep the light on the room: centre inside x 40..350, y 150..790, then pull back towards the spot if needed
    cx = Math.min(350, Math.max(40, cx));
    cy = Math.min(790, Math.max(150, cy));
    const dd = Math.hypot(cx - sx, cy - sy);
    if (dd > R - half - 8) { const k = (R - half - 8) / dd; cx = sx + (cx - sx) * k; cy = sy + (cy - sy) * k; }
    return { cx, cy, r: R };
  }

  function spotlight(holes) {
    const id = 'g-spot-mask';
    return `<defs><radialGradient id="g-hole-soft"><stop offset="0.7" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
      <mask id="${id}" maskUnits="userSpaceOnUse" x="-400" y="-400" width="1190" height="1644"><rect x="-400" y="-400" width="1190" height="1644" fill="#fff"/>
      ${holes.map((h) => `<circle cx="${h.cx}" cy="${h.cy}" r="${h.r}" fill="url(#g-hole-soft)"/>`).join('')}</mask></defs>
      <rect class="g-dim" x="-400" y="-400" width="1190" height="1644" mask="url(#${id})"/>
      ${holes.filter((h) => h.area).map((h) => `<circle class="g-area-edge" cx="${h.cx}" cy="${h.cy}" r="${h.r * 0.86}"/>`).join('')}`;
  }

  // #hud: the help chip's states, each on its own header row over the room
  function hudSheet(scr, n, total) {
    const wrap = el('div', '');
    wrap.style.cssText = 'position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;gap:14px;padding-top:calc(var(--safe-top) + 12px)';
    const rows = [
      ['Idle', hudHtml(n, total)],
      ['Nudge (after 30 s with nothing tidied)', hudHtml(n, total, { nudge: true })],
      ['Open (help bubble showing)', hudHtml(n, total, { open: true })],
      ['All tidy (chip gone)', hudHtml(total, total, { done: true })],
      ['Jigsaw HUD', hudHtml(7, 20, { icon: I.piece, left: `<button class="icon-btn" type="button" aria-label="Peek at the photo">${I.peek}</button>` })],
    ];
    for (const [cap, h] of rows) {
      const r = el('div', '');
      r.style.cssText = 'position:relative;height:60px';
      r.innerHTML = h;
      r.firstElementChild.style.position = 'relative';
      r.firstElementChild.style.paddingTop = '8px';
      const c = el('p', '', cap);
      c.style.cssText = 'align-self:flex-start;margin:0 0 -8px 16px;padding:2px 10px;border-radius:8px;background:rgba(43,28,36,.78);font-size:13px;line-height:18px;font-weight:600;color:var(--c-cream)';
      wrap.append(c, r);
    }
    scr.append(wrap);
  }

  // ======================= jigsaw =======================
  async function jigsawView() {
    const scr = el('div', 'screen');
    scr.style.setProperty('--safe-top', safe.top + 'px');
    scr.style.setProperty('--safe-bottom', safe.bottom + 'px');
    document.documentElement.style.setProperty('--safe-top', safe.top + 'px');
    document.documentElement.style.setProperty('--safe-bottom', safe.bottom + 'px');
    document.body.append(scr);
    const S = D.scenes['living-room'];
    scr.insertAdjacentHTML('beforeend', roomSvg(S, 'normal', S.items, new Set(S.items.map((i) => i.id))));
    const host = el('div', 'jig-host');
    scr.append(host);
    const mode = P.mode === 'easy' ? 'easy' : 'normal';
    const raw = makePhoto('portrait');
    const photo = await Jigsaw.prepareBitmap(raw, innerWidth, innerHeight, safe);
    const J = Jigsaw.createJigsaw(host, {
      photo, mode, seed: 7, safe, reduced: true, solvedBefore: false, helpAfter: 600000,
      icons: { peek: I.peek, piece: I.piece, check: I.check, sparkle: I.sparkle },
      musicButton: `<button class="icon-btn" type="button" aria-label="Music" aria-pressed="false">${I.musicOff}</button>`,
      onSolved() {},
    });
    // the F18 help chip joins the counter (one pill)
    const counter = J.root.querySelector('.jig-hud .counter');
    const group = el('div', 'counter-group');
    counter.replaceWith(group);
    group.append(counter);
    group.insertAdjacentHTML('beforeend', `<button class="help-chip" type="button" aria-label="Help" aria-haspopup="dialog" aria-expanded="false"><span class="ic-off">${I.hint}</span><span class="ic-lit">${I.hintLit}</span></button>`);
    const chip = group.querySelector('.help-chip');
    const boardEl = J.root.querySelector('.jig-board');
    const slots = J.root.querySelector('.jig-slots');
    const vb = slots.getAttribute('viewBox');
    const g = J.geo;
    const edges = J.pieces.filter((p) => p.edge);

    if (view === 'jig-coach') {
      if (mode === 'normal') boardEl.insertAdjacentHTML('beforeend', `<svg class="g-board" viewBox="${vb}" preserveAspectRatio="none" aria-hidden="true"><g class="g-edge-slots-under">${edges.map((p) => `<path d="${p.d}"/>`).join('')}</g><g class="g-edge-slots">${edges.map((p) => `<path d="${p.d}"/>`).join('')}</g></svg>`);
      const rows = [[I.piece, T.coach.jigDrag], [I.edge, mode === 'easy' ? T.coach.jigEdgeEasy : T.coach.jigEdge], [I.peek, T.coach.jigPeek], [I.hint, T.coach.help, 'is-help']];
      panel(J.root, chip, 'coach', coachList(rows));
      return;
    }
    // mid-solve: most edge pieces placed
    for (const p of edges.slice(0, edges.length - 3)) J.placeInstant(p);
    J.root.querySelectorAll('.counter').forEach((c) => c.getAnimations().forEach((a) => a.finish()));
    const left = J.pieces.filter((p) => !p.placed);
    if (view === 'jig-bubble') {
      chip.setAttribute('aria-expanded', 'true');
      panel(J.root, chip, 'help-bubble', `<p class="help-title">${T.piecesLeft(left.length)}<small>${T.piecesSub}</small></p>
        <div class="help-actions"><button class="guide-btn is-main" type="button">${I.hintLit}${T.tip}</button>
        <button class="guide-btn" type="button">${I.how}${T.how}</button></div>`);
      return;
    }
    // tip: the first piece in tray order (guide.md section 6.4)
    const scroller = J.root.querySelector('.jig-tray-scroll');
    const firstCell = scroller.querySelector('.jig-cell:not(.is-hole) .piece');
    const tipP = J.pieces.find((p) => p.el === firstCell) || left[0];
    tipP.el.closest('.jig-cell').classList.add('is-tip');
    const cx = (tipP.c + 0.5) * g.cw, cy = (tipP.r + 0.5) * g.ch, cell = Math.min(g.cw, g.ch);
    let holes, extra = '';
    if (view === 'jig-tip1') {
      let h = 0;
      for (const ch of String(tipP.i)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const ang = ((h * 137) % 360) * Math.PI / 180;
      holes = [{ cx: cx + Math.cos(ang) * 0.55 * cell, cy: cy + Math.sin(ang) * 0.55 * cell, r: 1.7 * cell, area: true }];
      J.showToast(T.jig1, 600000);
    } else {
      holes = [{ cx, cy, r: 0.95 * cell }];
      extra = `<path class="g-slot-edge" d="${tipP.d}"/><path class="g-slot-dash" d="${tipP.d}"/>`;
      J.showToast(T.jig2, 600000);
    }
    const [, , bw, bh] = vb.split(' ').map(Number);
    boardEl.insertAdjacentHTML('beforeend', `<svg class="g-board" viewBox="${vb}" preserveAspectRatio="none" aria-hidden="true">
      <defs><radialGradient id="g-hole-soft"><stop offset="0.7" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
      <mask id="g-jmask" maskUnits="userSpaceOnUse" x="0" y="0" width="${bw}" height="${bh}"><rect width="${bw}" height="${bh}" fill="#fff"/>${holes.map((o) => `<circle cx="${o.cx}" cy="${o.cy}" r="${o.r}" fill="url(#g-hole-soft)"/>`).join('')}</mask></defs>
      <rect class="g-dim" width="${bw}" height="${bh}" mask="url(#g-jmask)"/>${extra}
      ${holes.filter((o) => o.area).map((o) => `<circle class="g-area-edge" cx="${o.cx}" cy="${o.cy}" r="${o.r * 0.86}" vector-effect="non-scaling-stroke"/>`).join('')}</svg>`);
  }

  // ======================= gallery =======================
  function gallery() {
    document.body.classList.add('gallery');
    const fr = (h, w, ht, cap) => `<figure><iframe src="#${h}" width="${w}" height="${ht}" loading="lazy" title="${cap}"></iframe><figcaption><a href="#${h}" target="_blank">#${h}</a> · ${cap}</figcaption></figure>`;
    const s = 'safe=47,34';
    const room = [
      ['coach', 'First play: coach + every thing to tidy glows (living room)'],
      ['coach?scene=attic', 'First play, attic'],
      ['coach?scene=porch', 'First play, snowy porch: rings on snow'],
      ['coach?mode=easy', 'First play, easy'],
      ['start', 'Later plays: rings only, 4 s'],
      ['rings', 'Bulb tapped: what is left glows (hidden starts too) + help bubble'],
      ['tip1', 'Tip level 1: the thing + the area of its spot'],
      ['tip2', 'Tip level 2: the exact spot'],
      ['bubble2', 'Bulb again after a level-1 tip: "Show me the spot"'],
      ['tip1?scene=attic', 'Tip level 1, attic'],
      ['tip2?scene=attic', 'Tip level 2, attic'],
      ['tip-decoy', 'Tip on a decoy: the light is on the basket'],
      ['tip2-decoy', 'Tip level 2 on a decoy: the basket'],
      ['tip1?mode=easy', 'Easy: one tip level, straight to the spot'],
      ['nudge', 'Stuck nudge: the bulb glows (+ the one-time toast)'],
      ['lock', 'Locked present touched: lock note'],
      ['hud', 'Help chip states'],
    ];
    const jig = [
      ['jig-coach', 'Jigsaw, first time: coach + edge slots glow'],
      ['jig-bubble', 'Jigsaw: bulb tapped'],
      ['jig-tip1', 'Jigsaw tip level 1: piece + area'],
      ['jig-tip2', 'Jigsaw tip level 2: the slot'],
      ['jig-coach?mode=easy', 'Jigsaw coach, easy'],
    ];
    const sizes = [['coach', 360, 740], ['coach', 390, 664], ['rings', 360, 740], ['tip1', 390, 664], ['jig-coach', 390, 664], ['jig-tip1', 360, 740]];
    const ics = [['icon-hint', I.hint, 'Help chip'], ['icon-hint-lit', I.hintLit, 'Nudge, "Give me a tip"'], ['icon-spot', I.spot, '"Show me the spot"'], ['icon-how', I.how, '"How to play"'], ['icon-glow', I.glow, 'Coach: glowing thing'], ['icon-basket', I.basket, 'Coach: basket'], ['icon-edge', I.edge, 'Coach: edge pieces']];
    document.body.innerHTML = `<div class="g">
      <h1>F18 how-to-play guide and tips</h1>
      <p>Spec: <code>docs/design/guide.md</code>. Each frame is one state at phone size (390 × 844 with simulated safe areas 47 / 34). Open a link for the state at your own screen size. Params: <code>scene=living-room|attic|porch|kitchen|bedroom</code>, <code>mode=easy</code>, <code>safe=top,bottom</code>, <code>tip=&lt;item id&gt;</code>. Frames are frozen moments; motion is specified in the doc.</p>
      <h2>Tidy-up</h2><div class="row">${room.map(([h, c]) => fr(h + (h.includes('?') ? '&' : '?') + s, 390, 844, c)).join('')}</div>
      <h2>Jigsaw</h2><div class="row">${jig.map(([h, c]) => fr(h + (h.includes('?') ? '&' : '?') + s, 390, 844, c)).join('')}</div>
      <h2>Small screens</h2><div class="row">${sizes.map(([h, w, ht]) => fr(h, w, ht, `${w} × ${ht}`)).join('')}</div>
      <h2>New icons (24 px, design/assets/ui/)</h2><div class="icons">${ics.map(([n, svg, c]) => `<figure><span class="sw">${svg}</span><code>${n}</code><small>${c}</small></figure>`).join('')}</div>
    </div>`;
  }
})();
