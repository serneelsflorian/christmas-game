// F12: writes design/targets.json (schema version 2) for the living room. Edit the tables here, then run
//   node design/tools/gen-room.mjs && node design/tools/gen-targets.mjs && node design/tools/check-layout.mjs
// Occluders and cue rects come from design/tools/room-geom.json (written by gen-room.mjs from the real shapes).
// Starts left as null are packed automatically (seeded, deterministic) and printed so they can be frozen.
import { readFileSync, writeFileSync } from 'node:fs';
import { corners, gap, bbox, overlaps, visibility, startVisibility, HIDDEN_MAX } from './geom.mjs';

const OUT = new URL('../targets.json', import.meta.url);
const old = JSON.parse(readFileSync(OUT, 'utf8'));
const geom = JSON.parse(readFileSync(new URL('./room-geom.json', import.meta.url), 'utf8'));
const present = old.items.find((i) => i.id === 'gift-final') ?? old.items.at(-1);
const GHOSTS = { bauble: 'ghost-bauble', book: 'ghost-book', mug: 'ghost-mug', stocking: 'ghost-stocking', gift: 'ghost-gift-small', present: 'ghost-gift-final' };

const occluders = geom.occluders;
// The basket: one spot for every decoy. target box = the basket opening (snap test, hint ring); slots = where a
// placed decoy is drawn (centred on the slot box), filled first free slot in slot order.
const BASKET = { x: 304, y: 560, width: 76, height: 40 };
const SLOTS = [[306, 560], [340, 560], [314, 570], [334, 572]].map(([x, y]) => ({ x, y, width: 34, height: 32 }));

// id, group, art size, target (spot, x, y), snapRadius, normal start [x, y, rotation, layer?], zone hint
// start.layer "back" = behind room-front.svg until first grabbed. Snap radius <= half the distance to the nearest
// spot of the same group (books 61 apart, stockings 50, cards 54), so a look-alike dropped on its sibling's spot does not snap.
const T = (spot, x, y) => ({ spot, x, y });
const B = (spot) => ({ spot, ...BASKET, basket: true });
const items = [
  // --- hidden first (array order = stacking order of loose items, later on top) ---
  { id: 'book-blue', group: 'book', w: 24, h: 54, t: T('shelf-bottom-2', 304, 228), snap: 28, start: [100, 744, 66, 'back'] },
  { id: 'stocking-green', group: 'stocking', w: 40, h: 60, t: T('mantel-right', 326, 335), snap: 24, start: [230, 656, 86, 'back'] },
  { id: 'spinning-top', group: 'decoy', w: 30, h: 32, t: B('basket'), snap: 40, decoy: true, start: [124, 668, -24, 'back'] },
  { id: 'card-wide', group: 'card', w: 36, h: 26, t: T('sill-wide', 96, 218), snap: 26, start: [166, 748, -30] },
  // --- the rest ---
  { id: 'paper-ball', group: 'decoy', w: 30, h: 28, t: B('basket'), snap: 40, decoy: true, start: [310, 770, -40] },
  { id: 'bauble-snow', group: 'bauble', w: 34, h: 40, t: T('tree-4', 88, 318), snap: 32, start: null },
  { id: 'bauble-red', group: 'bauble', w: 34, h: 40, t: T('tree-1', 70, 380), snap: 32, start: null },
  { id: 'bauble-gold', group: 'bauble', w: 34, h: 40, t: T('tree-2', 118, 428), snap: 32, start: null },
  { id: 'bauble-frost', group: 'bauble', w: 34, h: 40, t: T('tree-3', 60, 470), snap: 32, start: [207, 528, 90] },
  { id: 'book-red', group: 'book', w: 24, h: 54, t: T('shelf-top', 274, 156), snap: 28, start: null },
  { id: 'book-green', group: 'book', w: 24, h: 54, t: T('shelf-bottom-1', 243, 228), snap: 28, start: null },
  { id: 'mug-cocoa', group: 'mug', w: 42, h: 38, t: T('table-left', 132, 615), snap: 32, start: null },
  { id: 'mug-candy', group: 'mug', w: 42, h: 38, t: T('table-right', 228, 615), snap: 32, start: null },
  { id: 'stocking-red', group: 'stocking', w: 40, h: 60, t: T('mantel-left', 226, 335), snap: 24, start: null },
  { id: 'stocking-frost', group: 'stocking', w: 40, h: 60, t: T('mantel-mid', 276, 335), snap: 24, start: null },
  { id: 'gift-small', group: 'gift', w: 48, h: 44, t: T('under-tree-right', 142, 552), snap: 44, start: null },
  { id: 'candle-pillar', group: 'candle', w: 24, h: 32, t: T('mantel-candle', 202, 284), snap: 24, start: null, lit: 'lit-mantel-candle' },
  { id: 'photo-frame', group: 'frame', w: 30, h: 38, t: T('wall-frame', 172, 242), snap: 32, start: null },
  { id: 'teddy', group: 'teddy', w: 42, h: 46, t: T('armchair-seat', 13, 716), snap: 40, start: [330, 752, -20] },
  { id: 'toy-soldier', group: 'soldier', w: 26, h: 50, t: T('hearth-stand', 344, 506), snap: 32, start: [254, 278, -90] },
  { id: 'card-tall', group: 'card', w: 24, h: 32, t: T('sill-narrow', 48, 212), snap: 26, start: [304, 288, 90] },
  { id: 'yarn-ball', group: 'decoy', w: 32, h: 30, t: B('basket'), snap: 40, decoy: true, start: null },
  { id: 'ribbon-spool', group: 'decoy', w: 34, h: 28, t: B('basket'), snap: 40, decoy: true, start: null },
  { id: 'gift-final', group: 'present', w: 72, h: 64, t: T('under-tree-center', 52, 566), snap: 52, start: [192, 718, 5] },
];
const EASY = new Set(['bauble-red', 'bauble-gold', 'book-red', 'book-green', 'mug-cocoa', 'stocking-red', 'gift-small', 'gift-final']);
// Easy keeps the v1 snap radii (designer, PR 36): group matching takes any free spot of the item's group, so the
// generous v1 radii stay; normal uses the smaller ones above (key matching, look-alikes must not snap on a sibling).
const EASY_SNAP = { bauble: 36, book: 32, mug: 36, stocking: 40, gift: 44, present: 52 };
const allowOverlap = { 'card-wide': 'gift-final', 'paper-ball': 'teddy' }; // item-on-item: the key starts partly under the value (key is earlier in items[], so drawn below)

// ---- automatic start packing for null starts (normal mode) ----
// Zones [x0, y0, x1, y1]: floor and rug; floor left of the present spot; mantel top (flat things); hearth left of the
// firebox (never in the fireplace opening x 248..340).
const ZONES = [[8, 566, 382, 808], [8, 560, 46, 662], [232, 278, 358, 316], [204, 526, 248, 572]];
const START_GAP = Number(process.env.GAP ?? 6), TARGET_GAP = 8, FAR = Number(process.env.FAR ?? 150);
let seed = Number(process.env.SEED ?? 38); // 38: every start placed, one 100..150 from its spot (F12 round 1)
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const tq = items.map((it) => corners({ ...it.t, width: it.t.basket ? BASKET.width : it.w, height: it.t.basket ? BASKET.height : it.h }));
const cueQ = geom.cues.map((c) => corners({ x: c.rect[0], y: c.rect[1], width: c.rect[2], height: c.rect[3] }));
const centreT = (it) => it.t.basket ? [BASKET.x + BASKET.width / 2, BASKET.y + BASKET.height / 2] : [it.t.x + it.w / 2, it.t.y + it.h / 2];
const placed = [];
for (const it of items) if (it.start) placed.push({ it, q: corners({ x: it.start[0], y: it.start[1], width: it.w, height: it.h, rotation: it.start[2] }) });
const order = items.filter((it) => !it.start).sort((a, b) => b.w * b.h - a.w * a.h);
// messy, never upright or square to the room (a start must look out of place)
const ROTS = [-90, 90, -90, 90, 180, -22, 22, -30, 30, 62, -62];
const near = (q, p, g) => { const a = bbox(q), b = bbox(p); return a[0] - g <= b[2] && b[0] - g <= a[2] && a[1] - g <= b[3] && b[1] - g <= a[3]; };
const occl = occluders.filter((o) => !o.itemsMayRest).flatMap((o) => o.rects.map((r) => corners({ x: r[0], y: r[1], width: r[2], height: r[3] })));
const occlAll = occluders.flatMap((o) => o.rects.map((r) => corners({ x: r[0], y: r[1], width: r[2], height: r[3] })));
for (const it of order) {
  const [tx, ty] = centreT(it);
  let cands = [];
  // as far from its own spot as fits: >= FAR, else >= 0.75 FAR, else anywhere (check-layout reports the distance)
  for (const far of [FAR, FAR * 0.75, 0]) { cands = place(it, tx, ty, far); if (cands.length) { it.far = far; break; } }
  if (!cands.length) { console.error('could not place', it.id); it.start = [0, 0, 0]; continue; }
  cands.sort((m, n) => m.score - n.score);
  const c = cands[Math.floor(rnd() * Math.min(4, cands.length))];
  it.start = [c.x, c.y, c.rot];
  placed.push({ it, q: c.q });
}
// repair pass: an item that only fitted near its own spot tries once more for a far place, now that all are packed
for (const it of order) {
  if (it.far === FAR) continue;
  const i = placed.findIndex((p) => p.it === it), keep = placed.splice(i, 1)[0];
  const [tx, ty] = centreT(it);
  const cands = place(it, tx, ty, FAR).sort((m, n) => m.score - n.score);
  if (!cands.length) { placed.push(keep); continue; }
  const c = cands[0];
  it.start = [c.x, c.y, c.rot]; it.far = FAR;
  placed.push({ it, q: c.q });
}
function place(it, tx, ty, FAR) {
  const cands = [];
  for (const z of ZONES.slice(0, 2)) for (let cy = z[1]; cy <= z[3]; cy += 3) for (let cx = z[0]; cx <= z[2]; cx += 3) {
    const x = Math.round(cx - it.w / 2 + (rnd() - 0.5) * 4), y = Math.round(cy - it.h / 2 + (rnd() - 0.5) * 4);
    const rot = ROTS[Math.floor(rnd() * ROTS.length)] + Math.round((rnd() - 0.5) * 8);
    if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < FAR) continue;
    const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
    const bb = bbox(q);
    if (!ZONES.some((zz) => bb[0] >= zz[0] && bb[1] >= zz[1] && bb[2] <= zz[2] && bb[3] <= zz[3])) continue;
    if (tq.some((t) => near(q, t, TARGET_GAP) && gap(q, t) < TARGET_GAP)) continue;
    if (cueQ.some((c) => near(q, c, 0) && overlaps(q, c))) continue;
    if (occl.some((o) => near(q, o, 2) && gap(q, o) < 2)) continue; // visible starts stay off the armchair and basket (the table allows it)
    let ming = 99, bad = false;
    for (const p of placed) {
      if (allowOverlap[it.id] === p.it.id || allowOverlap[p.it.id] === it.id) {
        // item-on-item: the lower one (the one with `under`) stays >= 50 % visible with an 18-unit visible square
        const lowerIsMe = allowOverlap[it.id] === p.it.id;
        const lowerBox = lowerIsMe ? { x, y, width: it.w, height: it.h, rotation: rot } : { x: p.it.start[0], y: p.it.start[1], width: p.it.w, height: p.it.h, rotation: p.it.start[2] };
        const v = visibility(lowerBox, [lowerIsMe ? p.q : q]);
        if (v.fraction < 0.5 || v.square < 18) { bad = true; break; }
        continue;
      }
      if (!near(q, p.q, 60)) continue;
      const g = gap(q, p.q);
      if (g < START_GAP) { bad = true; break; }
      ming = Math.min(ming, g);
    }
    if (!bad) cands.push({ x, y, rot, q, score: Math.min(ming, 40) + rnd() * 10 });
  }
  return cands;
}
// ---- easy starts: packed separately, airier (gap 14), floor only, nothing hidden ----
{
  const placedE = [];
  for (const it of items.filter((i) => EASY.has(i.id)).sort((a, b) => b.w * b.h - a.w * a.h)) {
    const cands = [];
    const z = ZONES[0];
    for (let cy = z[1]; cy <= z[3]; cy += 4) for (let cx = z[0]; cx <= z[2]; cx += 4) {
      const rot = it.id === 'gift-final' ? 4 : ROTS[Math.floor(rnd() * ROTS.length)];
      const x = Math.round(cx - it.w / 2), y = Math.round(cy - it.h / 2);
      const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
      const bb = bbox(q);
      if (bb[0] < z[0] || bb[1] < z[1] || bb[2] > z[2] || bb[3] > z[3]) continue;
      if (tq.some((t) => near(q, t, TARGET_GAP) && gap(q, t) < TARGET_GAP)) continue;
      if (cueQ.some((c) => near(q, c, 0) && overlaps(q, c))) continue;
      if (occl.some((o) => near(q, o, 0) && overlaps(q, o))) continue;
      let ming = 99;
      if (placedE.some((p) => near(q, p, 14) && gap(q, p) < 14)) continue;
      for (const p of placedE) ming = Math.min(ming, gap(q, p));
      cands.push({ x, y, rot, q, score: -Math.min(ming, 60) + rnd() * 30 });
    }
    if (!cands.length) { console.error('could not place (easy)', it.id); continue; }
    cands.sort((m, n) => m.score - n.score);
    const c = cands[0];
    it.easy = [c.x, c.y, c.rot];
    placedE.push(c.q);
  }
}
// ---- hidden flags (normal) and the stuck-help order ----
const r = (n) => Math.round(n);
const startOf = (it) => ({ x: r(it.start[0]), y: r(it.start[1]), rotation: r(it.start[2]), ...(it.start[3] ? { layer: it.start[3] } : {}) });
const vis = startVisibility(items.map((it) => ({ it: { width: it.w, height: it.h }, s: startOf(it) })), occluders.flatMap((o) => o.rects), 'normal');
items.forEach((it, i) => { it.vis = vis[i].fraction; it.hidden = vis[i].fraction <= HIDDEN_MAX; });
const groupSize = (g) => items.filter((i) => i.group === g).length;
const helpOrder = [
  ...items.filter((i) => !i.hidden && !i.decoy && !i.t.spot.startsWith('under-tree-center') && groupSize(i.group) === 1),
  ...items.filter((i) => !i.hidden && !i.decoy && groupSize(i.group) > 1),
  ...items.filter((i) => i.hidden && !i.decoy),
  ...items.filter((i) => i.decoy),
].map((i) => i.id);

const json = {
  version: 2,
  _doc: 'Schema v2 (F12, docs/design/difficulty.md section 9). Coordinates are room.svg viewBox units; every box is x/y TOP-LEFT + width/height, rotation in degrees around the box centre. items[] order is the stacking order of loose items (later = on top). Generated by design/tools/gen-targets.mjs; run node design/tools/check-layout.mjs after any change.',
  viewBox: [0, 0, 390, 844],
  safePlayRect: { ...old.safePlayRect, _doc: old.safePlayRect._doc.replace(' Starts use only y 584-808.', ' Starts stay inside startZones (normal) or the floor zone (easy).') },
  layers: {
    room: 'assets/room.svg',
    lit: 'assets/room-lit.svg',
    front: 'assets/room-front.svg',
    _doc: 'Stack, bottom to top: room, dim overlay, lit, ghosts (easy) / hint ring (normal), easy decor items, items with layer "back" (loose start.layer back, and decoys placed in the basket), front, all other items, name tags, dragged item, sparkles, HUD. A group in room-lit.svg named by an item\'s target.lit is shown only once that item is placed.',
  },
  modes: {
    normal: {
      matching: 'key', ghosts: 'never',
      help: { idleMs: 25000, repeatMs: 20000, wrongDropsForRing: 2, order: helpOrder, ring: { shape: 'rounded-rect', pad: 4, rx: 8 } },
      timeTargetSec: 180,
    },
    easy: { matching: 'group', ghosts: 'always', help: null, otherItems: 'decor', timeTargetSec: 60 },
    _doc: 'matching key: a spot accepts an item when spot.key === item.key. matching group: when spot.group === item.group (v1 rule). ghosts: "always" = every free spot of the mode shows its ghost, active on lift (v1); "never" = no ghost ever, the hint ring is the only spot highlight. help.order: the item stuck help picks next (first loose, unlocked one in this order whose spot is free); for a decoy the ring goes around the whole basket (its target box). help.ring: rounded rect around the target box + pad. otherItems "decor": in easy, every item not in the mode and not a decoy is drawn placed at its target as fixed decor (not counted, not draggable, no ghost); decoys are left out.',
  },
  basket: { key: 'basket', ...BASKET, slots: SLOTS, layer: 'back', _doc: 'A decoy dropped within its snapRadius of the basket box centre takes the first free slot in slots[] order and is drawn centred on that slot box, on layer back (between room.svg and room-front.svg). A non-decoy dropped there glides back.' },
  occluders: occluders.map((o) => ({ ...o, layer: 'front' })),
  cues: geom.cues,
  startZones: ZONES.map(([x0, y0, x1, y1]) => ({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 })),
  order: 'any; the present (last: true) unlocks when every other item of the level is placed',
  items: items.map((it) => {
    const o = {
      id: it.id,
      group: it.group,
      key: it.t.basket ? 'basket' : it.t.spot,
      art: `assets/items/${it.id}.svg`,
      ...(EASY.has(it.id) && GHOSTS[it.group] ? { ghost: `assets/targets/${GHOSTS[it.group]}.svg` } : {}),
      width: it.w,
      height: it.h,
      ...(it.decoy ? { decoy: true } : {}),
      modes: EASY.has(it.id) ? ['normal', 'easy'] : ['normal'],
      target: it.t.basket
        ? { spot: 'basket', ...BASKET, layer: 'back' }
        : { spot: it.t.spot, x: it.t.x, y: it.t.y, width: it.w, height: it.h, ...(it.lit ? { lit: it.lit } : {}) },
      snapRadius: it.snap,
      start: { ...startOf(it), ...(allowOverlap[it.id] ? { under: allowOverlap[it.id] } : {}), ...(it.hidden ? { hidden: true } : {}) },
      ...(it.easy ? { easy: { start: { x: it.easy[0], y: it.easy[1], rotation: it.easy[2] }, snapRadius: EASY_SNAP[it.group] } } : (!it.decoy && !EASY.has(it.id) ? { easy: { decor: true } } : {})),
    };
    if (it.id === 'gift-final') Object.assign(o, { locked: true, last: true, bubble: present.bubble, lockBadge: present.lockBadge });
    return o;
  }),
};
if (!process.env.DRY) writeFileSync(OUT, JSON.stringify(json, null, 2) + '\n');
console.log('targets.json v2:', json.items.length, 'items;', json.items.filter((i) => i.modes.includes('easy')).length, 'in easy');
for (const it of items) console.log(it.id.padEnd(16), JSON.stringify(it.start), (it.vis * 100).toFixed(0) + '% visible', 'dist', r(Math.hypot(it.start[0] + it.w / 2 - centreT(it)[0], it.start[1] + it.h / 2 - centreT(it)[1])));
