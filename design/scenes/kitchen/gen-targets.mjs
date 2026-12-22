// F13: writes design/scenes/kitchen/targets.json (schema version 2, docs/design/difficulty.md section 9) and keeps
// scene.json "dropped" in step with the layout's modes. Edit the tables here, then run
//   node design/scenes/kitchen/gen-room.mjs && node design/scenes/kitchen/gen-targets.mjs && node design/tools/check-layout.mjs kitchen
// Same rules and packer as design/tools/gen-targets.mjs (living room); occluder and cue rects come from room-geom.json.
// Starts left as null are packed automatically on the floor (seeded, deterministic).
import { readFileSync, writeFileSync } from 'node:fs';
import { corners, gap, bbox, overlaps, visibility, startVisibility, HIDDEN_MAX } from '../../tools/geom.mjs';

const DIR = new URL('./', import.meta.url);
const geom = JSON.parse(readFileSync(new URL('room-geom.json', DIR), 'utf8'));
const lrPresent = JSON.parse(readFileSync(new URL('../../targets.json', DIR), 'utf8')).items.find((i) => i.id === 'gift-final');
const occluders = geom.occluders;

// The crate: one spot for every decoy (target box = its opening; slots = where placed decoys are drawn, first free first).
const BASKET = { x: 308, y: 564, width: 76, height: 40 };
const SLOTS = [[311, 562], [345, 562], [319, 572], [339, 574]].map(([x, y]) => ({ x, y, width: 34, height: 32 }));

const T = (spot, x, y) => ({ spot, x, y });
const B = (spot) => ({ spot, ...BASKET, basket: true });
// id, group, art size, target (spot, x, y), snapRadius, normal start [x, y, rotation, layer?]
// Snap radius <= half the distance to the nearest spot of the same group (jars 42 apart, cutters 40, utensils 44, bowls 57 / 45).
// Unique things get a forgiving radius (the tea towel 44: anywhere on the oven bar's middle and right part).
const items = [
  // --- hidden first (array order = stacking order of loose items, later on top) ---
  { id: 'bowl-medium', group: 'bowl', w: 40, h: 26, t: T('mat-medium', 74, 398), snap: 22, start: [118, 668, -24, 'back'] },
  { id: 'cutter-tree', group: 'cutter', w: 30, h: 30, t: T('peg-tree', 202, 274), snap: 20, start: [236, 664, 28, 'back'] },
  { id: 'jar-cloves', group: 'jar', w: 24, h: 32, t: T('rack-3', 247, 190), snap: 21, start: [32, 684, 64, 'back'] },
  { id: 'recipe-card', group: 'card', w: 36, h: 46, t: T('fridge-clip', 336, 248), snap: 32, start: [300, 716, -28] },
  { id: 'ribbon-offcut', group: 'decoy', w: 34, h: 24, t: B('basket'), snap: 40, decoy: true, start: [186, 750, -30] },
  // --- the rest ---
  { id: 'tea-towel', group: 'towel', w: 28, h: 44, t: T('oven-bar', 212, 461), snap: 44, start: [318, 694, 34] },
  { id: 'egg-carton', group: 'decoy', w: 40, h: 24, t: B('basket'), snap: 40, decoy: true, start: [160, 764, -22] },
  { id: 'jar-cinnamon', group: 'jar', w: 24, h: 32, t: T('rack-1', 163, 190), snap: 21, start: null },
  { id: 'jar-ginger', group: 'jar', w: 24, h: 32, t: T('rack-2', 205, 190), snap: 21, start: [157, 602, 84] },
  { id: 'bowl-large', group: 'bowl', w: 50, h: 30, t: T('mat-large', 12, 394), snap: 26, start: null },
  { id: 'bowl-small', group: 'bowl', w: 30, h: 22, t: T('mat-small', 124, 402), snap: 22, start: null },
  { id: 'cutter-star', group: 'cutter', w: 30, h: 30, t: T('peg-star', 162, 274), snap: 20, start: null },
  { id: 'cutter-bell', group: 'cutter', w: 30, h: 30, t: T('peg-bell', 242, 274), snap: 20, start: [30, 202, 24] },
  { id: 'spoon', group: 'utensil', w: 22, h: 64, t: T('rail-spoon', 23, 284), snap: 22, start: null },
  { id: 'spatula', group: 'utensil', w: 22, h: 64, t: T('rail-spatula', 67, 284), snap: 22, start: null },
  { id: 'whisk', group: 'utensil', w: 22, h: 64, t: T('rail-whisk', 111, 284), snap: 22, start: null },
  { id: 'mitts', group: 'mitts', w: 40, h: 48, t: T('fridge-hook', 320, 376), snap: 32, start: null },
  { id: 'rolling-pin', group: 'pin', w: 106, h: 22, t: T('pin-brackets', 160, 322), snap: 36, start: null },
  { id: 'tin-lid', group: 'lid', w: 46, h: 20, t: T('cookie-tin', 237, 388), snap: 26, start: null },
  { id: 'candy-jar', group: 'candy', w: 28, h: 36, t: T('sill-doily', 106, 202), snap: 30, start: null },
  { id: 'baking-tray', group: 'tray', w: 64, h: 22, t: T('cooling-rack', 163, 392), snap: 32, start: null },
  { id: 'baking-paper', group: 'decoy', w: 30, h: 28, t: B('basket'), snap: 40, decoy: true, start: null },
  { id: 'paper-crown', group: 'decoy', w: 36, h: 24, t: B('basket'), snap: 40, decoy: true, start: null },
  { id: 'gift-final', group: 'present', w: 72, h: 64, t: T('table-mat', 202, 566), snap: 52, start: null },
];
const EASY = new Set(['jar-cinnamon', 'bowl-large', 'cutter-star', 'spoon', 'mitts', 'rolling-pin', 'baking-tray', 'gift-final']);
const GHOSTS = { 'jar-cinnamon': 'ghost-jar', 'bowl-large': 'ghost-bowl', 'cutter-star': 'ghost-cutter-star', spoon: 'ghost-spoon', mitts: 'ghost-mitts', 'rolling-pin': 'ghost-rolling-pin', 'baking-tray': 'ghost-tray', 'gift-final': 'ghost-gift-final' };
const allowOverlap = { 'recipe-card': 'tea-towel', 'ribbon-offcut': 'egg-carton' }; // key starts partly under the value

// Zones [x0, y0, x1, y1]: the floor; the window sill left of the doily (things lying on it); the table top between the
// gingerbread house and the present's mat. Auto-packed starts use the floor only.
const ZONES = [[8, 566, 382, 808], [12, 196, 98, 238], [144, 556, 194, 632]];
const START_GAP = 6, TARGET_GAP = 8, FAR = Number(process.env.FAR ?? 150);
let seed = Number(process.env.SEED ?? 1); // 1: every start placed, all >= 150 from their spot, hit overlaps <= 30 % (pairs with `under` 45 %)
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const tq = items.map((it) => corners({ ...it.t, width: it.t.basket ? BASKET.width : it.w, height: it.t.basket ? BASKET.height : it.h }));
const cueQ = geom.cues.map((c) => corners({ x: c.rect[0], y: c.rect[1], width: c.rect[2], height: c.rect[3] }));
const centreT = (it) => it.t.basket ? [BASKET.x + BASKET.width / 2, BASKET.y + BASKET.height / 2] : [it.t.x + it.w / 2, it.t.y + it.h / 2];
// hit boxes (check-layout rule 13): AABB of the rotated box padded to 44 CSS px at the smallest scale; keep overlaps small
const HIT = 44 / 0.787, HIT_MAX = Number(process.env.HIT ?? 0.3);
const hitBox = (q) => { const [x0, y0, x1, y1] = bbox(q); const w = Math.max(HIT, x1 - x0), h = Math.max(HIT, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; };
const hitOverlap = (qa, qb) => { const A = hitBox(qa), Bx = hitBox(qb); const ox = Math.min(A[2], Bx[2]) - Math.max(A[0], Bx[0]), oy = Math.min(A[3], Bx[3]) - Math.max(A[1], Bx[1]); return ox <= 0 || oy <= 0 ? 0 : (ox * oy) / Math.min((A[2] - A[0]) * (A[3] - A[1]), (Bx[2] - Bx[0]) * (Bx[3] - Bx[1])); };
const near = (q, p, g) => { const a = bbox(q), b = bbox(p); return a[0] - g <= b[2] && b[0] - g <= a[2] && a[1] - g <= b[3] && b[1] - g <= a[3]; };
const occl = occluders.filter((o) => !o.itemsMayRest).flatMap((o) => o.rects.map((r) => corners({ x: r[0], y: r[1], width: r[2], height: r[3] })));
const placed = [];
for (const it of items) if (it.start) placed.push({ it, q: corners({ x: it.start[0], y: it.start[1], width: it.w, height: it.h, rotation: it.start[2] }) });
const order = items.filter((it) => !it.start).sort((a, b) => b.w * b.h - a.w * a.h);
const ROTS = [-90, 90, -90, 90, 180, -24, 24, -32, 32, 62, -62];
for (const it of order) {
  const [tx, ty] = centreT(it);
  let cands = [];
  for (const far of [FAR, FAR * 0.75, 100]) { cands = place(it, tx, ty, far); if (cands.length) break; }
  if (!cands.length) { console.error('could not place', it.id); it.start = [0, 0, 0]; continue; }
  cands.sort((m, n) => m.score - n.score);
  const c = cands[Math.floor(rnd() * Math.min(4, cands.length))];
  it.start = [c.x, c.y, c.rot];
  placed.push({ it, q: c.q });
}
function place(it, tx, ty, far) {
  const cands = [];
  const z = ZONES[0];
  for (let cy = z[1]; cy <= z[3]; cy += 3) for (let cx = z[0]; cx <= z[2]; cx += 3) {
    const x = Math.round(cx - it.w / 2 + (rnd() - 0.5) * 4), y = Math.round(cy - it.h / 2 + (rnd() - 0.5) * 4);
    const rot = it.id === 'gift-final' ? 5 : ROTS[Math.floor(rnd() * ROTS.length)] + Math.round((rnd() - 0.5) * 8);
    if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < far) continue;
    const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
    const bb = bbox(q);
    if (bb[0] < z[0] || bb[1] < z[1] || bb[2] > z[2] || bb[3] > z[3]) continue;
    if (tq.some((t) => near(q, t, TARGET_GAP) && gap(q, t) < TARGET_GAP)) continue;
    if (cueQ.some((c) => near(q, c, 0) && overlaps(q, c))) continue;
    if (occl.some((o) => near(q, o, 2) && gap(q, o) < 2)) continue; // visible starts stay off the chair and the crate
    let ming = 99, bad = false;
    for (const p of placed) {
      if (hitOverlap(q, p.q) > HIT_MAX) { bad = true; break; }
      if (!near(q, p.q, 60)) continue;
      const g = gap(q, p.q);
      if (g < START_GAP) { bad = true; break; }
      ming = Math.min(ming, g);
    }
    if (!bad) cands.push({ x, y, rot, q, score: Math.min(ming, 40) + rnd() * 10 });
  }
  return cands;
}
// ---- easy starts: floor only, airier (gap 14), nothing hidden ----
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
      if (placedE.some((p) => near(q, p, 14) && gap(q, p) < 14)) continue;
      let ming = 99;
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
items.forEach((it, i) => { it.vis = vis[i].fraction; it.sq = vis[i].square; it.hidden = vis[i].fraction <= HIDDEN_MAX; });
const groupSize = (g) => items.filter((i) => i.group === g).length;
const helpOrder = [
  ...items.filter((i) => !i.hidden && !i.decoy && i.group !== 'present' && groupSize(i.group) === 1),
  ...items.filter((i) => !i.hidden && !i.decoy && groupSize(i.group) > 1),
  ...items.filter((i) => i.hidden && !i.decoy),
  ...items.filter((i) => i.decoy),
].map((i) => i.id);

const json = {
  version: 2,
  _doc: 'F13 christmas kitchen (scene 2). Schema v2 (docs/design/difficulty.md section 9). Coordinates are room.svg viewBox units; every box is x/y TOP-LEFT + width/height, rotation in degrees around the box centre. items[] order is the stacking order of loose items (later = on top). Generated by design/scenes/kitchen/gen-targets.mjs; run node design/tools/check-layout.mjs kitchen after any change.',
  viewBox: [0, 0, 390, 844],
  safePlayRect: { x: 0, y: 112, width: 390, height: 698, _doc: 'Room units. Targets and start positions stay inside this rect. Room y 0-112 holds decor only (garland, valance); the header itself is sized in CSS px (safe-top + 60 px, see style guide section 6). Below room y 810 nothing is interactive. Starts stay inside startZones (normal) or the floor zone (easy).' },
  layers: {
    room: 'room.svg',
    lit: 'room-lit.svg',
    front: 'room-front.svg',
    _doc: 'Stack, bottom to top: room, dim overlay, lit, ghosts (easy) / hint ring (normal), easy decor items, items with layer "back" (loose start.layer back, and decoys placed in the crate), front, all other items, name tags, dragged item, sparkles, HUD.',
  },
  modes: {
    normal: {
      matching: 'key', ghosts: 'never',
      help: { idleMs: 25000, repeatMs: 20000, wrongDropsForRing: 2, order: helpOrder, ring: { shape: 'rounded-rect', pad: 4, rx: 8 } },
      timeTargetSec: 180,
    },
    easy: { matching: 'group', ghosts: 'always', help: null, otherItems: 'decor', timeTargetSec: 60 },
    _doc: 'Same rules as the living room (design/targets.json modes._doc).',
  },
  basket: { key: 'basket', ...BASKET, slots: SLOTS, layer: 'back', _doc: 'The kitchen\'s basket is the wooden crate by the fridge. A decoy dropped within its snapRadius of the box centre takes the first free slot in slots[] order and is drawn centred on that slot box, on layer back (between room.svg and room-front.svg, so it sticks out of the crate). A non-decoy dropped there glides back.' },
  occluders: occluders.map((o) => ({ ...o, layer: 'front' })),
  cues: geom.cues,
  startZones: ZONES.map(([x0, y0, x1, y1]) => ({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 })),
  order: 'any; the present (last: true) unlocks when every other item of the level is placed',
  items: items.map((it) => {
    const o = {
      id: it.id,
      group: it.group,
      key: it.t.basket ? 'basket' : it.t.spot,
      art: `items/${it.id}.svg`,
      ...(EASY.has(it.id) ? { ghost: `targets/${GHOSTS[it.id]}.svg` } : {}),
      width: it.w,
      height: it.h,
      ...(it.decoy ? { decoy: true } : {}),
      modes: EASY.has(it.id) ? ['normal', 'easy'] : ['normal'],
      target: it.t.basket ? { spot: 'basket', ...BASKET, layer: 'back' } : { spot: it.t.spot, x: it.t.x, y: it.t.y, width: it.w, height: it.h },
      snapRadius: it.snap,
      start: { ...startOf(it), ...(allowOverlap[it.id] ? { under: allowOverlap[it.id] } : {}), ...(it.hidden ? { hidden: true } : {}) },
      ...(it.easy ? { easy: { start: { x: it.easy[0], y: it.easy[1], rotation: it.easy[2] } } } : (!it.decoy && !EASY.has(it.id) ? { easy: { decor: true } } : {})),
    };
    if (it.id === 'gift-final') Object.assign(o, {
      locked: true, last: true,
      bubble: { x: 238, y: 564, tail: 'down', _doc: "'Tap to open' bubble anchor: the tail tip, in room units (centre-top of the placed present minus 2), as in the living room. Clear of the cookie tin and the crate." },
      lockBadge: lrPresent.lockBadge,
    });
    return o;
  }),
};
writeFileSync(new URL('targets.json', DIR), JSON.stringify(json, null, 2) + '\n');
// scene.json "dropped" follows the layout's modes (check-layout fails otherwise)
const sceneUrl = new URL('scene.json', DIR);
const scene = JSON.parse(readFileSync(sceneUrl, 'utf8'));
scene.dropped = { _doc: scene.dropped?._doc, normal: [], easy: json.items.filter((i) => !i.modes.includes('easy')).map((i) => i.id) };
writeFileSync(sceneUrl, JSON.stringify(scene, null, 2) + '\n');
console.log('kitchen targets.json v2:', json.items.length, 'items;', json.items.filter((i) => i.modes.includes('easy')).length, 'in easy');
for (const it of items) console.log(it.id.padEnd(14), JSON.stringify(it.start), (it.vis * 100).toFixed(0) + '% visible sq ' + it.sq, 'dist', r(Math.hypot(it.start[0] + it.w / 2 - centreT(it)[0], it.start[1] + it.h / 2 - centreT(it)[1])), it.easy ? 'easy ' + JSON.stringify(it.easy) : '');
