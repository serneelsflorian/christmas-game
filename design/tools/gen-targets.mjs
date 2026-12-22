// F12: writes design/targets.json (schema version 2) for the living room. Edit the tables here, then run
//   node design/tools/gen-targets.mjs && node design/tools/check-layout.mjs
// Starts left as null are packed automatically (seeded, deterministic) and printed so they can be frozen.
import { readFileSync, writeFileSync } from 'node:fs';
import { corners, gap, bbox, overlaps, visibility } from './geom.mjs';

const OUT = new URL('../targets.json', import.meta.url);
const old = JSON.parse(readFileSync(OUT, 'utf8'));
const present = old.items.find((i) => i.id === 'gift-final') ?? old.items.at(-1);

// Occluders = the shapes of room-front.svg, as rects [x, y, w, h] (room units). Kept in step with gen-room.mjs.
const occluders = [
  { id: 'armchair', rects: [[-70, 700, 142, 70], [-60, 760, 130, 24], [-70, 780, 172, 80], [62, 730, 38, 98]] },
  { id: 'coffee-table', rects: [[108, 652, 184, 14], [122, 662, 12, 46], [266, 662, 12, 46], [128, 688, 144, 8]] },
  { id: 'basket', rects: [[302, 588, 80, 40]] },
];

// id, group, key (spot id = matching key, or "basket" for decoys), art size, target box, snapRadius, normal start, easy start
// start: [x, y, rotation, layer?]  layer "back" = behind room-front.svg until first grabbed
const T = (spot, x, y) => ({ spot, x, y });
const items = [
  // --- hidden first (array order = stacking order of loose items, later on top) ---
  { id: 'book-blue', group: 'book', w: 24, h: 54, t: T('shelf-bottom-2', 304, 228), snap: 32, start: [86, 736, 72, 'back'] },
  { id: 'stocking-green', group: 'stocking', w: 40, h: 60, t: T('mantel-right', 322, 335), snap: 40, start: [168, 652, 88, 'back'] },
  { id: 'spinning-top', group: 'decoy', w: 30, h: 32, t: T('basket-2', 346, 560), snap: 40, decoy: true, start: [60, 678, 10, 'back'] },
  { id: 'card-tall', group: 'card', w: 24, h: 32, t: T('sill-narrow', 48, 212), snap: 28, start: null },
  { id: 'paper-ball', group: 'decoy', w: 30, h: 28, t: T('basket-1', 310, 562), snap: 40, decoy: true, start: null },
  // --- the rest ---
  { id: 'bauble-snow', group: 'bauble', w: 34, h: 40, t: T('tree-4', 88, 318), snap: 32, start: null },
  { id: 'bauble-red', group: 'bauble', w: 34, h: 40, t: T('tree-1', 70, 380), snap: 32, start: null },
  { id: 'bauble-gold', group: 'bauble', w: 34, h: 40, t: T('tree-2', 118, 428), snap: 32, start: null },
  { id: 'bauble-frost', group: 'bauble', w: 34, h: 40, t: T('tree-3', 60, 470), snap: 32, start: null },
  { id: 'book-red', group: 'book', w: 24, h: 54, t: T('shelf-top', 274, 156), snap: 32, start: null },
  { id: 'book-green', group: 'book', w: 24, h: 54, t: T('shelf-bottom-1', 276, 228), snap: 32, start: null },
  { id: 'mug-cocoa', group: 'mug', w: 42, h: 38, t: T('table-left', 132, 615), snap: 32, start: null },
  { id: 'mug-candy', group: 'mug', w: 42, h: 38, t: T('table-right', 228, 615), snap: 32, start: null },
  { id: 'stocking-red', group: 'stocking', w: 40, h: 60, t: T('mantel-left', 238, 335), snap: 36, start: null },
  { id: 'stocking-frost', group: 'stocking', w: 40, h: 60, t: T('mantel-mid', 280, 335), snap: 36, start: null },
  { id: 'gift-small', group: 'gift', w: 48, h: 44, t: T('under-tree-right', 142, 552), snap: 44, start: null },
  { id: 'candle-pillar', group: 'candle', w: 20, h: 24, t: T('mantel-candle', 203, 292), snap: 28, start: null },
  { id: 'photo-frame', group: 'frame', w: 30, h: 38, t: T('wall-frame', 172, 242), snap: 32, start: null },
  { id: 'teddy', group: 'teddy', w: 42, h: 46, t: T('armchair-seat', 6, 716), snap: 40, start: null },
  { id: 'toy-soldier', group: 'soldier', w: 26, h: 50, t: T('hearth-stand', 344, 506), snap: 32, start: null },
  { id: 'card-wide', group: 'card', w: 36, h: 26, t: T('sill-wide', 96, 218), snap: 28, start: [340, 290, 0] },
  { id: 'yarn-ball', group: 'decoy', w: 32, h: 30, t: T('basket-3', 318, 572), snap: 40, decoy: true, start: null },
  { id: 'ribbon-spool', group: 'decoy', w: 34, h: 28, t: T('basket-4', 344, 574), snap: 40, decoy: true, start: [200, 570, 0] },
  { id: 'gift-final', group: 'present', w: 72, h: 64, t: T('under-tree-center', 52, 566), snap: 52, start: null },
];
const EASY = new Set(['bauble-red', 'bauble-gold', 'book-red', 'book-green', 'mug-cocoa', 'stocking-red', 'gift-small', 'gift-final']);

// ---- automatic start packing for null starts (normal mode) ----
const ZONES = [[8, 566, 382, 808], [8, 560, 46, 662], [230, 290, 380, 316], [212, 530, 340, 572]]; // [x0, y0, x1, y1]: floor and rug; floor left of the present spot; mantel top (flat things); hearth
const START_GAP = Number(process.env.GAP ?? 6), TARGET_GAP = 8;
let seed = Number(process.env.SEED ?? 51); // 51: every start placed and the spread reviewed (F12)
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const tq = items.map((it) => corners({ ...it.t, width: it.w, height: it.h }));
const placed = [];
for (const it of items) if (it.start) placed.push({ it, q: corners({ x: it.start[0], y: it.start[1], width: it.w, height: it.h, rotation: it.start[2] }) });
const order = items.filter((it) => !it.start).sort((a, b) => b.w * b.h - a.w * a.h);
const allowOverlap = { 'card-tall': 'gift-final', 'paper-ball': 'teddy' }; // item-on-item occlusion: card-tall starts partly under the present
const ROTS = [-90, -70, -45, -25, -12, 0, 10, 22, 40, 65, 80];
const near = (q, p, g) => { const a = bbox(q), b = bbox(p); return a[0] - g <= b[2] && b[0] - g <= a[2] && a[1] - g <= b[3] && b[1] - g <= a[3]; };
const occl = occluders.filter((o) => o.id !== 'coffee-table').flatMap((o) => o.rects.map((r) => corners({ x: r[0], y: r[1], width: r[2], height: r[3] })));
for (const it of order) {
  const cands = [];
  for (const z of ZONES) for (let cy = z[1]; cy <= z[3]; cy += 4) for (let cx = z[0]; cx <= z[2]; cx += 4) {
    const x = Math.round(cx - it.w / 2), y = Math.round(cy - it.h / 2);
    const rots = it.id === 'gift-final' ? [-4, 4] : z[3] - z[1] < 40 ? [-90, 90] : ROTS;
    const rot = rots[Math.floor(rnd() * rots.length)];
    const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
    const bb = bbox(q);
    if (!ZONES.some((zz) => bb[0] >= zz[0] && bb[1] >= zz[1] && bb[2] <= zz[2] && bb[3] <= zz[3])) continue;
    if (tq.some((t) => near(q, t, TARGET_GAP) && gap(q, t) < TARGET_GAP)) continue;
    if (occl.some((o) => near(q, o, 0) && overlaps(q, o))) continue;
    let ming = 99, bad = false;
    for (const p of placed) {
      if (allowOverlap[it.id] === p.it.id || allowOverlap[p.it.id] === it.id) {
        // item-on-item: the lower one must stay >= 50 % visible with a >= 18 unit visible square
        const lowerIsMe = allowOverlap[it.id] === p.it.id;
        const lowerBox = lowerIsMe ? { x, y, width: it.w, height: it.h, rotation: rot } : { x: p.it.start[0], y: p.it.start[1], width: p.it.w, height: p.it.h, rotation: p.it.start[2] };
        const v = visibility(lowerBox, [lowerIsMe ? p.q : q]);
        if (v.fraction < 0.5 || v.square < 18) { bad = true; break; }
        continue;
      }
      if (!near(q, p.q, 40)) continue;
      const g = gap(q, p.q);
      if (g < START_GAP) { bad = true; break; }
      ming = Math.min(ming, g);
    }
    if (!bad) cands.push({ x, y, rot, q, score: ming + rnd() * 12 });
  }
  if (!cands.length) { console.error('could not place', it.id); it.start = [0, 0, 0]; continue; }
  cands.sort((m, n) => m.score - n.score);
  const c = cands[Math.floor(rnd() * Math.min(6, cands.length))];
  it.start = [c.x, c.y, c.rot];
  placed.push({ it, q: c.q });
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
const r = (n) => Math.round(n);
const json = {
  version: 2,
  _doc: 'Schema v2 (F12, docs/design/difficulty.md section 9). Coordinates are room.svg viewBox units; every box is x/y TOP-LEFT + width/height, rotation in degrees around the box centre. items[] order is the stacking order of loose items (later = on top). Run node design/tools/check-layout.mjs after any change.',
  viewBox: [0, 0, 390, 844],
  safePlayRect: { ...old.safePlayRect },
  layers: {
    room: 'assets/room.svg',
    lit: 'assets/room-lit.svg',
    front: 'assets/room-front.svg',
    _doc: 'Stack, bottom to top: room, dim overlay, lit, ghosts (easy) / hint ring (normal), items with layer "back" (loose start.layer back, and items placed in a spot with layer back), front, all other items, name tags, dragged item, sparkles, HUD.',
  },
  modes: {
    normal: { matching: 'key', ghosts: 'help', help: { idleMs: 25000, repeatMs: 20000, wrongDropsForRing: 2 }, timeTargetSec: 180 },
    easy: { matching: 'group', ghosts: 'always', help: null, timeTargetSec: 60 },
    _doc: 'matching key: a spot accepts an item when spot.key === item.key. matching group: when spot.group === item.group (v1 rule). Only spots whose item is in the level exist, except that basket slots accept any decoy.',
  },
  occluders: occluders.map((o) => ({ ...o, layer: 'front', ...(o.id === 'coffee-table' ? { itemsMayRest: true } : {}) })),
  startZones: ZONES.map(([x0, y0, x1, y1]) => ({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 })),
  order: 'any; the present (last: true) unlocks when every other item of the level is placed',
  items: items.map((it) => {
    const old1 = old.items.find((o) => o.id === it.id);
    const isBasket = it.t.spot.startsWith('basket');
    const o = {
      id: it.id,
      group: it.group,
      key: isBasket ? 'basket' : it.t.spot,
      art: `assets/items/${it.id}.svg`,
      ...(old1?.ghost ? { ghost: old1.ghost } : {}),
      width: it.w,
      height: it.h,
      ...(it.decoy ? { decoy: true } : {}),
      modes: EASY.has(it.id) ? ['normal', 'easy'] : ['normal'],
      target: { spot: it.t.spot, x: it.t.x, y: it.t.y, width: it.w, height: it.h, ...(isBasket ? { layer: 'back' } : {}) },
      snapRadius: it.snap,
      start: { x: r(it.start[0]), y: r(it.start[1]), rotation: r(it.start[2]), ...(it.start[3] ? { layer: it.start[3] } : {}), ...(allowOverlap[it.id] ? { under: allowOverlap[it.id] } : {}) },
      ...(it.easy ? { easy: { start: { x: it.easy[0], y: it.easy[1], rotation: it.easy[2] } } } : {}),
    };
    if (it.id === 'gift-final') Object.assign(o, { locked: true, last: true, bubble: present.bubble, lockBadge: present.lockBadge });
    return o;
  }),
};
writeFileSync(OUT, JSON.stringify(json, null, 2) + '\n');
console.log('targets.json v2:', json.items.length, 'items;', json.items.filter((i) => i.modes.includes('easy')).length, 'in easy');
for (const it of items) console.log(it.id.padEnd(16), JSON.stringify(it.start));
