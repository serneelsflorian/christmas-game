// Page script of design/guide-preview.html (built by design/build-guide-preview.mjs). Spec: docs/design/guide.md.
// Views (hash): default = gallery. One state at the device's real size:
//   room:   #coach #start #rings #tip1 #tip-drag #tip2 #tip-decoy #tip2-decoy #nudge #lock #basket #hud
//   jigsaw: #jig-coach #jig-bubble #jig-tip1 #jig-tip2
// Params after "?": scene=living-room|attic|porch|kitchen|bedroom|office, mode=normal|easy, safe=<top>,<bottom>, tip=<item id>.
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
      help: 'Tap the bulb for what\u2019s left, or a tip.',
      jigDrag: 'Drag each piece up into the frame.',
      jigEdge: 'Start with the flat-edged pieces.',
      jigEdgeEasy: 'Match each piece to the faint photo.',
    },
    // the count is what glows: the locked present has no ring, so it is named instead of counted
    left: (n, locked) => (locked ? `${n} ${n === 1 ? 'thing' : 'things'} left, then the big present` : n === 1 ? '1 thing left to tidy' : `${n} things left to tidy`),
    piecesLeft: (n) => (n === 1 ? '1 piece left' : `${n} pieces left`),
    tip: 'Give me a tip',
    how: 'How to play',
    helpAria: 'Help: show what\u2019s left and tips',
    tip1: (l) => `Take the <b>${esc(l)}</b> into the light.`,
    tip2: 'Here is the spot.',
    tip2Decoy: 'This one has no spot. It goes here.',
    stuck: 'Stuck? Tap the bulb for a tip.',
    lock: 'The big present unlocks when the rest is tidy.',
    // the container's word per scene (guide.md 5: basketWord; the kitchen's decoys go in a crate)
    basket: (word) => `Things with no spot go in the ${word}.`,
    jig1: 'This piece goes in the light.',
    jig2: 'Here is its spot.',
  };
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  // ======================= placement rule (guide.md 2.8) =======================
  // A guide panel, note or tip text never covers more than COVER_MAX of any box it must leave visible (a ring's
  // circle box, a loose thing's art box, the tip's place). Candidates are tried in a fixed order; the first that
  // passes wins; if none passes, the one with the smallest worst cover.
  const COVER_MAX = 0.2;
  const box = (e) => { const b = e.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; };
  const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const worst = (r, boxes) => boxes.reduce((m, b) => Math.max(m, inter(r, b) / Math.max(1, (b.right - b.left) * (b.bottom - b.top))), 0);
  const hits = (r, rects) => rects.some((b) => inter(r, b) > 0);
  const headerZone = () => safe.top + 60;

  // the things a coach / bubble / note must leave visible: every ring and every loose thing (locked present too)
  // Rings are measured from their geometry (centre and radius in room units), not from the screen, so a ring that is
  // still popping or breathing counts at its full rest size.
  function roomBoxes(scr) {
    return [...[...scr.querySelectorAll('.g-ring .edge')].map(ringBox), ...[...scr.querySelectorAll('.item.is-loose .art, .item.is-locked .art')].map(box)];
  }
  function ringBox(c) {
    const r = +c.getAttribute('r'), a = roomToScreen(+c.getAttribute('cx') - r, +c.getAttribute('cy') - r), b = roomToScreen(+c.getAttribute('cx') + r, +c.getAttribute('cy') + r);
    return { left: a.x, top: a.y, right: b.x, bottom: b.y };
  }

  // Panels (coach, help bubble) and toasts: the top slot (a panel's tail on the chip) if it passes, else the first y
  // below it, in 4 px steps, down to the bottom safe area; if no y passes, the y with the smallest worst cover.
  // A panel placed lower has no tail. Toasts are centred by translate(-50%), panels by translate: -50% 0.
  function placeInSlot(p, boxes, gap) {
    const top0 = headerZone() + gap, maxB = innerHeight - safe.bottom - 12, h = p.offsetHeight, w = p.offsetWidth;
    const left = innerWidth / 2 - w / 2, right = left + w;
    let best = null;
    for (let y = top0; y + h <= maxB; y += 4) {
      const s = worst({ left, right, top: y, bottom: y + h }, boxes);
      if (!best || s < best.s) best = { y, s };
      if (s <= COVER_MAX) { best = { y, s }; break; }
    }
    best = best || { y: top0, s: 1 };
    p.style.top = best.y + 'px';
    p.classList.toggle('is-free', best.y !== top0);
    p.dataset.cover = best.s.toFixed(3);
    return { left, right, top: best.y, bottom: best.y + h };
  }
  const placePanel = (p, boxes) => placeInSlot(p, boxes, 10);
  const placeToast = (t, boxes) => placeInSlot(t, boxes, 8);

  if (!view) return gallery();
  if (view.startsWith('jig-')) return jigsawView();
  return roomView();

  // ======================= room =======================
  function roomView() {
    const S = D.scenes[P.scene || 'living-room'];
    const basketWord = S.id === 'kitchen' ? 'crate' : 'basket';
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
      office: { tip: S.order[10], decoy: S.order[S.order.length - 1] },
    }[S.id];
    let placed = [];
    let tip = null;
    const st = { rings: false, coach: false, bubble: false, toast: null, nudge: false, open: false, lock: false, basket: false, tipLevel: 0, drag: false };
    switch (view) {
      case 'coach': st.rings = true; st.coach = true; break;
      case 'start': st.rings = true; break;
      case 'rings': placed = order.slice(0, Math.max(0, order.length - 8)); st.rings = true; st.bubble = true; st.open = true; break;
      case 'tip1': tip = P.tip || defaults.tip; placed = order.slice(0, order.indexOf(tip)); st.tipLevel = mode === 'easy' ? 2 : 1; break;
      case 'tip2': tip = P.tip || defaults.tip; placed = order.slice(0, order.indexOf(tip)); st.tipLevel = 2; break;
      case 'tip-drag':
        tip = P.tip || defaults.tip;
        if (tip === present?.id) { placed = order.slice(); st.tipLevel = 2; } else { placed = order.slice(0, order.indexOf(tip)); st.tipLevel = mode === 'easy' ? 2 : 1; }
        st.drag = true; break;
      case 'tip-decoy': tip = P.tip || defaults.decoy; placed = order.filter((id) => !byId[id].decoy); st.tipLevel = 1; break;
      case 'tip2-decoy': tip = P.tip || defaults.decoy; placed = order.filter((id) => !byId[id].decoy); st.tipLevel = 2; break;
      case 'nudge': placed = order.slice(0, 9); st.nudge = true; st.toast = T.stuck; break;
      case 'lock': placed = order.slice(0, 6); st.lock = true; break;
      case 'basket': placed = order.slice(0, 6); st.basket = mode === 'normal'; break;
      case 'hud': placed = order.slice(0, 5); break;
    }
    if (mode === 'easy' && tip && tip !== present?.id && !order.includes(tip)) { tip = order[3]; placed = order.slice(0, 3); }
    const placedSet = new Set(placed);
    const tipItem = tip ? byId[tip] : null;
    let tipHtml = null;
    if (tipItem && st.tipLevel) tipHtml = st.tipLevel === 1 || mode === 'easy' ? T.tip1(label(tip)) : tipItem.decoy ? esc(T.tip2Decoy) : esc(T.tip2);

    const scr = el('div', 'screen');
    scr.style.setProperty('--safe-top', safe.top + 'px');
    scr.style.setProperty('--safe-bottom', safe.bottom + 'px');
    // --header-zone is declared on :root, so the safe areas must be set there too (as in jigsawView)
    document.documentElement.style.setProperty('--safe-top', safe.top + 'px');
    document.documentElement.style.setProperty('--safe-bottom', safe.bottom + 'px');
    document.body.append(scr);
    scr.insertAdjacentHTML('beforeend', roomSvg(S, mode, items, placedSet, { rings: st.rings, tip: tipItem, tipLevel: st.tipLevel, lock: st.lock, drag: st.drag, basketRing: st.basket }));

    const n = placedSet.size, total = items.length;
    if (view === 'hud') return hudSheet(scr, n, total);
    const hud = el('div', '', hudHtml(n, total, { nudge: st.nudge, open: st.open }));
    scr.append(hud.firstElementChild);
    const chip = scr.querySelector('.help-chip');

    const layout = [];
    const toast = (html, cls = '') => { const t = el('p', `toast toast--top is-shown ${cls}`, html); scr.append(t); return t; };
    if (st.toast) { const t = toast(esc(st.toast)); layout.push(() => placeToast(t, roomBoxes(scr))); }
    if (tipHtml) {
      const t = toast(tipHtml, 'toast--tip');
      // what the tip text must leave visible: the gold ring, the place (the area's clear part, or the spot), the held thing
      layout.push(() => placeToast(t, [...[...scr.querySelectorAll('.g-ring.is-tip .edge')].map(ringBox), ...[...scr.querySelectorAll('.g-area-clear, .g-spot, .item.is-dragging .art')].map(box)]));
    }
    // locked present touched: wobble + badge hop + this toast (2.5 s); first wrong drop: the basket rings + this toast (3 s)
    if (st.lock && present) { const t = toast(esc(T.lock)); layout.push(() => placeToast(t, roomBoxes(scr))); }
    if (st.basket) { const t = toast(esc(T.basket(basketWord))); layout.push(() => placeToast(t, [...roomBoxes(scr), ...[...scr.querySelectorAll('.g-spot')].map(box)])); }
    if (st.coach) {
      const rows = [[I.glow, mode === 'easy' ? T.coach.glowEasy : T.coach.glow], [I.hint, T.coach.help, 'is-help']];
      const p = panel(scr, chip, 'coach', coachList(rows));
      layout.push(() => placePanel(p, roomBoxes(scr)));
    }
    if (st.bubble) {
      const left = items.filter((i) => !placedSet.has(i.id) && !(i.locked && n < total - 1)).length;
      const locked = present && !placedSet.has(present.id) && n < total - 1;
      const p = panel(scr, chip, 'help-bubble', `<p class="help-title">${T.left(left, locked)}</p>
        <div class="help-actions"><button class="guide-btn is-main" type="button">${I.hintLit}${T.tip}</button>
        <button class="guide-btn" type="button">${I.how}${T.how}</button></div>`);
      layout.push(() => placePanel(p, roomBoxes(scr)));
    }
    const run = () => layout.forEach((f) => f());
    run();
    document.fonts.ready.then(() => { run(); document.body.dataset.ready = '1'; });
    addEventListener('resize', run);
  }

  function esc(s) { return s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]); }

  function hudHtml(n, total, { nudge = false, open = false, done = false, icon = I.gift, restart = true, left = null } = {}) {
    const pct = Math.round((n / total) * 100);
    return `<header class="hud">
      ${left ?? `<button class="icon-btn" type="button" aria-label="Start over"${n === 0 || !restart ? ' disabled' : ''}>${I.restart}</button>`}
      <div class="counter-group${done ? ' is-done' : ''}">
        <div class="counter" role="status"><span class="counter-row" aria-hidden="true">${done ? I.check : icon}<span class="counter-text">${done ? 'All tidy!' : `<b>${n}</b>&thinsp;/&thinsp;${total}`}</span></span><span class="counter-bar" aria-hidden="true"><i style="width:${pct}%"></i></span></div>
        ${chipHtml(nudge, open)}
      </div>
      <button class="icon-btn" type="button" aria-label="Music" aria-pressed="false">${I.musicOff}</button>
    </header>`;
  }
  function chipHtml(nudge = false, open = false) {
    return `<button class="help-chip${nudge ? ' is-nudge' : ''}" type="button" aria-label="${T.helpAria}" aria-haspopup="dialog" aria-expanded="${open}"><span class="ic-off">${I.hint}</span><span class="ic-lit">${I.hintLit}</span></button>`;
  }

  function coachList(rows) {
    return `<ul class="coach-list">${rows.map(([ic, text, cls]) => `<li class="coach-row ${cls || ''}"><span class="coach-ic">${ic}</span><span>${esc(text)}</span></li>`).join('')}</ul>`;
  }

  // a top panel with its tail on the help chip (the tail shows only in the top slot)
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

  // ---------- the room as SVG, in room units (same stack as the game, difficulty.md section 6) ----------
  function roomSvg(S, mode, items, placed, { rings = false, tip = null, tipLevel = 0, lock = false, drag = false, basketRing = false } = {}) {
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
    let held = '';
    for (const it of loose) {
      const s = startOf(it);
      const locked = it.locked && !allOthers;
      if (drag && tip && tip.id === it.id) continue; // drawn last, as the held thing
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
    let heldAt = null;
    if (tip && tipLevel) {
      const c = ringOf(tip);
      const t = tip.decoy ? S.basket : tip.target;
      const tcx = t.x + t.width / 2, tcy = t.y + t.height / 2, half = Math.hypot(t.width, t.height) / 2;
      // the tip's own thing: gold ring + its hole (ring radius + 22), both gone while that thing is held
      if (!drag) { ringsOut.push(ringSvg(c, 'is-tip', 0)); holes.push({ cx: c.cx, cy: c.cy, r: c.r + 22 }); }
      if (tipLevel === 1) {
        const a = area(tip.id, tcx, tcy, half);
        holes.push({ cx: a.cx, cy: a.cy, r: a.r, area: true });
        heldAt = { x: (c.cx + a.cx) / 2, y: (c.cy + a.cy) / 2 };
      } else {
        const pad = 4;
        ringsOut.push(`<g class="g-spot"><rect class="edge" x="${t.x - pad}" y="${t.y - pad}" width="${t.width + 2 * pad}" height="${t.height + 2 * pad}" rx="8"/><rect class="dash" x="${t.x - pad}" y="${t.y - pad}" width="${t.width + 2 * pad}" height="${t.height + 2 * pad}" rx="8"/></g>`);
        holes.push({ cx: tcx, cy: tcy, r: half + 24 });
        heldAt = { x: c.cx + (tcx - c.cx) * 0.45, y: c.cy + (tcy - c.cy) * 0.45 };
      }
      if (drag) {
        // the held thing: lifted (F3 lift scale and shadow), above the spotlight (guide.md section 6)
        const s = { x: heldAt.x - tip.w / 2, y: heldAt.y - tip.h / 2 - 24 };
        held = `<g class="item is-loose is-dragging" data-id="${tip.id}" style="filter:drop-shadow(0 10px 8px rgba(59,42,47,.35))" transform="translate(${heldAt.x} ${heldAt.y - 24}) scale(1.08) translate(${-heldAt.x} ${-(heldAt.y - 24)})"><g class="art">${nest(tip.art, s.x, s.y, tip.w, tip.h)}</g></g>`;
      }
    }
    if (basketRing) {
      // the basket (or crate) gets the spot ring for 3 s on the first wrong drop of any thing (normal, once per play)
      const t = S.basket, pad = 4;
      ringsOut.push(`<g class="g-spot"><rect class="edge" x="${t.x - pad}" y="${t.y - pad}" width="${t.width + 2 * pad}" height="${t.height + 2 * pad}" rx="8"/><rect class="dash" x="${t.x - pad}" y="${t.y - pad}" width="${t.width + 2 * pad}" height="${t.height + 2 * pad}" rx="8"/></g>`);
    }
    out.push(...ringsOut);
    out.push(...top);
    if (holes.length) out.push(spotlight(holes));
    if (held) out.push(held);
    out.push('</svg>');
    return out.join('\n');
  }

  // Area of a level-1 tip (guide.md 2.4.1): a circle of radius R >= 84 whose fully clear part (0.7 R) holds the whole
  // spot with a 4 unit margin, its centre moved off the spot (direction from the item id), so the spot is never simply
  // "the middle of the light".
  function area(id, sx, sy, half) {
    const R = Math.max(84, Math.ceil((half + 4) / 0.7));
    let h = 0;
    for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const ang = ((h % 360) * Math.PI) / 180;
    const dMax = Math.max(0, 0.7 * R - half - 4);
    const d = Math.min(0.4 * R, dMax);
    let cx = sx + Math.cos(ang) * d, cy = sy + Math.sin(ang) * d;
    // keep the light on the room: centre inside x 40..350, y 150..790, then pull back towards the spot if needed
    cx = Math.min(350, Math.max(40, cx));
    cy = Math.min(790, Math.max(150, cy));
    const dd = Math.hypot(cx - sx, cy - sy);
    if (dd > dMax && dd > 0) { const k = dMax / dd; cx = sx + (cx - sx) * k; cy = sy + (cy - sy) * k; }
    return { cx, cy, r: R };
  }

  function spotlight(holes) {
    const id = 'g-spot-mask';
    return `<defs><radialGradient id="g-hole-soft"><stop offset="0.7" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
      <mask id="${id}" maskUnits="userSpaceOnUse" x="-400" y="-400" width="1190" height="1644"><rect x="-400" y="-400" width="1190" height="1644" fill="#fff"/>
      ${holes.map((h) => `<circle cx="${h.cx}" cy="${h.cy}" r="${h.r}" fill="url(#g-hole-soft)"/>`).join('')}</mask></defs>
      <rect class="g-dim" x="-400" y="-400" width="1190" height="1644" mask="url(#${id})"/>
      ${holes.filter((h) => h.area).map((h) => `<circle class="g-area-edge" cx="${h.cx}" cy="${h.cy}" r="${h.r * 0.86}"/><circle class="g-area-clear" cx="${h.cx}" cy="${h.cy}" r="${h.r * 0.7}" fill="none"/>`).join('')}`;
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
    group.insertAdjacentHTML('beforeend', chipHtml());
    const chip = group.querySelector('.help-chip');
    const boardEl = J.root.querySelector('.jig-board');
    const slots = J.root.querySelector('.jig-slots');
    const vb = slots.getAttribute('viewBox');
    const g = J.geo;
    const edges = J.pieces.filter((p) => p.edge);

    if (view === 'jig-coach') {
      if (mode === 'normal') boardEl.insertAdjacentHTML('beforeend', `<svg class="g-board" viewBox="${vb}" preserveAspectRatio="none" aria-hidden="true"><g class="g-edge-slots-under">${edges.map((p) => `<path d="${p.d}"/>`).join('')}</g><g class="g-edge-slots">${edges.map((p) => `<path d="${p.d}"/>`).join('')}</g></svg>`);
      // three rows (the Peek button teaches itself), centred on the board's middle rows: the top and bottom edge rows,
      // the four corners and most of the side columns stay in view while they glow (guide.md 2.6)
      const rows = [[I.piece, T.coach.jigDrag], mode === 'easy' ? [I.peek, T.coach.jigEdgeEasy] : [I.edge, T.coach.jigEdge], [I.hint, T.coach.help, 'is-help']];
      const p = panel(J.root, chip, 'coach jig-coach is-free', coachList(rows));
      const put = () => { const b = boardEl.getBoundingClientRect(); p.style.top = Math.round((b.top + b.bottom) / 2 - p.offsetHeight / 2) + 'px'; };
      put();
      document.fonts.ready.then(() => { put(); document.body.dataset.ready = '1'; });
      return;
    }
    // mid-solve: most edge pieces placed
    for (const p of edges.slice(0, edges.length - 3)) J.placeInstant(p);
    J.root.querySelectorAll('.counter').forEach((c) => c.getAnimations().forEach((a) => a.finish()));
    const left = J.pieces.filter((p) => !p.placed);
    if (view === 'jig-bubble') {
      chip.setAttribute('aria-expanded', 'true');
      panel(J.root, chip, 'help-bubble', `<p class="help-title">${T.piecesLeft(left.length)}</p>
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
      ['coach?scene=kitchen', 'First play, kitchen: the panel moves below the top-row starts'],
      ['coach?scene=bedroom', 'First play, bedroom'],
      ['coach?mode=easy', 'First play, easy'],
      ['start', 'Later plays: rings only, 4 s'],
      ['rings', 'Bulb tapped: what is left glows (hidden starts too) + help bubble; the rings hold while it is open'],
      ['rings?scene=kitchen', 'Bulb tapped, kitchen'],
      ['tip1', 'Tip 1: the thing + the area of its spot'],
      ['tip-drag', 'Tip 1 while its thing is held: gold ring and thing hole gone, the area stays, the thing above the dim'],
      ['tip2', 'Tip 2 (bulb tapped during tip 1): the exact spot'],
      ['tip1?scene=attic', 'Tip 1, attic'],
      ['tip2?scene=attic', 'Tip 2, attic'],
      ['tip-drag?tip=gift-final', 'Tip on the present, held: the present is above the dim (z-order, section 6)'],
      ['tip-decoy', 'Tip on a decoy: the light is on the basket'],
      ['tip2-decoy', 'Tip 2 on a decoy: the basket'],
      ['tip1?mode=easy', 'Easy: one tip level, straight to the spot'],
      ['nudge', 'Stuck nudge: the bulb glows (+ the one-time toast)'],
      ['lock', 'Locked present touched: wobble, badge hop, toast (2.5 s)'],
      ['basket', 'First wrong drop of any thing (normal): the basket rings + toast (3 s, once per play)'],
      ['basket?scene=kitchen', 'The same in the kitchen: the crate rings, the toast says "crate"'],
      ['hud', 'Help chip states'],
    ];
    const jig = [
      ['jig-coach', 'Jigsaw, first time: coach (3 rows, over the middle rows) + edge slots glow'],
      ['jig-bubble', 'Jigsaw: bulb tapped'],
      ['jig-tip1', 'Jigsaw tip 1: piece + area (the text shows 3 s)'],
      ['jig-tip2', 'Jigsaw tip 2: the slot'],
      ['jig-coach?mode=easy', 'Jigsaw coach, easy'],
    ];
    const sizes = [['coach', 360, 740], ['coach', 390, 664], ['coach?scene=kitchen', 360, 740], ['rings', 360, 740], ['tip1', 390, 664], ['jig-coach', 390, 664], ['jig-tip1', 360, 740]];
    const ics = [['icon-hint', I.hint, 'Help chip'], ['icon-hint-lit', I.hintLit, 'Nudge, "Give me a tip"'], ['icon-how', I.how, '"How to play"'], ['icon-glow', I.glow, 'Coach: glowing thing'], ['icon-edge', I.edge, 'Jigsaw coach: edge pieces']];
    document.body.innerHTML = `<div class="g">
      <h1>F18 how-to-play guide and tips</h1>
      <p>Spec: <code>docs/design/guide.md</code>. Each frame is one state at phone size (390 × 844 with simulated safe areas 47 / 34). Open a link for the state at your own screen size. Params: <code>scene=living-room|attic|porch|kitchen|bedroom|office</code>, <code>mode=easy</code>, <code>safe=top,bottom</code>, <code>tip=&lt;item id&gt;</code>. Frames are frozen moments; motion is specified in the doc.</p>
      <h2>Tidy-up</h2><div class="row">${room.map(([h, c]) => fr(h + (h.includes('?') ? '&' : '?') + s, 390, 844, c)).join('')}</div>
      <h2>Jigsaw</h2><div class="row">${jig.map(([h, c]) => fr(h + (h.includes('?') ? '&' : '?') + s, 390, 844, c)).join('')}</div>
      <h2>Small screens (no safe areas)</h2><div class="row">${sizes.map(([h, w, ht]) => fr(h, w, ht, `${h} · ${w} × ${ht}`)).join('')}</div>
      <h2>New icons (24 px, design/assets/ui/)</h2><div class="icons">${ics.map(([n, svg, c]) => `<figure><span class="sw">${svg}</span><code>${n}</code><small>${c}</small></figure>`).join('')}</div>
    </div>`;
  }
})();
