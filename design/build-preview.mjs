// Builds design/preview.html: one self-contained page (inline SVG + CSS).
// Run: node design/build-preview.mjs   (no dependencies)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, p), 'utf8');
const cfg = JSON.parse(read('targets.json'));
const byId = Object.fromEntries(cfg.items.map((i) => [i.id, i]));

function svgParts(path) {
  const src = read(path);
  const open = src.match(/<svg[^>]*>/)[0];
  const viewBox = open.match(/viewBox="([^"]+)"/)[1];
  const inner = src
    .slice(src.indexOf(open) + open.length, src.lastIndexOf('</svg>'))
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .trim();
  return { viewBox, inner, open };
}
// inline <svg> for HTML use (icons, bow); keeps viewBox, drops nothing else
const inlineSvg = (path, attrs = '') => {
  const { open, inner } = svgParts(path);
  return open.replace('<svg', `<svg ${attrs} aria-hidden="true" focusable="false"`) + inner + '</svg>';
};

const room = svgParts('assets/room.svg').inner;
const lit = svgParts('assets/room-lit.svg').inner;

function nested(path, x, y, w, h, cls = '') {
  const { viewBox, inner } = svgParts(path);
  return `<svg class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${viewBox}" overflow="visible">${inner}</svg>`;
}

function itemAt(it, box, { rot = 0, cls = '', scale = 1, badge = false } = {}) {
  const cx = box.x + it.width / 2, cy = box.y + it.height / 2;
  const t = `rotate(${rot} ${cx} ${cy})` + (scale !== 1 ? ` translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})` : '');
  // lock badge sits outside the desaturated art group so it keeps full colour
  const b = badge && it.lockBadge ? nested('assets/ui/badge-lock.svg', box.x + it.lockBadge.x, box.y + it.lockBadge.y, it.lockBadge.size, it.lockBadge.size, 'lock-badge') : '';
  return `<g class="item ${cls}" data-id="${it.id}" transform="${t}"><g class="art">${nested('assets/' + it.art.replace('assets/', ''), box.x, box.y, it.width, it.height)}</g>${b}</g>`;
}

function sparkle(x, y, s, delay = 0) {
  return `<g class="sparkle" style="animation-delay:${delay}ms">${nested('assets/ui/sparkle.svg', x - s / 2, y - s / 2, s, s)}</g>`;
}
// The three sparkles of a correct drop, relative to the target box (style guide section 9)
const sparklesFor = (id) => {
  const { x, y, width: w, height: h } = byId[id].target;
  return [[x - 2, y + 0.25 * h, 16, 0], [x + w + 2, y + 0.45 * h, 13, 120], [x + 0.6 * w, y + h + 4, 11, 240]];
};

/**
 * state: { placed: [ids], progress, drag: {id,x,y}, sparkles: [[x,y,s,delay]] }
 */
function scene(state) {
  const placed = new Set(state.placed || []);
  const p = state.progress ?? placed.size / cfg.items.length;
  const dragging = state.drag ? byId[state.drag.id] : null;
  const allOthersDone = cfg.items.every((i) => i.group === 'present' || placed.has(i.id));
  const out = [];
  out.push(`<svg class="scene" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Living room">`);
  out.push(room);
  out.push(`<rect class="dim" x="-400" y="-400" width="1190" height="1644" fill="#5B4A6E" opacity="${(0.28 * (1 - p)).toFixed(3)}"/>`);
  out.push(`<g class="lit" opacity="${p.toFixed(3)}">${lit}</g>`);
  // ghosts for free spots
  for (const it of cfg.items) {
    if (placed.has(it.id) || !it.ghost) continue; // F12: items new in v2 have no ghost (normal mode uses the hint ring)
    const active = dragging && dragging.group === it.group;
    const t = it.target;
    out.push(`<g class="ghost${active ? ' is-active' : ''}">${nested(it.ghost, t.x, t.y, t.width, t.height)}</g>`);
  }
  for (const it of cfg.items) if (placed.has(it.id)) out.push(itemAt(it, it.target, { cls: 'is-placed' }));
  for (const it of cfg.items) {
    if (placed.has(it.id) || (dragging && dragging.id === it.id)) continue;
    const locked = it.locked && !allOthersDone;
    out.push(itemAt(it, it.start, { rot: it.start.rotation, cls: locked ? 'is-locked' : 'is-loose', badge: locked }));
  }
  if (dragging) {
    out.push(itemAt(dragging, { x: state.drag.x, y: state.drag.y }, { cls: 'is-lifted', scale: 1.12 }));
    out.push(`<circle class="touch" cx="${state.drag.x + dragging.width / 2}" cy="${state.drag.y + dragging.height / 2 + 34}" r="20"/>`);
  }
  for (const [x, y, s, d] of state.sparkles || []) out.push(sparkle(x, y, s, d));
  out.push('</svg>');
  return out.join('\n');
}

const icon = {
  restart: inlineSvg('assets/ui/icon-restart.svg', 'width="24" height="24"'),
  soundOn: inlineSvg('assets/ui/icon-sound-on.svg', 'width="24" height="24"'),
  soundOff: inlineSvg('assets/ui/icon-sound-off.svg', 'width="24" height="24"'),
  gift: inlineSvg('assets/ui/icon-gift.svg', 'width="24" height="24"'),
  check: inlineSvg('assets/ui/icon-check.svg', 'width="24" height="24"'),
  bow: inlineSvg('assets/ui/card-bow.svg', 'class="card-bow" width="120" height="64"'),
  lock: inlineSvg('assets/ui/badge-lock.svg', 'width="24" height="24"'),
  phone: inlineSvg('assets/ui/icon-phone-upright.svg', 'width="32" height="32"'),
};
// "Tap to open": HTML overlay in CSS px, anchored at targets.json gift-final.bubble (room units = CSS px in these 390x844 frames)
const bubbleAt = (a) => `<button class="bubble" type="button" style="left:${a.x}px;top:${a.y}px">Tap to open</button>`;

function hud(n, total, { sound = true, done = false } = {}) {
  const pct = Math.round((n / total) * 100);
  return `<header class="hud">
    <button class="icon-btn" type="button" aria-label="Start over"${n === 0 ? ' disabled' : ''}>${icon.restart}</button>
    <div class="counter${done ? ' is-done' : ''}" role="status" aria-label="${n} of ${total} tidied">
      <span class="counter-row">${done ? icon.check : icon.gift}<span class="counter-text">${done ? 'All tidy!' : `<b>${n}</b>&thinsp;/&thinsp;${total}`}</span></span>
      <span class="counter-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
    </div>
    <button class="icon-btn" type="button" aria-label="${sound ? 'Mute sound' : 'Turn sound on'}" aria-pressed="${!sound}">${sound ? icon.soundOn : icon.soundOff}</button>
  </header>`;
}

const ALL = cfg.items.map((i) => i.id);
const OTHERS = ALL.filter((id) => id !== 'gift-final');
const itemThumb = (id, h = 28) => {
  const it = byId[id];
  return inlineSvg(it.art, `width="${(it.width * h) / it.height}" height="${h}"`);
};

const screens = {
  play: `<div class="screen">
    ${scene({ placed: ['bauble-red', 'book-red', 'stocking-red'], drag: { id: 'book-green', x: 176, y: 232 }, sparkles: sparklesFor('stocking-red') })}
    ${hud(3, 12, { sound: true })}
  </div>`,
  hint: `<div class="screen">
    ${scene({ placed: [], progress: 0 })}
    ${hud(0, 12, { sound: false })}
    <p class="toast" role="status">Put everything back where it belongs</p>
  </div>`,
  done: `<div class="screen">
    ${scene({ placed: ALL, progress: 1, sparkles: sparklesFor('gift-final') })}
    ${hud(12, 12, { done: true })}
    ${bubbleAt(byId['gift-final'].bubble)}
  </div>`,
  start: `<div class="screen">
    ${scene({ placed: [], progress: 0 })}
    <div class="scrim"></div>
    <div class="card-layer"><section class="card start-card" aria-labelledby="start-title">
      ${icon.bow}
      <p class="eyebrow">A christmas card for</p>
      <h1 id="start-title" class="card-title">Merry Christmas, Anna!</h1>
      <p class="card-body">The party was lovely, but the living room is a mess. Put everything back in its place and your present will be waiting under the tree.</p>
      <div class="thumbs" aria-hidden="true">${['bauble-red', 'book-green', 'mug-cocoa', 'stocking-red', 'gift-small'].map((id) => itemThumb(id)).join('')}</div>
      <button class="btn btn-primary" type="button">Start tidying</button>
      <p class="caption">Takes about 2 minutes. Sound is optional.</p>
    </section></div>
  </div>`,
  reveal: `<div class="screen">
    ${scene({ placed: ALL, progress: 1 })}
    <div class="scrim scrim-snow"></div>
    <div class="card-layer"><section class="card reveal-card" aria-labelledby="reveal-title">
      ${icon.bow}
      <p class="eyebrow">You tidied it all. Here it is:</p>
      <h1 id="reveal-title" class="card-title display">Your present</h1>
      <figure class="photo">
        <div class="photo-placeholder">${itemThumb('gift-final', 64)}<span>Photo of the present</span></div>
      </figure>
      <p class="card-body message">Two tickets for the Christmas market on Saturday. Hot chocolate is on me!</p>
      <p class="signature">With love, Florian</p>
      <button class="btn btn-secondary" type="button">${icon.restart}<span>Play again</span></button>
    </section></div>
  </div>`,
};

// ---------- style sheet section ----------
const palette = [
  ['ink', '#3B2A2F', 'Outlines, text'], ['ink-soft', '#6B565A', 'Secondary text'], ['cream', '#FFF8EE', 'Cards, cuffs (neutral)'], ['cream-deep', '#E7D7C1', 'Shade of cream objects'], ['oat', '#EBDCC2', 'Wall'], ['oat-deeper', '#CDB28A', 'Top band, 2nd btn edge'],
  ['berry-light', '#E26A5E', 'Red light, lids'], ['berry', '#C63F38', 'Primary action'], ['berry-deep', '#9E2F2C', 'Red shade'],
  ['pine-light', '#4C9A75', 'Green light'], ['pine', '#2F7A5B', 'Tree, green items'], ['pine-deep', '#215C44', 'Green shade'],
  ['gold-light', '#F6D78A', 'Active ghost'], ['gold', '#E9B44C', 'Ribbons, progress'], ['gold-deep', '#C28A2A', 'Focus ring'],
  ['frost-light', '#BFDCEC', 'Sky'], ['frost', '#7FB0CF', 'Blue items'], ['frost-deep', '#4F84A6', 'Blue shade'],
  ['wood', '#A86E47', 'Furniture'], ['floor', '#C79061', 'Floor'], ['stone', '#E7D7C1', 'Fireplace'], ['rug', '#E8D3AF', 'Rug'], ['flame', '#FFC65A', 'Fire, lights'], ['glow', '#FFF1C4', 'Bulb glow (lit layer)'], ['dusk', '#5B4A6E', 'Dim overlay (multiply, .28)'],
];
const swatches = palette.map(([n, h, u]) => `<div class="swatch"><span class="chip" style="background:${h}"></span><b>${n}</b><code>${h}</code><small>${u}</small></div>`).join('');
const types = [
  ['display', '32 / 36 · 600', 'Your present', 'font-size:32px;line-height:36px;font-weight:600'],
  ['title', '26 / 30 · 600', 'Merry Christmas, Anna!', 'font-size:26px;line-height:30px;font-weight:600'],
  ['counter', '20 / 24 · 600', '3 / 12', 'font-size:20px;line-height:24px;font-weight:600'],
  ['button', '18 / 24 · 600', 'Start tidying', 'font-size:18px;line-height:24px;font-weight:600'],
  ['body', '17 / 24 · 400', 'Put everything back in its place.', 'font-size:17px;line-height:24px;font-weight:400'],
  ['label', '15 / 20 · 500', 'Tap to open', 'font-size:15px;line-height:20px;font-weight:500'],
  ['caption', '13 / 18 · 500', 'Takes about 2 minutes.', 'font-size:13px;line-height:18px;font-weight:500'],
];
const typeRows = types.map(([n, m, s, st]) => `<div class="type-row"><div class="type-meta"><b>${n}</b><small>${m}</small></div><div style="${st}">${s}</div></div>`).join('');
const itemCards = cfg.items.map((it) => `<div class="item-card"><div class="item-art">${inlineSvg(it.art, `width="${it.width * 1.5}" height="${it.height * 1.5}"`)}</div><b>${it.id}</b><small>${it.width}×${it.height} · ${it.target.spot}</small></div>`).join('');
const ghostCards = ['bauble', 'book', 'mug', 'stocking', 'gift-small', 'gift-final'].map((g) => {
  const p = `assets/targets/ghost-${g}.svg`;
  const [, , w, h] = svgParts(p).viewBox.split(' ').map(Number);
  return `<div class="ghost-pair"><span class="ghost-demo">${inlineSvg(p, `width="${w * 1.5}" height="${h * 1.5}"`)}</span><span class="ghost-demo is-active">${inlineSvg(p, `width="${w * 1.5}" height="${h * 1.5}"`)}</span><small>${g}</small></div>`;
}).join('');
const spacing = [4, 8, 12, 16, 20, 24, 32, 40, 48].map((s, i) => `<div class="space-row"><code>--s-${[1, 2, 3, 4, 5, 6, 8, 10, 12][i]}</code><span style="width:${s}px"></span><small>${s}px</small></div>`).join('');
const radii = [['sm', 8], ['md', 12], ['lg', 20], ['xl', 28], ['pill', 999]].map(([n, r]) => `<div class="radius-demo"><span style="border-radius:${r}px"></span><small>${n} · ${r === 999 ? '999' : r}</small></div>`).join('');

const tokens = read('tokens.css').replace(/@import url\([^)]*\);/, '');

const css = `
${tokens}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:var(--font);color:var(--c-ink);background:#EFE4D2;}
button{font:inherit;color:inherit}
/* ---------- page chrome (preview only) ---------- */
.page{max-width:1760px;margin:0 auto;padding:var(--s-8) var(--s-4) var(--s-12)}
.page-head{max-width:820px;margin:0 auto var(--s-8);text-align:center}
.page-head h1{font-size:32px;line-height:36px;font-weight:600;margin:0 0 var(--s-2)}
.page-head p{margin:0;color:var(--c-ink-soft);font-size:var(--fs-body);line-height:var(--lh-body)}
.page-head a{color:var(--c-berry-deep);font-weight:500}
.frames{display:flex;flex-wrap:wrap;gap:var(--s-8) var(--s-6);justify-content:center}
.frame{display:flex;flex-direction:column;align-items:center;gap:var(--s-3)}
.frame h2{margin:0;font-size:var(--fs-label);line-height:var(--lh-label);font-weight:600;color:var(--c-ink-soft);text-transform:uppercase;letter-spacing:.06em}
.phone-slot{width:calc(390px * var(--k,1));height:calc(844px * var(--k,1))}
.phone{width:390px;height:844px;transform:scale(var(--k,1));transform-origin:0 0;border-radius:44px;overflow:hidden;position:relative;
  box-shadow:0 0 0 8px #2B1F24,0 24px 60px rgba(43,31,36,.35);--safe-top:47px;--safe-bottom:34px;--vh:8.44px;--header-zone:calc(var(--safe-top) + 60px);isolation:isolate}
.phone::before{content:"9:41";position:absolute;z-index:20;top:14px;left:42px;font-weight:600;font-size:16px;color:var(--c-ink)}
.phone::after{content:"";position:absolute;z-index:20;bottom:8px;left:50%;width:134px;height:5px;margin-left:-67px;border-radius:3px;background:var(--c-ink)}
.island{position:absolute;z-index:20;top:11px;left:50%;width:120px;height:34px;margin-left:-60px;border-radius:20px;background:#120c0f}

/* ---------- game screen (this is what the builder implements) ---------- */
.screen{position:absolute;inset:0;overflow:hidden;background:var(--c-oat);touch-action:none;user-select:none;-webkit-user-select:none}
.scene{position:absolute;inset:0;width:100%;height:100%;display:block}
.scene .dim{mix-blend-mode:multiply}
.scene .item.is-locked .art{filter:saturate(var(--lock-saturate))}
.scene .item.is-lifted{filter:var(--shadow-item-lift)}
.scene .item.is-loose,.scene .item.is-placed{filter:var(--shadow-item-rest)}
.scene .ghost.is-active svg g{stroke:var(--c-gold-deep);stroke-opacity:1;fill:var(--c-gold-light);fill-opacity:.7;stroke-dasharray:none;stroke-width:2.5}
.scene .ghost.is-active{animation:ghost-pulse 1.1s var(--ease-in-out) infinite alternate;transform-box:fill-box;transform-origin:center}
.scene .touch{fill:rgba(255,248,238,.35);stroke:rgba(255,248,238,.9);stroke-width:2}
.scene .sparkle{transform-box:fill-box;transform-origin:center;animation:sparkle var(--dur-sparkle) var(--ease-out) both}
@keyframes ghost-pulse{to{transform:scale(1.06)}}
@keyframes sparkle{from{transform:scale(.2) rotate(-30deg);opacity:0}60%{opacity:1}to{transform:scale(1) rotate(0)}}

.hud{position:absolute;z-index:5;top:0;left:0;right:0;display:flex;align-items:center;justify-content:space-between;gap:var(--s-3);
  padding:calc(var(--safe-top) + var(--s-3)) calc(var(--safe-right) + var(--s-4)) 0 calc(var(--safe-left) + var(--s-4))}
.icon-btn{width:var(--tap-min);height:var(--tap-min);flex:none;display:grid;place-items:center;border:0;padding:0;border-radius:var(--r-pill);
  background:var(--c-cream);box-shadow:var(--shadow-chip);cursor:pointer;transition:transform var(--dur-press) var(--ease-out),box-shadow var(--dur-press)}
.icon-btn:active,.icon-btn.is-pressed{transform:translateY(2px) scale(.96);box-shadow:0 1px 0 rgba(59,42,47,.16)}
.icon-btn:focus-visible,.btn:focus-visible{outline:none;box-shadow:var(--focus-ring)}
.icon-btn:disabled{opacity:.5;cursor:default}
.counter{position:relative;height:var(--hud-height);min-width:136px;padding:var(--s-2) var(--s-4);display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:var(--s-1);
  border-radius:var(--r-pill);background:var(--c-cream);box-shadow:var(--shadow-chip);font-size:var(--fs-counter);line-height:var(--lh-counter);font-weight:var(--fw-semibold);font-variant-numeric:tabular-nums}
.counter-row{height:24px;display:flex;align-items:center;justify-content:center;gap:var(--s-2)}
.counter-text b{font-weight:var(--fw-semibold);color:var(--c-berry)}
.counter-bar{display:block;height:4px;border-radius:2px;background:var(--c-oat);overflow:hidden}
.counter-bar i{display:block;height:100%;border-radius:2px;background:var(--c-gold);transition:width var(--dur-brighten) var(--ease-in-out)}
.counter.is-bump{animation:bump var(--dur-bump) var(--ease-spring)}
.counter.is-done{background:var(--c-gold-light)}
.counter.is-done .counter-bar{background:rgba(255,248,238,.7)}
@keyframes bump{40%{transform:scale(1.12)}}

.toast{position:absolute;z-index:5;left:50%;bottom:calc(var(--safe-bottom) + var(--s-4));transform:translateX(-50%);margin:0;max-width:calc(100% - 2 * var(--s-6));pointer-events:none;
  padding:var(--s-3) var(--s-5);border-radius:var(--r-pill);background:var(--c-cream);box-shadow:var(--shadow-chip);
  font-size:var(--fs-label);line-height:var(--lh-label);font-weight:var(--fw-medium);text-align:center;width:max-content;text-wrap:balance}

.scrim{position:absolute;inset:0;z-index:6;background:var(--c-scrim)}
.scrim-snow{background:
  radial-gradient(circle at 12% 18%,rgba(255,248,238,.9) 0 2px,transparent 3px),
  radial-gradient(circle at 78% 9%,rgba(255,248,238,.8) 0 2.5px,transparent 3.5px),
  radial-gradient(circle at 88% 64%,rgba(255,248,238,.8) 0 2px,transparent 3px),
  radial-gradient(circle at 8% 82%,rgba(255,248,238,.8) 0 3px,transparent 4px),
  radial-gradient(circle at 46% 94%,rgba(255,248,238,.7) 0 2px,transparent 3px),
  radial-gradient(circle at 64% 4%,rgba(255,248,238,.7) 0 2px,transparent 3px),
  var(--c-scrim)}
/* card layer: centres the card between the safe areas, leaves room for the bow */
.card-layer{position:absolute;inset:0;z-index:7;display:flex;align-items:center;justify-content:center;
  padding:calc(var(--safe-top) + var(--s-4) + var(--bow-overhang)) var(--s-6) calc(var(--safe-bottom) + var(--s-4))}
.card{position:relative;width:100%;max-width:var(--card-max);max-height:100%;display:flex;flex-direction:column;
  background:var(--c-cream);border-radius:var(--r-xl);box-shadow:var(--shadow-card);padding:var(--s-10) var(--s-6) var(--s-6);text-align:center;
  border:2px solid var(--c-ink)}
.card > *{flex:none}
.card-bow{position:absolute;left:50%;top:calc(-1 * var(--bow-overhang));margin-left:-60px}
.eyebrow{margin:0 0 var(--s-1);font-size:var(--fs-caption);line-height:var(--lh-caption);font-weight:var(--fw-medium);color:var(--c-ink-soft);text-transform:uppercase;letter-spacing:.08em}
.card-title{margin:0 0 var(--s-3);font-size:var(--fs-title);line-height:var(--lh-title);font-weight:var(--fw-semibold)}
.card-title.display{font-size:var(--fs-display);line-height:var(--lh-display)}
.card-body{margin:0 0 var(--s-5);font-size:var(--fs-body);line-height:var(--lh-body);color:var(--c-ink)}
.thumbs{display:flex;justify-content:center;align-items:flex-end;gap:var(--s-3);margin:0 0 var(--s-6);padding:var(--s-3) var(--s-4);background:var(--c-oat);border-radius:var(--r-lg)}
.caption{margin:var(--s-3) 0 0;font-size:var(--fs-caption);line-height:var(--lh-caption);color:var(--c-ink-soft);font-weight:var(--fw-medium)}
.btn{width:100%;height:var(--btn-height);display:flex;align-items:center;justify-content:center;gap:var(--s-2);border:2px solid var(--c-ink);border-radius:var(--r-pill);
  font-size:var(--fs-button);line-height:var(--lh-button);font-weight:var(--fw-semibold);cursor:pointer;
  transition:transform var(--dur-press) var(--ease-out),box-shadow var(--dur-press) var(--ease-out)}
.btn-primary{background:var(--c-berry);color:var(--c-cream);box-shadow:var(--shadow-btn-primary)}
.btn-primary:active,.btn-primary.is-pressed{transform:translateY(3px);box-shadow:var(--shadow-btn-primary-pressed)}
.btn-secondary{background:var(--c-cream);color:var(--c-ink);box-shadow:var(--shadow-btn-secondary)}
.btn-secondary:active,.btn-secondary.is-pressed{transform:translateY(3px);box-shadow:var(--shadow-btn-secondary-pressed)}
.btn:disabled{opacity:.5;cursor:default;transform:none}
.btn.is-focus{box-shadow:var(--shadow-btn-primary),var(--focus-ring)}
.btn-secondary.is-focus{box-shadow:var(--shadow-btn-secondary),var(--focus-ring)}
.photo{margin:0 0 var(--s-4);aspect-ratio:4/3;max-height:calc(38 * var(--vh));border-radius:var(--r-lg);overflow:hidden;border:2px solid var(--c-ink);background:var(--c-frost-light)}
.photo img{width:100%;height:100%;object-fit:cover;display:block}
.photo-placeholder{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:var(--s-2);font-size:var(--fs-caption);line-height:var(--lh-caption);font-weight:var(--fw-medium);color:var(--c-frost-deep)}
.card > .photo{flex:0 3 auto;min-height:96px}  /* the photo gives up height first */
.card > .message{flex:0 1 auto;min-height:calc(2 * var(--lh-body));overflow-y:auto;overscroll-behavior:contain;margin-bottom:var(--s-2)}
/* "Tap to open" bubble: HTML overlay, CSS px. left/top = the tail tip (from targets.json bubble anchor) */
.bubble{position:absolute;z-index:5;height:var(--bubble-height);padding:0 var(--s-4);transform:translate(calc(-50% - var(--s-2)),calc(-100% - 8px));
  border:2px solid var(--c-ink);border-radius:var(--r-pill);background:var(--c-cream);box-shadow:var(--shadow-chip);cursor:pointer;white-space:nowrap;
  font-size:var(--fs-label);line-height:var(--lh-label);font-weight:var(--fw-semibold);color:var(--c-ink);animation:bubble-in var(--dur-settle) var(--ease-spring) both}
.bubble::before{content:"";position:absolute;left:calc(50% + var(--s-2) - 7px);bottom:-8px;width:14px;height:14px;background:var(--c-cream);
  border:2px solid var(--c-ink);border-top:0;border-left:0;border-bottom-right-radius:3px;transform:translateY(-1px) rotate(45deg);transform-origin:center}
.bubble::after{content:"";position:absolute;inset:-6px -6px -14px}  /* tap area: 44 px tall pill hit box (border box 36 + 2 x 4) plus the tail */
.bubble:focus-visible{outline:none;box-shadow:var(--focus-ring)}
@keyframes bubble-in{from{transform:translate(calc(-50% - var(--s-2)),calc(-100% - 8px)) scale(.8);opacity:0}}
/* restart: armed after the first tap (second tap within 3 s starts over) */
.icon-btn.is-armed{background:var(--c-berry);color:var(--c-cream)}
.icon-btn.is-armed svg{stroke:var(--c-cream)}
/* landscape note */
.turn-note{display:flex;flex-direction:column;align-items:center;gap:var(--s-3);padding:var(--s-5) var(--s-6);background:var(--c-cream);border:2px solid var(--c-ink);
  border-radius:var(--r-lg);box-shadow:var(--shadow-card);font-size:var(--fs-body);line-height:var(--lh-body);font-weight:var(--fw-medium);text-align:center}
.landscape-demo{position:relative;width:420px;max-width:100%;height:194px;border-radius:24px;overflow:hidden;background:linear-gradient(var(--c-scrim),var(--c-scrim)),var(--c-oat);display:grid;place-items:center;
  box-shadow:0 0 0 6px #2B1F24}
.signature{margin:0 0 var(--s-5);font-size:var(--fs-body);line-height:var(--lh-body);font-weight:var(--fw-medium);color:var(--c-pine-deep)}

/* ---------- style sheet (preview only) ---------- */
.sheet{max-width:1100px;margin:var(--s-12) auto 0;display:grid;gap:var(--s-6)}
.panel{background:var(--c-cream);border:2px solid var(--c-ink);border-radius:var(--r-xl);padding:var(--s-6);box-shadow:var(--shadow-chip)}
.panel h2{margin:0 0 var(--s-4);font-size:var(--fs-title);line-height:var(--lh-title);font-weight:600}
.panel h3{margin:var(--s-6) 0 var(--s-3);font-size:var(--fs-label);line-height:var(--lh-label);font-weight:600;color:var(--c-ink-soft);text-transform:uppercase;letter-spacing:.06em}
.swatches{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:var(--s-4)}
.swatch{display:grid;grid-template-columns:40px 1fr;column-gap:var(--s-3);align-items:center;font-size:var(--fs-caption);line-height:var(--lh-caption)}
.swatch .chip{grid-row:span 3;width:40px;height:40px;border-radius:var(--r-md);border:2px solid var(--c-ink)}
.swatch code{font-size:12px;color:var(--c-ink-soft)}
.swatch small{color:var(--c-ink-soft);font-size:12px;line-height:16px}
.type-row{display:grid;grid-template-columns:120px 1fr;gap:var(--s-4);align-items:baseline;padding:var(--s-3) 0;border-top:1px solid var(--c-oat)}
.type-row:first-of-type{border-top:0}
.type-meta{display:flex;flex-direction:column;font-size:var(--fs-caption);line-height:var(--lh-caption)}
.type-meta small{color:var(--c-ink-soft)}
.items-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:var(--s-4)}
.item-card{display:flex;flex-direction:column;align-items:center;gap:var(--s-1);padding:var(--s-4) var(--s-2) var(--s-3);background:var(--c-oat);border-radius:var(--r-lg);text-align:center;font-size:var(--fs-caption);line-height:var(--lh-caption)}
.item-art{height:100px;display:flex;align-items:flex-end;justify-content:center;margin-bottom:var(--s-2)}
.item-card small{color:var(--c-ink-soft)}
.ghosts{display:flex;flex-wrap:wrap;gap:var(--s-4)}
.ghost-pair{display:flex;flex-direction:column;align-items:center;gap:var(--s-2);padding:var(--s-3);background:var(--c-wood-dark);border-radius:var(--r-lg);color:var(--c-cream);font-size:var(--fs-caption)}
.ghost-pair > span{display:flex;gap:var(--s-2)}
.ghost-demo{display:inline-flex;padding:var(--s-1)}
.ghost-demo.is-active svg g{stroke:var(--c-gold-deep);stroke-opacity:1;fill:var(--c-gold-light);fill-opacity:.7;stroke-dasharray:none;stroke-width:2.5}
.row{display:flex;flex-wrap:wrap;gap:var(--s-4);align-items:center}
.row .btn{width:220px}
.state{display:flex;flex-direction:column;align-items:center;gap:var(--s-2);font-size:var(--fs-caption);color:var(--c-ink-soft)}
.demo-bg{background:var(--c-oat);border-radius:var(--r-lg);padding:var(--s-5)}
.space-row{display:grid;grid-template-columns:64px auto 1fr;gap:var(--s-3);align-items:center;font-size:var(--fs-caption);margin-bottom:var(--s-1)}
.space-row span{height:12px;background:var(--c-berry);border-radius:3px}
.space-row small{color:var(--c-ink-soft)}
.radius-demo{display:flex;flex-direction:column;align-items:center;gap:var(--s-2);font-size:var(--fs-caption);color:var(--c-ink-soft)}
.radius-demo span{width:64px;height:48px;background:var(--c-frost-light);border:2px solid var(--c-ink)}
.two{display:grid;gap:var(--s-6);grid-template-columns:repeat(auto-fit,minmax(300px,1fr))}
.icons{display:flex;gap:var(--s-4);flex-wrap:wrap}
.icons span{width:56px;height:56px;display:grid;place-items:center;background:var(--c-oat);border-radius:var(--r-md)}

/* ---------- #play: the play screen alone, full viewport, real safe areas ---------- */
body.play-only{background:var(--c-oat);overflow:hidden}
body.play-only .page-head,body.play-only .sheet,body.play-only .frame:not(:first-child),body.play-only .frame h2{display:none}
body.play-only .page{padding:0;max-width:none}
body.play-only .phone-slot{width:100vw;height:100vh;height:100dvh}
body.play-only .phone{width:100%;height:100%;transform:none;border-radius:0;box-shadow:none;--safe-top:env(safe-area-inset-top,0px);--safe-bottom:env(safe-area-inset-bottom,0px);--vh:1dvh}
body.play-only .phone::before,body.play-only .phone::after,body.play-only .island{display:none}
@media (prefers-reduced-motion:reduce){.scene .ghost.is-active,.scene .sparkle,.counter.is-bump,.bubble{animation:none}}
`;

const frame = (title, body) => `<div class="frame"><h2>${title}</h2><div class="phone-slot"><div class="phone"><span class="island"></span>${body}</div></div></div>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#EBDCC2">
<title>F3 style guide preview: christmas tidy-up</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body>
<main class="page">
  <header class="page-head">
    <h1>Christmas tidy-up: look &amp; feel</h1>
    <p>F3 style guide preview. Five screens at 390×844 (iPhone 14 safe areas simulated), then the style sheet. <a href="#play">Open the play screen full size</a> to try it at your phone's real size.</p>
  </header>
  <div class="frames">
    ${frame('a · Playing (3 / 12, dragging a book)', screens.play)}
    ${frame('b · First hint (0 / 12, before the first grab)', screens.hint)}
    ${frame('c · All tidy, room lit', screens.done)}
    ${frame('d · Start card', screens.start)}
    ${frame('e · Present reveal', screens.reveal)}
  </div>

  <div class="sheet">
    <section class="panel"><h2>Palette</h2><div class="swatches">${swatches}</div></section>
    <section class="panel"><h2>Type · Fredoka (OFL)</h2>${typeRows}</section>
    <section class="panel"><h2>Items (12)</h2><div class="items-grid">${itemCards}</div>
      <h3>Target ghosts: idle · matching item lifted</h3><div class="ghosts">${ghostCards}</div></section>
    <section class="panel"><h2>Components</h2>
      <h3>Primary button: default · pressed · focus · disabled</h3>
      <div class="row demo-bg">
        <button class="btn btn-primary" type="button">Start tidying</button>
        <button class="btn btn-primary is-pressed" type="button">Start tidying</button>
        <button class="btn btn-primary is-focus" type="button">Start tidying</button>
        <button class="btn btn-primary" type="button" disabled>Start tidying</button>
      </div>
      <h3>Secondary button: default · pressed · focus</h3>
      <div class="row demo-bg">
        <button class="btn btn-secondary" type="button">${icon.restart}<span>Play again</span></button>
        <button class="btn btn-secondary is-pressed" type="button">${icon.restart}<span>Play again</span></button>
        <button class="btn btn-secondary is-focus" type="button">${icon.restart}<span>Play again</span></button>
      </div>
      <h3>Icon buttons: restart · sound on · sound off · pressed</h3>
      <div class="row demo-bg">
        <button class="icon-btn" type="button" aria-label="Start over">${icon.restart}</button>
        <button class="icon-btn" type="button" aria-label="Mute sound">${icon.soundOn}</button>
        <button class="icon-btn" type="button" aria-label="Turn sound on">${icon.soundOff}</button>
        <button class="icon-btn is-pressed" type="button" aria-label="Pressed">${icon.restart}</button>
      </div>
      <h3>Counter: start · in progress · done</h3>
      <div class="row demo-bg">
        <div class="counter"><span class="counter-row">${icon.gift}<span class="counter-text"><b>0</b>&thinsp;/&thinsp;12</span></span><span class="counter-bar"><i style="width:0"></i></span></div>
        <div class="counter"><span class="counter-row">${icon.gift}<span class="counter-text"><b>7</b>&thinsp;/&thinsp;12</span></span><span class="counter-bar"><i style="width:58%"></i></span></div>
        <div class="counter is-done"><span class="counter-row">${icon.check}<span class="counter-text">All tidy!</span></span><span class="counter-bar"><i style="width:100%"></i></span></div>
      </div>
      <h3>Restart: idle · armed (first tap, with toast) · disabled (0 placed)</h3>
      <div class="row demo-bg">
        <button class="icon-btn" type="button" aria-label="Start over">${icon.restart}</button>
        <button class="icon-btn is-armed" type="button" aria-label="Tap again to start over">${icon.restart}</button>
        <p class="toast" style="position:static;transform:none;max-width:none">Tap again to start over</p>
        <button class="icon-btn" type="button" aria-label="Start over" disabled>${icon.restart}</button>
      </div>
      <h3>Toast (bottom of the screen, never takes touches)</h3>
      <div class="row demo-bg"><p class="toast" style="position:static;transform:none;max-width:none">Save the big present for last</p></div>
      <h3>Bubble (HTML, CSS px, 44 px tap area)</h3>
      <div class="row demo-bg" style="padding-top:var(--s-12)"><span style="position:relative;display:block;width:140px;height:24px"><button class="bubble" type="button" style="left:78px;top:20px;animation:none">Tap to open</button></span></div>
      <h3>Landscape: "Turn your phone upright" (game paused under the scrim)</h3>
      <div class="landscape-demo"><div class="turn-note">${icon.phone}<span>Turn your phone upright</span></div></div>
    </section>
    <section class="panel two">
      <div><h2>Spacing (4 px grid)</h2>${spacing}</div>
      <div><h2>Radii</h2><div class="row">${radii}</div>
        <h3>Icons (24 px, 2.5 stroke)</h3><div class="icons"><span>${icon.restart}</span><span>${icon.soundOn}</span><span>${icon.soundOff}</span><span>${icon.gift}</span><span>${icon.check}</span><span>${icon.lock}</span><span>${icon.phone.replace(/width="32" height="32"/, 'width="24" height="24"')}</span><span>${inlineSvg('assets/ui/sparkle.svg', 'width="28" height="28"')}</span></div>
      </div>
    </section>
  </div>
</main>
<script>
(function(){
  function fit(){
    var play=location.hash==='#play';
    document.body.classList.toggle('play-only',play);
    var k=Math.min(1,(document.documentElement.clientWidth-32)/390);
    document.documentElement.style.setProperty('--k',play?1:k.toFixed(4));
  }
  addEventListener('resize',fit);addEventListener('hashchange',fit);fit();
})();
</script>
</body>
</html>
`;
// Shared with design/build-reveal-preview.mjs (F7). Only writes preview.html when run directly.
export { cfg, byId, svgParts, inlineSvg, nested, itemAt, sparkle, sparklesFor, scene, icon, bubbleAt, hud, ALL, itemThumb, css as f3Css };
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(join(here, 'preview.html'), html);
  console.log('preview.html', (html.length / 1024).toFixed(0) + ' KB');
}
