// Writes design/scenes/office/render/targets.json: the layout of the RENDERED office (schema version 2, difficulty.md
// section 9), and the keys layout, labels, startThumbs and texts of render/render.json. The flat office keeps ../targets.json.
//   node design/scenes/office/render/gen_targets.mjs          then   node design/tools/check-layout.mjs office --layout=render/targets.json
// Everything is hand-placed in the tables below: move a thing here, run, look (scene.py reads the spots and cues from
// targets.json, so a cue moves with its spot; furniture is placed in scene.py). SHAKE=n searches new places for the
// normal floor starts marked `free`, SHAKE_EASY=n for all easy starts (n tries), and prints them; with LOCAL=1 it only nudges the places in the table.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { corners, gap, bbox, overlaps, startVisibility, HIDDEN_MAX } from '../../../tools/geom.mjs';

const at = (f) => new URL(f, import.meta.url);
const present = JSON.parse(readFileSync(at('../../../targets.json'), 'utf8')).items.find((i) => i.id === 'gift-final');

// ---------- furniture: front layer rects (things hide behind them) and surfaces. Keep in step with scene.py
const OCCLUDERS = [
  { id: 'chair', itemsMayRest: true, rects: [[75, 522, 73, 48], [65, 581, 86, 36]] },          // back, seat (a thing may lie on the seat)
  { id: 'chair-base', rects: [[103, 618, 8, 30], [72, 647, 68, 10]] },                         // column, star foot
  { id: 'pedestal', rects: [[0, 728, 72, 116]] },                                              // rolling drawer unit, front left
  { id: 'bin', rects: [[315, 676, 66, 26], [318, 702, 60, 38]] },                              // waste bin, front right
];
const ZONES = [
  [2, 606, 388, 810],            // 0 the floor
  [74, 262, 165, 334],           // 1 window sill, right of the cactus
  [294, 398, 390, 474],          // 2 top of the copier
  [170, 432, 216, 496],          // 3 worktop, left of the coffee machine
  [62, 540, 152, 612],           // 4 seat of the office chair
];
const BASKET = { x: 312, y: 652, width: 72, height: 30 };
const SLOTS = [[314, 645], [348, 647], [328, 639], [338, 655]].map(([x, y]) => ({ x, y, width: 34, height: 32 }));

// ---------- things: id, group, w, h, spot, x, y, snap | start [x, y, rot, layer] | options
const K = 'back';
const items = [
  // under or behind something (array order = stacking order, later on top)
  { id: 'binder-checks', g: 'binder', w: 26, h: 54, t: ['gap-checks', 355, 176], snap: 24, s: [64, 752, -62, K] },
  { id: 'hat-diamonds', g: 'hat', w: 40, h: 44, t: ['peg-diamonds', 346, 264], snap: 22, s: [13, 697, -26, K] },
  { id: 'calendar', g: 'calendar', w: 44, h: 56, t: ['calendar-nail', 187, 238], snap: 30, s: [105, 614, 24, K] },
  { id: 'mug-waves', g: 'mug', w: 34, h: 32, t: ['hook-waves', 257, 346], snap: 20, s: [51, 614, -42, K] },
  { id: 'mug-fir', g: 'mug', w: 34, h: 32, t: ['hook-fir', 217, 346], snap: 20, s: [288, 695, -52, K] },
  { id: 'mug-flake', g: 'mug', w: 34, h: 32, t: ['hook-flake', 177, 346], snap: 20, s: [0, 0, 40], under: ['cactus', 39, 32] },
  { id: 'paper-crumple', g: 'decoy', w: 32, h: 30, basket: true, snap: 40, s: [0, 0, 20], under: ['gift-final', -25, 38] },
  { id: 'banana-peel', g: 'decoy', w: 38, h: 30, basket: true, snap: 40, s: [120, 297, 21] },
  { id: 'apple-core', g: 'decoy', w: 24, h: 34, basket: true, snap: 40, s: [80, 293, -24] },
  // off the floor
  { id: 'mouse', g: 'mouse', w: 30, h: 28, t: ['mouse-pad', 123, 491], snap: 26, s: [354, 441, -24] },
  { id: 'crushed-can', g: 'decoy', w: 26, h: 34, basket: true, snap: 40, s: [180, 452, 22] },
  { id: 'headphones', g: 'headphones', w: 38, h: 42, t: ['headphone-stand', 127, 436], snap: 26, s: [301, 425, -24] },
  { id: 'hat-hearts', g: 'hat', w: 40, h: 44, t: ['peg-hearts', 300, 264], snap: 22, s: [226, 756, 34] },
  // on the floor
  { id: 'umbrella', g: 'umbrella', w: 24, h: 70, t: ['umbrella-stand', 10, 568, K], snap: 30, s: [317, 592, 76], free: 1 },
  { id: 'keyboard', g: 'keyboard', w: 62, h: 24, t: ['desk-mat', 54, 494], snap: 32, s: [246, 731, 26], free: 1 },
  { id: 'binder-dots', g: 'binder', w: 26, h: 54, t: ['gap-dots', 259, 176], snap: 24, s: [21, 645, 66], free: 1 },
  { id: 'binder-slash', g: 'binder', w: 26, h: 54, t: ['gap-slash', 307, 176], snap: 24, s: [291, 762, 107], free: 1 },
  { id: 'hat-bands', g: 'hat', w: 40, h: 44, t: ['peg-bands', 254, 264], snap: 22, s: [80, 556, 34], free: 1 },
  { id: 'wall-clock', g: 'clock', w: 46, h: 46, t: ['clock-nail', 186, 162], snap: 30, s: [84, 712, -28], free: 1 },
  { id: 'coffee-jug', g: 'jug', w: 38, h: 40, t: ['hot-plate', 220, 442], snap: 28, s: [340, 753, -48], free: 1 },
  { id: 'desk-lamp', g: 'lamp', w: 42, h: 58, t: ['lamp-ring', 3, 436], snap: 28, s: [232, 658, 68], free: 1, lit: 'lit-lamp' },
  { id: 'paper-ream', g: 'ream', w: 48, h: 34, t: ['paper-drawer', 316, 543], snap: 30, s: [55, 678, -24], free: 1 },
  { id: 'cactus', g: 'cactus', w: 44, h: 46, t: ['sill-saucer', 22, 284], snap: 28, s: [142, 661, 26], free: 1 },
  { id: 'gift-final', g: 'present', w: 72, h: 64, t: ['plinth', 196, 574], snap: 52, s: [141, 735, 10], free: 1 },
];
const EASY = {                   // easy starts: the open floor, nothing hidden
  'wall-clock': [28, 669, 28], 'coffee-jug': [86, 702, 36], 'mug-flake': [246, 767, -32], 'binder-dots': [269, 692, 66],
  'hat-bands': [328, 752, -28], umbrella: [254, 641, 74], cactus: [146, 656, 24], 'gift-final': [139, 733, 12],
};
const LABELS = {
  'binder-dots': 'de oranje map met stippen', 'binder-slash': 'de blauwe map met strepen', 'binder-checks': 'de grijze map met blokjes',
  'mug-flake': 'de blauwe mok met een sneeuwvlok', 'mug-fir': 'de oranje mok met een dennenboom', 'mug-waves': 'de grijze mok met golfjes',
  'hat-bands': 'de blauwe muts met strepen', 'hat-hearts': 'de oranje muts met hartjes', 'hat-diamonds': 'de witte muts met ruiten',
  cactus: 'de cactus', 'desk-lamp': 'de bureaulamp', keyboard: 'het toetsenbord', mouse: 'de computermuis', 'coffee-jug': 'de koffiekan', calendar: 'de kalender',
  'wall-clock': 'de klok', headphones: 'de koptelefoon', 'paper-ream': 'het pak printpapier', umbrella: 'de paraplu',
  'banana-peel': 'de bananenschil', 'apple-core': 'het klokhuis', 'crushed-can': 'het geplette blikje', 'paper-crumple': 'de prop papier', 'gift-final': 'het grote cadeau',
};
const TEXTS = {
  cardTitle: 'Dag {name}!',
  cardEyebrow: 'Een kaartje voor jou',
  defaultGreeting: 'De werkdag is voorbij en het kantoor is een rommeltje. Ruim jij alles op? Dan staat er een cadeautje voor je klaar.',
  presentPlace: 'op het ronde plateau in het midden',
  roomLabel: 'Een klein, warm kantoor op een winteravond. Alles ligt overhoop. Zet alles terug waar het hoort.',
  glow: { x: 232, y: 420 },
  basketWord: 'de prullenmand',
};
const THUMBS = ['wall-clock', 'umbrella', 'coffee-jug', 'mug-flake', 'cactus'];

// ---------- cues: [id, spot, rect]; pattern tags and cards follow their spot
const byId = Object.fromEntries(items.map((i) => [i.id, i]));
const tagOf = (id, w, h, dx, dy) => { const { t: [spot, x, y], w: iw } = byId[id]; return [`tag-${id}`, spot, [x + iw / 2 - w / 2 + dx, y + dy, w, h]]; };
const CUES = [
  ...['dots', 'slash', 'checks'].map((k) => tagOf(`binder-${k}`, 20, 32, 0, 12)),              // card at the back of the gap
  ...['flake', 'fir', 'waves'].map((k) => tagOf(`mug-${k}`, 22, 22, 0, -26)),                  // on the rail, above the hook
  ...['bands', 'hearts', 'diamonds'].map((k) => tagOf(`hat-${k}`, 24, 22, 0, -27)),            // on the shelf's front board, above the peg
  ['saucer', 'sill-saucer', [26, 318, 36, 13]], ['clock-patch', 'clock-nail', [186, 162, 46, 46]], ['calendar-patch', 'calendar-nail', [187, 238, 44, 56]],
  ['lamp-ring', 'lamp-ring', [3, 480, 32, 15]], ['desk-mat', 'desk-mat', [50, 494, 70, 26]], ['mouse-pad', 'mouse-pad', [122, 499, 34, 22]],
  ['headphone-stand', 'headphone-stand', [132, 440, 28, 48]], ['hot-plate', 'hot-plate', [218, 469, 36, 16]], ['paper-drawer', 'paper-drawer', [306, 546, 68, 32]],
  ['umbrella-stand', 'umbrella-stand', [6, 594, 32, 54]], ['plinth', 'plinth', [180, 606, 104, 50]],
];

// ---------- rules used by the search
const q = (i, s) => corners({ x: s[0], y: s[1], width: i.w, height: i.h, rotation: s[2] });
const rect = (r) => corners({ x: r[0], y: r[1], width: r[2], height: r[3] });
const boxOf = (i) => (i.basket ? { spot: 'basket', ...BASKET } : { spot: i.t[0], x: i.t[1], y: i.t[2], width: i.w, height: i.h });
const mid = (b) => [b.x + b.width / 2, b.y + b.height / 2];
const targetQ = items.map((i) => corners(boxOf(i))), cueQ = CUES.map((c) => rect(c[2])), wallQ = OCCLUDERS.flatMap((o) => o.rects.map(rect));
let seed = Number(process.env.SEED ?? 5);
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const HIT = 44 / 0.787;
const hit = (b) => { const w = Math.max(HIT, b[2] - b[0]), h = Math.max(HIT, b[3] - b[1]), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; };
const share = (a, b) => { const A = hit(a), B = hit(b), x = Math.min(A[2], B[2]) - Math.max(A[0], B[0]), y = Math.min(A[3], B[3]) - Math.max(A[1], B[1]); return x <= 0 || y <= 0 ? 0 : (x * y) / Math.min((A[2] - A[0]) * (A[3] - A[1]), (B[2] - B[0]) * (B[3] - B[1])); };
/** The lock badge of the present stays free: a small box at its top right corner. */
const badge = (i, s) => { const b = present.lockBadge, a = (s[2] * Math.PI) / 180, dx = b.x + 10 - i.w / 2, dy = b.y + 10 - i.h / 2, cx = s[0] + i.w / 2 + dx * Math.cos(a) - dy * Math.sin(a), cy = s[1] + i.h / 2 + dx * Math.sin(a) + dy * Math.cos(a); return rect([cx - 10, cy - 10, 20, 20]); };
// a thing in the search moves together with the things that lie under it
const followers = (i) => items.filter((u) => u.under?.[0] === i.id);
const shape = (i, s) => { const c = q(i, s); return { i, c, b: bbox(c) }; };
const bodies = (e) => (e.shapes ??= [shape(e.i, e.s), ...followers(e.i).map((u) => shape(u, [e.s[0] + u.under[1], e.s[1] + u.under[2], u.s[2]])), ...(e.i.id === 'gift-final' ? [{ badge: true, c: badge(e.i, e.s), b: bbox(badge(e.i, e.s)) }] : [])]);
const STATIC = [...targetQ.map((c) => ({ c, g: 9 })), ...cueQ.map((c) => ({ c, g: 2 })), ...wallQ.map((c) => ({ c, g: 5 }))].map((o) => ({ ...o, b: bbox(o.c) }));
const clash = (a, p, g) => { const x = Math.min(a.b[2], p.b[2]) - Math.max(a.b[0], p.b[0]), y = Math.min(a.b[3], p.b[3]) - Math.max(a.b[1], p.b[1]); if (x < -g || y < -g) return 0; const d = gap(a.c, p.c); return d >= g ? 0 : d === 0 ? g * 4 + 20 + Math.min(x, y) * 5 : (g - d) * 4; };
/** How bad the start of e is among the others; 0 = keeps every rule with some air. */
function cost(e, others, air, floor) {
  let c = 0;
  for (const a of bodies(e)) {
    for (const p of STATIC) c += clash(a, p, p.g);
    if (!a.badge) c += 4 * (Math.max(0, floor[0] - a.b[0]) + Math.max(0, floor[1] - a.b[1]) + Math.max(0, a.b[2] - floor[2]) + Math.max(0, a.b[3] - floor[3]));
    if (!a.badge) { const [tx, ty] = mid(boxOf(a.i)), far = Math.hypot((a.b[0] + a.b[2]) / 2 - tx, (a.b[1] + a.b[3]) / 2 - ty), want = a.i.id === 'gift-final' || a.i.basket ? 125 : 152; if (far < want) c += (want - far) * 0.8; }
    for (const o of others) for (const p of bodies(o)) {
      c += clash(a, p, air);
      if (a.badge || p.badge) continue;
      const h = share(a.b, p.b); if (h > 0.22) c += (h - 0.22) * 60;
      const dx = (p.b[0] + p.b[2] - a.b[0] - a.b[2]) / 2, dy = (p.b[1] + p.b[3] - a.b[1] - a.b[3]) / 2;
      if (Math.abs(dx) < 130 && Math.abs(dy) < 12) c += (12 - Math.abs(dy)) * 0.4;                 // no tidy rows
      if (a.i.g === p.i.g) c += Math.max(0, 90 - Math.hypot(dx, dy)) * 0.12;                       // look-alikes apart
    }
  }
  return c;
}
function search(list, fixed, air, floor, tries) {
  let best = null, bestC = Infinity;
  const rest = (L, e) => [...L.filter((o) => o !== e), ...fixed], put = (e, s) => { e.s = s; e.shapes = undefined; };
  const N = 40000, runs = Math.max(1, Math.round(tries / N));
  for (let r = 0; r < runs; r++) {
    const L = list.map((e) => ({ i: e.i, s: process.env.LOCAL ? e.s : [floor[0] + rnd() * (floor[2] - floor[0] - e.i.w), floor[1] + rnd() * (floor[3] - floor[1] - e.i.h), e.s[2]] }));
    for (let n = 0, T = process.env.LOCAL ? 5 : 90; n < N; n++, T *= 0.99985) {
      const e = L[Math.floor(rnd() * L.length)], f = L[Math.floor(rnd() * L.length)], a = e.s, b = f.s, no = -T * 0.5 * Math.log(rnd() + 1e-9);
      if (rnd() < 0.1 && e !== f) {                                                                  // swap two things
        const two = () => cost(e, rest(L, e), air, floor) + cost(f, rest(L, f), air, floor), c0 = two();
        put(e, [b[0] + (f.i.w - e.i.w) / 2, b[1] + (f.i.h - e.i.h) / 2, a[2]]); put(f, [a[0] + (e.i.w - f.i.w) / 2, a[1] + (e.i.h - f.i.h) / 2, b[2]]);
        if (two() > c0 + no) { put(e, a); put(f, b); }
        continue;
      }
      const c0 = cost(e, rest(L, e), air, floor), k = 3 + T * 1.5; put(e, [a[0] + (rnd() - 0.5) * k * 2, a[1] + (rnd() - 0.5) * k * 2, a[2]]);
      if (cost(e, rest(L, e), air, floor) > c0 + no) put(e, a);
    }
    const c = L.reduce((n, e) => n + cost(e, rest(L, e), air, floor), 0); if (c < bestC) { bestC = c; best = L; }
  }
  console.log('search: cost', bestC.toFixed(1)); for (const e of best) put(e, e.s.map(Math.round)); for (const e of best) console.log(' ', e.i.id.padEnd(14), JSON.stringify(e.s), cost(e, rest(best, e), air, floor).toFixed(1));
  return best;
}
if (process.env.SHAKE) {
  const free = items.filter((i) => i.free).map((i) => ({ i, s: i.s })), fixed = items.filter((i) => !i.free && !i.under && i.s[1] > 540).map((i) => ({ i, s: i.s }));
  for (const e of search(free, fixed, 6.5, [3, 608, 387, 808], Number(process.env.SHAKE))) e.i.s = e.s;
}
if (process.env.SHAKE_EASY) for (const e of search(Object.entries(EASY).map(([id, s]) => ({ i: byId[id], s })), [], 16, [12, 612, 378, 806], Number(process.env.SHAKE_EASY))) EASY[e.i.id] = e.s;
for (const i of items) if (i.under) { const [id, dx, dy] = i.under; i.s = [byId[id].s[0] + dx, byId[id].s[1] + dy, i.s[2]]; }

// ---------- output
const startOf = (s) => ({ x: s[0], y: s[1], rotation: s[2], ...(s[3] ? { layer: s[3] } : {}) });
const vis = startVisibility(items.map((i) => ({ it: { width: i.w, height: i.h }, s: startOf(i.s) })), OCCLUDERS.flatMap((o) => o.rects), 'normal');
items.forEach((i, n) => { i.hidden = vis[n].fraction <= HIDDEN_MAX; });
const size = (g) => items.filter((i) => i.g === g).length;
const order = [
  ...items.filter((i) => !i.hidden && !i.basket && i.g !== 'present' && size(i.g) === 1), ...items.filter((i) => !i.hidden && !i.basket && size(i.g) > 1),
  ...items.filter((i) => i.hidden && !i.basket), ...items.filter((i) => i.basket),
].map((i) => i.id);
const easySnap = (i) => { const [x, y] = mid(boxOf(i)); const d = Math.min(...Object.keys(EASY).filter((o) => o !== i.id).map((o) => { const [a, b] = mid(boxOf(byId[o])); return Math.hypot(a - x, b - y); })); return Math.max(i.snap, Math.min(52, Math.max(32, Math.min(i.w, i.h)), Math.floor(d / 2))); };
const json = {
  version: 2,
  _doc: 'Rendered office. Schema v2 (docs/design/difficulty.md section 9). Generated by gen_targets.mjs in this folder: edit the tables there. Room units 390 x 844; boxes are top-left + size, rotation in degrees around the centre; items[] order is the stacking order.',
  viewBox: [0, 0, 390, 844],
  safePlayRect: { x: 0, y: 112, width: 390, height: 698 },
  layers: { room: 'room.svg', lit: 'room-lit.svg', front: 'room-front.svg', _doc: 'Of the flat office; the rendered one uses the pictures in render.json.' },
  modes: {
    normal: { matching: 'key', ghosts: 'never', help: { idleMs: 25000, repeatMs: 20000, wrongDropsForRing: 2, order, ring: { shape: 'rounded-rect', pad: 4, rx: 8 } }, timeTargetSec: 180 },
    easy: { matching: 'group', ghosts: 'always', help: null, otherItems: 'decor', timeTargetSec: 60 },
  },
  basket: { key: 'basket', ...BASKET, slots: SLOTS, layer: 'back' },
  occluders: OCCLUDERS.map((o) => ({ ...o, layer: 'front' })),
  cues: CUES.map(([id, spot, r]) => ({ id, spot, rect: r })),
  startZones: ZONES.map(([a, b, c, d]) => ({ x: a, y: b, width: c - a, height: d - b })),
  order: 'any; the present (last: true) unlocks when every other item of the level is placed',
  items: items.map((i) => {
    const easy = EASY[i.id], b = boxOf(i);
    return {
      id: i.id, group: i.g, key: b.spot, art: `items/${i.id}.webp`, ...(easy ? { ghost: `items/${i.id}.webp` } : {}), width: i.w, height: i.h,
      ...(i.basket ? { decoy: true } : {}), modes: easy ? ['normal', 'easy'] : ['normal'],
      target: { ...b, ...(i.basket || i.t[3] ? { layer: 'back' } : {}), ...(i.lit ? { lit: i.lit } : {}) },
      snapRadius: i.snap,
      start: { ...startOf(i.s), ...(i.under ? { under: i.under[0] } : {}), ...(i.hidden ? { hidden: true } : {}) },
      ...(easy ? { easy: { start: startOf(easy), snapRadius: easySnap(i) } } : i.basket ? {} : { easy: { decor: true } }),
      ...(i.id === 'gift-final' ? { locked: true, last: true, bubble: { x: b.x + i.w / 2, y: b.y - 2, tail: 'down' }, lockBadge: present.lockBadge } : {}),
    };
  }),
};
if (!process.env.DRY) {
  writeFileSync(at('targets.json'), JSON.stringify(json, null, 2) + '\n');
  const m = existsSync(at('render.json')) ? JSON.parse(readFileSync(at('render.json'), 'utf8')) : {};
  writeFileSync(at('render.json'), JSON.stringify({ ...m, layout: 'targets.json', ...TEXTS, labels: LABELS, startThumbs: THUMBS }, null, 1) + '\n');
}
