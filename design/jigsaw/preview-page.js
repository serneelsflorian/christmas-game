// Page script of design/jigsaw-preview.html (built by design/build-jigsaw-preview.mjs).
// Views: #play (live jigsaw at device size), #room (F15 music toggle on the HUD and the start card), default: gallery.
// Params (in the hash after "?" or in the query): mode=easy, photo=portrait|landscape|square|tall|wide|tiny|fail|slow,
// state=intro|start|mid|drag|peek|help|solved|present (frozen frames; default: live from the gate),
// seed=<n>, safe=<top>,<bottom>, help=<seconds> ("Solve it for me" delay), solvedBefore=1, music=on,
// jigsaw=1 (#room start card: the caption for a recipient with a jigsaw).
/* global Jigsaw, ASSETS */
(function () {
  'use strict';
  const hash = location.hash.slice(1);
  const [view, hq = ''] = hash.split('?');
  const P = Object.fromEntries(new URLSearchParams(location.search.slice(1) + '&' + hq));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [safeTop, safeBottom] = (P.safe || '0,0').split(',').map(Number);
  const safe = { top: safeTop || 0, bottom: safeBottom || 0 };
  const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)', EASE_IN = 'cubic-bezier(0.55, 0, 1, 0.45)', SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)', IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frozen = !!P.state;

  // ---------- copy (EN; NL in docs/design/jigsaw.md section 9) ----------
  const T = {
    oneMore: 'One more thing…',
    puzzleBody: 'Your present is locked with a puzzle. Put the photo back together to open it.',
    puzzleBtn: 'Solve the puzzle',
    hint: 'Drag the pieces into the frame.',
  };

  // ---------- sample photo: a christmas scene drawn on a canvas (no external images) ----------
  const PHOTOS = { portrait: [900, 1200], landscape: [1200, 900], square: [1000, 1000], tall: [720, 1280], wide: [1600, 600], tiny: [300, 400] };
  function makePhoto(kind) {
    const [w, h] = PHOTOS[kind] || PHOTOS.portrait;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    const m = Math.min(w, h), X = (u) => u * w, Y = (v) => v * h, R = (s) => s * m;
    const rnd = Jigsaw.mulberry32(7);
    // sky
    const sky = g.createLinearGradient(0, 0, 0, h * 0.7);
    sky.addColorStop(0, '#26294D'); sky.addColorStop(0.55, '#5B4A6E'); sky.addColorStop(1, '#F4C7B0');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // stars
    g.fillStyle = '#FFF8EE';
    for (let i = 0; i < 70; i++) { g.globalAlpha = 0.4 + rnd() * 0.6; g.beginPath(); g.arc(X(rnd()), Y(rnd() * 0.45), R(0.003 + rnd() * 0.006), 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // moon
    g.fillStyle = '#FFF1C4'; g.beginPath(); g.arc(X(0.8), Y(0.17), R(0.085), 0, 7); g.fill();
    g.fillStyle = '#F6D78A'; g.beginPath(); g.arc(X(0.78), Y(0.16), R(0.02), 0, 7); g.arc(X(0.83), Y(0.2), R(0.013), 0, 7); g.fill();
    // garland of lights along the top
    g.strokeStyle = '#215C44'; g.lineWidth = R(0.012);
    g.beginPath(); g.moveTo(0, Y(0.04)); g.quadraticCurveTo(X(0.25), Y(0.14), X(0.5), Y(0.05)); g.quadraticCurveTo(X(0.75), Y(0.14), w, Y(0.04)); g.stroke();
    const bulbs = ['#C63F38', '#E9B44C', '#7FB0CF', '#4C9A75', '#E26A5E'];
    for (let i = 1; i < 12; i++) {
      const u = i / 12, seg = u < 0.5 ? u / 0.5 : (u - 0.5) / 0.5;
      const v = 0.04 + 0.1 * 2 * seg * (1 - seg) * 0.95 + 0.02;
      g.fillStyle = bulbs[i % 5]; g.beginPath(); g.ellipse(X(u), Y(v) + R(0.02), R(0.014), R(0.022), 0, 0, 7); g.fill();
    }
    // hills
    g.fillStyle = '#C9D6E2'; g.beginPath(); g.moveTo(0, Y(0.62)); g.quadraticCurveTo(X(0.3), Y(0.5), X(0.62), Y(0.6)); g.quadraticCurveTo(X(0.85), Y(0.66), w, Y(0.56)); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#F8F5EF'; g.beginPath(); g.moveTo(0, Y(0.72)); g.quadraticCurveTo(X(0.5), Y(0.62), w, Y(0.74)); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    // distant trees
    const tree = (u, v, s, c) => { g.fillStyle = c; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(X(u), Y(v) - R(s * (1 - k * 0.28))); g.lineTo(X(u) - R(s * 0.32 * (1 + k * 0.25)), Y(v) - R(s * (0.45 - k * 0.22))); g.lineTo(X(u) + R(s * 0.32 * (1 + k * 0.25)), Y(v) - R(s * (0.45 - k * 0.22))); g.fill(); } g.fillStyle = '#7E4E31'; g.fillRect(X(u) - R(s * 0.05), Y(v) - R(s * 0.06), R(s * 0.1), R(s * 0.08)); };
    tree(0.06, 0.64, 0.2, '#2F7A5B'); tree(0.16, 0.6, 0.14, '#215C44'); tree(0.92, 0.6, 0.17, '#2F7A5B'); tree(0.67, 0.6, 0.12, '#215C44');
    // cabin
    const cx = X(0.42), cy = Y(0.66), cw = R(0.3), ch = R(0.2);
    g.fillStyle = '#A86E47'; g.fillRect(cx - cw / 2, cy - ch, cw, ch);
    g.fillStyle = '#7E4E31'; for (let k = 1; k < 5; k++) g.fillRect(cx - cw / 2, cy - ch + (k * ch) / 5, cw, R(0.006));
    g.fillStyle = '#5E3A26'; g.fillRect(cx + cw * 0.18, cy - ch * 1.35, cw * 0.12, ch * 0.4);
    g.fillStyle = '#C63F38'; g.beginPath(); g.moveTo(cx - cw * 0.62, cy - ch); g.lineTo(cx, cy - ch * 1.75); g.lineTo(cx + cw * 0.62, cy - ch); g.fill();
    g.fillStyle = '#F8F5EF'; g.beginPath(); g.moveTo(cx - cw * 0.62, cy - ch); g.lineTo(cx, cy - ch * 1.75); g.lineTo(cx + cw * 0.62, cy - ch); g.lineTo(cx + cw * 0.5, cy - ch * 1.08); g.lineTo(cx, cy - ch * 1.6); g.lineTo(cx - cw * 0.5, cy - ch * 1.08); g.fill();
    g.fillStyle = '#FFC65A'; g.fillRect(cx - cw * 0.36, cy - ch * 0.72, cw * 0.2, ch * 0.32); g.fillRect(cx + cw * 0.14, cy - ch * 0.72, cw * 0.2, ch * 0.32);
    g.fillStyle = '#5E3A26'; g.fillRect(cx - cw * 0.08, cy - ch * 0.55, cw * 0.16, ch * 0.55);
    g.fillStyle = '#FFF8EE'; g.globalAlpha = 0.6; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(cx + cw * 0.24 + R(0.02 * k), cy - ch * 1.45 - R(0.05 * k), R(0.02 + 0.008 * k), 0, 7); g.fill(); } g.globalAlpha = 1;
    // big tree with baubles (left)
    const tx = X(0.2), ty = Y(0.92), ts = R(0.42);
    tree(0.2, 0.92, 0.42, '#2F7A5B');
    for (let k = 0; k < 9; k++) { g.fillStyle = bulbs[k % 5]; g.beginPath(); const a = rnd(); const lv = 0.2 + rnd() * 0.6; g.arc(tx + (a - 0.5) * ts * 0.5 * (1 - lv * 0.6), ty - ts * lv, R(0.016), 0, 7); g.fill(); }
    g.fillStyle = '#E9B44C'; g.beginPath(); for (let k = 0; k < 10; k++) { const ang = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? R(0.018) : R(0.042); g.lineTo(tx + Math.cos(ang) * rr, ty - ts - R(0.01) + Math.sin(ang) * rr); } g.fill();
    // snowman (centre)
    const sx = X(0.6), sy = Y(0.9);
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(sx, sy - R(0.06), R(0.075), 0, 7); g.arc(sx, sy - R(0.17), R(0.055), 0, 7); g.fill();
    g.fillStyle = '#3B2A2F'; g.fillRect(sx - R(0.045), sy - R(0.235), R(0.09), R(0.012)); g.fillRect(sx - R(0.03), sy - R(0.3), R(0.06), R(0.065));
    g.fillStyle = '#F28C38'; g.beginPath(); g.moveTo(sx, sy - R(0.17)); g.lineTo(sx + R(0.05), sy - R(0.162)); g.lineTo(sx, sy - R(0.155)); g.fill();
    g.fillStyle = '#C63F38'; g.fillRect(sx - R(0.05), sy - R(0.125), R(0.1), R(0.018));
    // present (right)
    const px = X(0.84), py = Y(0.95), pw = R(0.22), ph = R(0.17);
    g.fillStyle = '#C63F38'; g.fillRect(px - pw / 2, py - ph, pw, ph);
    g.fillStyle = '#E26A5E'; g.fillRect(px - pw * 0.56, py - ph - R(0.04), pw * 1.12, R(0.05));
    g.fillStyle = '#E9B44C'; g.fillRect(px - R(0.016), py - ph - R(0.04), R(0.032), ph + R(0.04));
    g.beginPath(); g.ellipse(px - R(0.04), py - ph - R(0.06), R(0.04), R(0.025), -0.5, 0, 7); g.ellipse(px + R(0.04), py - ph - R(0.06), R(0.04), R(0.025), 0.5, 0, 7); g.fill();
    // falling snow
    g.fillStyle = '#FFFFFF';
    for (let i = 0; i < 90; i++) { g.globalAlpha = 0.5 + rnd() * 0.5; g.beginPath(); g.arc(X(rnd()), Y(rnd()), R(0.004 + rnd() * 0.007), 0, 7); g.fill(); }
    g.globalAlpha = 1;
    return { src: cv.toDataURL('image/jpeg', 0.9), width: w, height: h };
  }

  // ---------- helpers ----------
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  function musicButton(on, extra) {
    return `<button class="icon-btn music${extra ? ' ' + extra : ''}" type="button" aria-label="Music" aria-pressed="${on}">${on ? ASSETS.icons.musicOn : ASSETS.icons.musicOff}</button>`;
  }
  function wireMusic(scope) {
    scope.addEventListener('click', (e) => {
      const b = e.target.closest('.music');
      if (!b) return;
      const on = b.getAttribute('aria-pressed') !== 'true';
      document.querySelectorAll('.music').forEach((m) => { m.setAttribute('aria-pressed', on); m.innerHTML = on ? ASSETS.icons.musicOn : ASSETS.icons.musicOff; });
      if (on && J && document.querySelector('.jig')) { J.showToast('♪ Now playing: Deck the Halls', 2500); return; }
      const t = document.querySelector('.screen > .toast');
      if (t && on) { t.textContent = '♪ Now playing: Deck the Halls'; t.classList.add('is-shown'); setTimeout(() => t.classList.remove('is-shown'), 2500); }
    });
  }

  function stageCentre() {
    return { x: innerWidth / 2, y: safe.top + 0.42 * (innerHeight - safe.top - safe.bottom) };
  }
  function makeGift(scale) {
    const g = el('div', 'stage-gift', `${ASSETS.giftBody}<div class="stage-lid">${ASSETS.giftLid}</div><span class="stage-lock">${ASSETS.icons.lock}</span>`);
    g.setAttribute('aria-hidden', 'true');
    placeGift(g, stageCentre(), scale);
    return g;
  }
  function placeGift(g, c, s) { Object.assign(g.style, { left: c.x - 36 + 'px', top: c.y - 32 + 'px', scale: s }); g.dataset.s = s; }

  // ---------- #room: F15 music toggle on the HUD and on the start card ----------
  function roomView() {
    const scr = el('div', 'screen');
    scr.style.setProperty('--safe-top', safe.top + 'px');
    scr.style.setProperty('--safe-bottom', safe.bottom + 'px');
    const music = P.music === 'on';
    if (P.state === 'start') {
      scr.innerHTML = ASSETS.roomUntidy + `<div class="card-layer"><section class="card start-card" aria-labelledby="start-title">
        ${ASSETS.icons.bow}${musicButton(music, 'music-card')}
        <p class="eyebrow">A christmas card for</p><h1 class="card-title" id="start-title">Merry Christmas, Anna!</h1>
        <p class="card-body">The party was lovely, but the living room is a mess. Put everything back in its place and your present will be waiting under the tree.</p>
        <div class="thumbs" aria-hidden="true">${ASSETS.thumbs}</div>
        <button class="btn btn-primary" type="button">Start tidying</button>
        <p class="caption">${P.jigsaw === '1' ? 'Takes about 5 minutes.' : 'Takes about 3 minutes.'}</p></section></div>`;
    } else {
      scr.innerHTML = ASSETS.roomMid + `<header class="hud">
        <button class="icon-btn" type="button" aria-label="Start over">${ASSETS.icons.restart}</button>
        <div class="counter" role="status"><span class="counter-row" aria-hidden="true">${ASSETS.icons.gift}<span class="counter-text"><b>3</b>&thinsp;/&thinsp;12</span></span><span class="counter-bar" aria-hidden="true"><i style="width:25%"></i></span><span class="sr-only">3 of 12 tidied</span></div>
        ${musicButton(music)}</header><p class="toast${music ? ' is-shown' : ''}" role="status">♪ Now playing: Deck the Halls</p>`;
    }
    document.body.append(scr);
    wireMusic(scr);
  }

  // ---------- #play: the live jigsaw ----------
  let J = null;
  async function playView() {
    const scr = el('div', 'screen');
    scr.style.setProperty('--safe-top', safe.top + 'px');
    scr.style.setProperty('--safe-bottom', safe.bottom + 'px');
    scr.innerHTML = ASSETS.roomDone;
    const stage = el('div', 'stage');
    const scrim = el('div', 'stage-scrim');
    stage.append(scrim);
    scr.append(stage);
    document.body.append(scr);
    wireMusic(scr);
    const gift = makeGift(2.25);
    stage.append(gift);
    const seed = P.seed != null ? +P.seed : (crypto.getRandomValues(new Uint32Array(1))[0]);
    window.__seed = seed;

    // the game starts this when the level starts (with the present fetch); here, when the page opens.
    // photo=fail: the image never loads. photo=slow: it is ready only 3 s after the gate. Either way the present opens at once.
    let photo = null;
    const ready = (async () => {
      if (P.photo === 'fail') throw new Error('photo failed');
      const raw = makePhoto(P.photo === 'slow' ? 'portrait' : P.photo || 'portrait');
      if (P.photo === 'slow') await sleep(3600);
      photo = await Jigsaw.prepareBitmap(raw, innerWidth, innerHeight, safe);
      window.__bitmap = photo;
      return photo;
    })().catch((e) => { window.__photoError = String(e); return null; });

    const start = (st) => startJigsaw(scr, stage, gift, photo, seed, st);
    if (!P.state || P.state === 'intro') return intro(scr, stage, gift, () => photo, start, ready);
    await ready;
    if (!photo) return;
    if (P.state === 'present') return start('present');
    start(P.state);
  }

  async function intro(scr, stage, gift, getPhoto, start, ready) {
    const lid = gift.querySelector('.stage-lid'), lock = gift.querySelector('.stage-lock');
    if (!frozen && !reduced) {
      // F7 steps 1 to 3 happened before (tap, fly, wiggle). From the gate:
      gift.animate([{ rotate: '0deg' }, { rotate: '-7deg' }, { rotate: '7deg' }, { rotate: '-5deg' }, { rotate: '4deg' }, { rotate: '-2deg' }, { rotate: '0deg' }], { duration: 600, easing: IN_OUT });
      await sleep(600);
    }
    // in the game the bitmap was prepared while they tidied (minutes); the preview opens at the gate, so it waits for it,
    // except with photo=slow, which shows the "not ready at the gate" case
    if (P.photo !== 'slow') await ready;
    // the gate: the jigsaw plays only if its bitmap is ready now. Failed or still loading: F7 goes on at once, silently.
    if (!getPhoto()) { window.__jigsawSkipped = true; console.info('[jigsaw] photo not ready at the gate: skipped'); return openPresent(stage, gift); }
    // gate: the lid hops and clunks shut, the lock badge pops on
    lock.style.opacity = 1;
    if (!frozen && !reduced) {
      lid.animate([{ translate: '0 0' }, { translate: '0 -6px', offset: 0.4 }, { translate: '0 0' }], { duration: 280, easing: SPRING });
      lock.animate([{ scale: 0 }, { scale: 1 }], { duration: 280, easing: SPRING, fill: 'both' });
      await sleep(280);
    }
    // puzzle card rises, the present moves up onto its top edge at 1.6x
    const layer = el('div', 'card-layer puzzle-layer');
    layer.innerHTML = `<section class="card puzzle-card" role="dialog" aria-modal="true" aria-labelledby="puzzle-title">
      <h1 class="card-title" id="puzzle-title" tabindex="-1">${T.oneMore}</h1>
      <p class="card-body">${T.puzzleBody}</p>
      <button class="btn btn-primary" type="button">${T.puzzleBtn}</button></section>`;
    stage.append(layer);
    const card = layer.querySelector('.card');
    if (reduced) { card.style.paddingTop = '32px'; gift.style.opacity = 0; } // reduced motion: no stage present (F7)
    const cr = card.getBoundingClientRect();
    const target = { x: innerWidth / 2, y: cr.top + 8 };
    const from = stageCentre();
    placeGift(gift, target, 1.6);
    gift.classList.add('is-on-card');
    if (!frozen) {
      const d = reduced ? 0 : 420;
      gift.animate([{ translate: `${from.x - target.x}px ${from.y - target.y}px`, scale: 2.25 }, { translate: '0 0', scale: 1.6 }], { duration: d, easing: EASE_OUT });
      card.animate([{ opacity: 0, translate: '0 24px' }, { opacity: 1, translate: '0 0' }], { duration: reduced ? 200 : 420, easing: EASE_OUT, fill: 'backwards' });
      await sleep(reduced ? 200 : 420);
      card.querySelector('.card-title').focus({ preventScroll: true });
    }
    if (frozen) return;
    layer.querySelector('.btn').addEventListener('click', async () => {
      card.animate([{ opacity: 1 }, { opacity: 0, translate: '0 16px' }], { duration: reduced ? 0 : 200, easing: EASE_IN, fill: 'forwards' });
      setTimeout(() => layer.remove(), reduced ? 0 : 200);
      start('live');
    }, { once: true });
  }

  function startJigsaw(scr, stage, gift, photo, seed, state) {
    const live = state === 'live';
    const jhost = el('div', 'jig-host');
    stage.append(jhost);
    J = Jigsaw.createJigsaw(jhost, {
      photo, mode: P.mode === 'easy' ? 'easy' : 'normal', seed, safe, reduced,
      solvedBefore: P.solvedBefore === '1' || state === 'help',
      ...(P.help ? { helpAfter: +P.help * 1000 } : {}),
      icons: { peek: ASSETS.icons.peek, piece: ASSETS.icons.piece, check: ASSETS.icons.check, sparkle: ASSETS.icons.sparkle },
      musicButton: musicButton(P.music === 'on'),
      onSolved: frozen ? () => {} : () => handOver(stage, gift),
    });
    window.__jig = J;
    gift.classList.remove('is-on-card');
    if (live) spill(gift);
    else gift.style.opacity = 0;
    if (state === 'start') J.showToast(T.hint, 600000);
    const edges = J.pieces.filter((p) => p.edge);
    if (['mid', 'drag', 'peek', 'help', 'solved', 'present'].includes(state)) {
      const list = state === 'solved' || state === 'present' ? J.pieces : edges.slice(0, edges.length - 3);
      for (const p of list) J.placeInstant(p);
      J.root.querySelectorAll('.counter').forEach((c) => c.getAnimations().forEach((a) => a.finish()));
    }
    if (state === 'drag') {
      const p = J.pieces.find((q) => !q.placed && !q.edge) || J.pieces.find((q) => !q.placed);
      const s = J.slotCentre(p);
      J.liftAt(p, s.x + 14, s.y + J.liftOffset() + 10);
      J.root.querySelector('.jig-board').classList.add('is-near');
    }
    if (state === 'peek') J.setPeek(true);
    if (state === 'help') J.showHelp();
    if (state === 'solved') {
      setTimeout(() => { document.getAnimations().forEach((a) => { a.pause(); a.currentTime = Math.min(950, a.effect.getComputedTiming().endTime); }); }, 260);
    }
    if (state === 'present') {
      jhost.style.opacity = 0;
      gift.style.opacity = 1;
      placeGift(gift, stageCentre(), 2.25);
      const lock = gift.querySelector('.stage-lock');
      lock.style.opacity = 1; lock.style.scale = 0.55;
      sparkleAround(stage, stageCentre(), true);
    }
  }

  // pieces spill out of the present into the tray
  function spill(gift) {
    const root = J.root;
    const gr = gift.getBoundingClientRect();
    const from = { x: gr.left + gr.width / 2, y: gr.top + gr.height / 2 };
    const board = root.querySelector('.jig-board').getBoundingClientRect();
    const to = { x: board.left + board.width / 2, y: board.top + board.height / 2 };
    const dur = reduced ? 0 : 420;
    gift.animate([{ translate: '0 0', opacity: 1 }, { translate: `${to.x - from.x}px ${to.y - from.y}px`, scale: 1, opacity: 0 }], { duration: dur, easing: EASE_IN, fill: 'forwards' });
    root.querySelector('.jig-frame').animate([{ opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }], { duration: reduced ? 200 : 280, delay: reduced ? 0 : 200, easing: EASE_OUT, fill: 'backwards' });
    root.querySelector('.jig-tray').animate([{ translate: '0 100%' }, { translate: '0 0' }], { duration: reduced ? 0 : 280, delay: reduced ? 0 : 300, easing: EASE_OUT, fill: 'backwards' });
    root.querySelector('.jig-hud').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: reduced ? 0 : 420, fill: 'backwards' });
    root.animate([{ backgroundColor: 'rgba(43,28,36,0)' }, { backgroundColor: 'rgba(43,28,36,0)' }], { duration: 1 });
    const focusFirst = () => root.querySelector('.jig-cell .piece')?.focus({ preventScroll: true });
    if (reduced) { J.showToast(T.hint, 4000); focusFirst(); return; }
    // each piece on screen flies from the board centre in the engine's drag layer (above the tray, never clipped),
    // then moves into its cell when it lands
    let n = 0;
    for (const p of J.pieces.slice().sort((a, b) => [...a.cell.parentNode.children].indexOf(a.cell) - [...b.cell.parentNode.children].indexOf(b.cell))) {
      if (p.cell.getBoundingClientRect().left > innerWidth) continue;
      J.flyIn(p, to, { delay: 420 + n * 18, rotate: (n % 2 ? 1 : -1) * (20 + (n * 37) % 60), duration: 360 });
      n++;
    }
    setTimeout(() => { J.showToast(T.hint, 4000); focusFirst(); }, 420 + n * 18 + 360);
  }

  function sparkleAround(stage, c, frozenFrame) {
    const spots = [[-70, -40, 22, 0], [72, -10, 18, 120], [0, 78, 16, 240]];
    for (const [dx, dy, s, delay] of spots) {
      const sp = el('span', 'jig-sparkle', ASSETS.icons.sparkle);
      Object.assign(sp.style, { left: c.x + dx - s / 2 + 'px', top: c.y + dy - s / 2 + 'px', width: s + 'px', height: s + 'px', zIndex: 9 });
      stage.append(sp);
      if (frozenFrame) continue;
      sp.animate([{ scale: 0.2, rotate: '-30deg', opacity: 0 }, { scale: 1, rotate: '0deg', opacity: 1, offset: 0.4 }, { scale: 0.9, opacity: 0 }], { duration: 520, delay, fill: 'both', easing: EASE_OUT });
    }
  }

  // solved + hold: the board folds into the present, the lock pops off, then F7 continues from P (lid pops)
  async function handOver(stage, gift) {
    const jroot = J.root;
    const board = jroot.querySelector('.jig-frame');
    const br = board.getBoundingClientRect();
    const c = stageCentre();
    const d = reduced ? 200 : 420;
    jroot.querySelector('.jig-hud').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    if (reduced) {
      jroot.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    } else {
      board.animate([{ translate: '0 0', scale: 1, opacity: 1 }, { translate: `${c.x - (br.left + br.width / 2)}px ${c.y - (br.top + br.height / 2)}px`, scale: 0.25, opacity: 0 }], { duration: d, easing: EASE_IN, fill: 'forwards' });
      jroot.animate([{ backgroundColor: 'rgba(43,28,36,.62)' }, { backgroundColor: 'rgba(43,28,36,.5)' }], { duration: d, fill: 'forwards' });
    }
    gift.getAnimations().forEach((a) => a.cancel());
    placeGift(gift, c, 2.25);
    gift.style.opacity = reduced ? 0 : 1;
    if (!reduced) gift.animate([{ scale: 1.8, opacity: 0 }, { scale: 2.25, opacity: 1 }], { duration: 280, delay: 140, easing: SPRING, fill: 'backwards' });
    await sleep(d);
    const lock = gift.querySelector('.stage-lock');
    lock.animate([{ scale: 1 }, { scale: 0 }], { duration: reduced ? 0 : 200, easing: EASE_IN, fill: 'forwards' });
    if (!reduced) sparkleAround(stage, c);
    await sleep(reduced ? 0 : 200);
    jroot.style.display = 'none';
    openPresent(stage, gift);
  }

  // stand-in for F7 from P: the lid pops and a placeholder card rises (the real game runs src/reveal.ts here)
  async function openPresent(stage, gift) {
    const lid = gift.querySelector('.stage-lid'), lock = gift.querySelector('.stage-lock');
    lock.style.opacity = 0;
    if (!reduced) {
      lid.animate([{ translate: '0 0', rotate: '0deg' }, { translate: '-26px -70px', rotate: '-28deg', offset: 0.7 }, { translate: '-34px -84px', rotate: '-34deg', opacity: 0 }], { duration: 420, easing: EASE_OUT, fill: 'forwards' });
      gift.animate([{ translate: '0 0', opacity: 1 }, { translate: '0 30px', opacity: 0 }], { duration: 300, delay: 260, easing: EASE_IN, fill: 'forwards' });
      await sleep(300);
    } else gift.style.opacity = 0;
    const layer = el('div', 'card-layer');
    layer.innerHTML = `<section class="card" role="dialog" aria-modal="true" aria-labelledby="f7-title">${ASSETS.icons.bow}
      <h1 class="card-title" id="f7-title">Your present</h1><p class="card-body">The F7 reveal continues here, from the moment the lid pops (P). See docs/design/reveal.md.</p>
      <button class="btn btn-primary" type="button">Replay this preview</button></section>`;
    stage.append(layer);
    layer.querySelector('.card').animate([{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1 }], { duration: reduced ? 200 : 520, easing: EASE_OUT, fill: 'backwards' });
    const title = layer.querySelector('.card-title');
    title.tabIndex = -1;
    title.focus({ preventScroll: true }); // after the hand-over, focus goes to the F7 card (F7 owns this in the game)
    layer.querySelector('.btn').addEventListener('click', () => location.reload());
    window.__revealed = true;
  }

  // ---------- gallery ----------
  function gallery() {
    document.body.classList.add('gallery');
    const sizes = [[360, 740, '0,0', '360×740'], [390, 844, '47,34', '390×844 · safe 47/34'], [430, 932, '59,34', '430×932 · safe 59/34'], [390, 664, '0,0', '390×664 Safari'], [375, 548, '0,0', '375×548 SE Safari']];
    const frames = [['intro', '1 · Transition in: "One more thing…"'], ['start', '2 · Start: pieces in the tray'], ['mid', '3 · Mid-solve (edges first)'], ['drag', '4 · A piece lifted near its slot'], ['peek', '5 · Peek'], ['help', '6 · "Solve it for me"'], ['solved', '7 · Solved'], ['present', '8 · Hand-over: lock pops, F7 continues']];
    const fr = (src, w, h, label) => `<figure><iframe src="${src}" width="${w}" height="${h}" loading="lazy" title="${label}"></iframe><figcaption>${label}</figcaption></figure>`;
    document.body.innerHTML = `<main class="g">
      <h1>F14 photo jigsaw + F15 music toggle</h1>
      <p>Spec: <code>docs/design/jigsaw.md</code> and style guide §14. Live, at your device size: <a href="#play">#play</a> (normal) · <a href="#play?mode=easy">#play?mode=easy</a> · <a href="#play?photo=landscape">landscape photo</a> · <a href="#play?photo=tall">9:16 photo</a> · <a href="#play?photo=fail">photo fails</a> · <a href="#play?photo=slow">photo not ready at the gate</a> · <a href="#play?state=start&help=5">help after 5 s</a>. Open in a new tab for the full flow from the gate. Reload for a new cut (or <code>&seed=7</code>).</p>
      <h2>Flow at 390×844 (normal, 3:4 photo, seed 7)</h2><div class="row">${frames.map(([s, l]) => fr(`#play?state=${s}&seed=7&safe=47,34`, 390, 844, l)).join('')}</div>
      <h2>Easy mode (12 pieces, ghost on the board)</h2><div class="row">${['start', 'mid', 'peek'].map((s) => fr(`#play?state=${s}&mode=easy&seed=7&safe=47,34`, 390, 844, s)).join('')}</div>
      <h2>Mid-solve at every size</h2><div class="row">${sizes.map(([w, h, sa, l]) => fr(`#play?state=mid&seed=7&safe=${sa}`, w, h, l)).join('')}</div>
      <h2>Photo shapes at 360×740 (start)</h2><div class="row">${['portrait', 'landscape', 'square', 'tall', 'wide', 'tiny'].map((ph) => fr(`#play?state=start&seed=7&photo=${ph}`, 360, 740, ph)).join('')}</div>
      <h2>F15 music toggle</h2><div class="row">${fr('#room?state=start', 360, 740, 'Start card at 360, music off')}${fr('#room?state=start&jigsaw=1', 390, 844, 'Start card, with a jigsaw')}${fr('#room?state=start&music=on', 390, 844, 'Start card, music on')}${fr('#room?state=hud', 390, 844, 'HUD, music off')}${fr('#room?state=hud&music=on', 390, 844, 'HUD, music on + now playing')}</div>
      <h2>Icons</h2><div class="icons">${['musicOff', 'musicOn', 'peek', 'piece'].map((k) => `<figure><span class="icon-btn">${ASSETS.icons[k]}</span><figcaption>${k}</figcaption></figure>`).join('')}</div>
    </main>`;
  }

  if (view === 'play') playView();
  else if (view === 'room') roomView();
  else gallery();
})();
