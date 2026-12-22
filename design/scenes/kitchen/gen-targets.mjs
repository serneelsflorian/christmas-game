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
// F13 review: the crate is x 300-386 (front rim y 590); back-row slots stick out well above the rim, front row >= 18 units.
const BASKET = { x: 304, y: 562, width: 78, height: 40 };
const SLOTS = [[306, 552], [346, 552], [318, 563], [340, 565]].map(([x, y]) => ({ x, y, width: 34, height: 32 }));

const T = (spot, x, y) => ({ spot, x, y });
const B = (spot) => ({ spot, ...BASKET, basket: true });
// id, group, art size, target (spot, x, y), snapRadius, normal start [x, y, rotation, layer?]
// Snap radius <= half the distance to the nearest spot of the same group (jars 48 apart, cutters 48, utensils 50, bowls 57 / 45).
// Unique things get a forgiving radius (the tea towel 48 from the middle of the oven bar: anywhere on the bar).
// Jars: the label plate is fixed to the shelf lip under its slot, its centre 23 from the jar's centre (inside the snap).
const items = [
  // --- hidden first (array order = stacking order of loose items, later on top) ---
  { id: 'bowl-medium', group: 'bowl', w: 40, h: 26, t: T('mat-medium', 74, 398), snap: 22, start: [118, 657, -22, 'back'] },
  { id: 'cutter-tree', group: 'cutter', w: 30, h: 30, t: T('peg-tree', 202, 274), snap: 24, start: [236, 659, 200, 'back'] },
  { id: 'jar-cloves', group: 'jar', w: 24, h: 32, t: T('rack-3', 253, 189), snap: 24, start: [16, 684, 64, 'back'] },
  { id: 'recipe-card', group: 'card', w: 36, h: 46, t: T('fridge-clip', 336, 248), snap: 32, start: null, follow: ['tea-towel', -18, 22, -28] },
  { id: 'ribbon-offcut', group: 'decoy', w: 34, h: 24, t: B('basket'), snap: 40, decoy: true, start: null, follow: ['egg-carton', 26, -14, -30] },
  // --- the rest ---
  { id: 'tea-towel', group: 'towel', w: 28, h: 44, t: T('oven-bar', 192, 461), snap: 48, start: null, rot: 34 },
  { id: 'egg-carton', group: 'decoy', w: 40, h: 24, t: B('basket'), snap: 40, decoy: true, start: null, rot: -22 },
  // off-floor starts (F13 review): on the window sill, on top of the spice rack, on the table top, on the chair seat.
  // Rule 16 (toast clear): no start's rotated box above room y 142, so the fridge top is out and only a utensil lying
  // flat (exactly on its side, 22 units thick) fits on the rack top (board at y 165): whisk and spatula, heads apart.
  { id: 'jar-cinnamon', group: 'jar', w: 24, h: 32, t: T('rack-1', 157, 189), snap: 24, start: null },
  { id: 'jar-ginger', group: 'jar', w: 24, h: 32, t: T('rack-2', 205, 189), snap: 24, start: [157, 600, 84] },
  { id: 'bowl-large', group: 'bowl', w: 50, h: 30, t: T('mat-large', 12, 394), snap: 26, start: null },
  { id: 'bowl-small', group: 'bowl', w: 30, h: 22, t: T('mat-small', 124, 402), snap: 22, start: null },
  { id: 'cutter-star', group: 'cutter', w: 30, h: 30, t: T('peg-star', 154, 274), snap: 24, start: null },
  { id: 'cutter-bell', group: 'cutter', w: 30, h: 30, t: T('peg-bell', 250, 274), snap: 24, start: [9, 208, 92] },
  { id: 'spoon', group: 'utensil', w: 22, h: 64, t: T('rail-spoon', 15, 284), snap: 25, start: null },
  { id: 'spatula', group: 'utensil', w: 22, h: 64, t: T('rail-spatula', 65, 284), snap: 25, start: [244, 122, -90] },
  { id: 'whisk', group: 'utensil', w: 22, h: 64, t: T('rail-whisk', 115, 284), snap: 25, start: [168, 122, 90] },
  { id: 'mitts', group: 'mitts', w: 40, h: 48, t: T('fridge-hook', 320, 376), snap: 32, start: null },
  { id: 'rolling-pin', group: 'pin', w: 106, h: 22, t: T('pin-brackets', 160, 322), snap: 36, start: null },
  { id: 'tin-lid', group: 'lid', w: 46, h: 20, t: T('cookie-tin', 237, 388), snap: 26, start: [49, 212, -24] },
  { id: 'candy-jar', group: 'candy', w: 28, h: 36, t: T('sill-doily', 106, 202), snap: 30, start: null },
  { id: 'baking-tray', group: 'tray', w: 64, h: 22, t: T('cooling-rack', 163, 392), snap: 32, start: null },
  { id: 'baking-paper', group: 'decoy', w: 30, h: 28, t: B('basket'), snap: 40, decoy: true, start: [9, 633, 28] },
  { id: 'paper-crown', group: 'decoy', w: 36, h: 24, t: B('basket'), snap: 40, decoy: true, start: null },
  { id: 'gift-final', group: 'present', w: 72, h: 64, t: T('table-mat', 202, 566), snap: 52, start: null },
];
const EASY = new Set(['jar-cinnamon', 'bowl-large', 'cutter-star', 'spoon', 'mitts', 'rolling-pin', 'baking-tray', 'gift-final']);
const GHOSTS = { 'jar-cinnamon': 'ghost-jar', 'bowl-large': 'ghost-bowl', 'cutter-star': 'ghost-cutter-star', spoon: 'ghost-spoon', mitts: 'ghost-mitts', 'rolling-pin': 'ghost-rolling-pin', 'baking-tray': 'ghost-tray', 'gift-final': 'ghost-gift-final' };
const allowOverlap = { 'recipe-card': 'tea-towel', 'ribbon-offcut': 'egg-carton' }; // key starts partly under the value

// Zones [x0, y0, x1, y1] (F13 review: none nests in another, so check-layout's zone count is honest; the tablecloth's
// hanging drape is in no zone and is no longer itemsMayRest):
//   0 floor and rug in front of the table (below the drape's scallops)   1 floor right of the table, by the crate
//   2 floor under the table and the chair (only layer-back starts, hidden behind the drape or the chair seat)
//   3 window sill (left of the doily)   4 table top between the gingerbread house and the present's mat
//   5 top board of the spice rack (y 142-165: rule 16 keeps starts below room y 142, so only a utensil lying flat fits)
//   6 the chair seat (in front of the chair back). The fridge top (y < 142) is no zone since rule 16.
// Auto-packed starts (normal and easy) use the floor zones 0 and 1 only.
const ZONES = [[8, 670, 382, 808], [308, 642, 384, 808], [8, 634, 306, 706], [8, 200, 100, 241], [146, 596, 194, 630], [144, 142, 290, 165], [0, 624, 54, 670]];
const FLOOR = [ZONES[0], ZONES[1]];
const START_GAP = 6, TARGET_GAP = 8, FAR = Number(process.env.FAR ?? 150);
let seed = Number(process.env.SEED ?? 39); // 39: every start placed (rule 16 layout; was 46 before); search with DRY=1 SEED=n
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const tq = items.map((it) => corners({ ...it.t, width: it.t.basket ? BASKET.width : it.w, height: it.t.basket ? BASKET.height : it.h }));
const cueQ = geom.cues.map((c) => corners({ x: c.rect[0], y: c.rect[1], width: c.rect[2], height: c.rect[3] }));
const centreT = (it) => it.t.basket ? [BASKET.x + BASKET.width / 2, BASKET.y + BASKET.height / 2] : [it.t.x + it.w / 2, it.t.y + it.h / 2];
// hit boxes (check-layout rule 13): AABB of the rotated box padded to 44 CSS px at the smallest scale; keep overlaps small
const HIT = 44 / 0.787, HIT_MAX = Number(process.env.HIT ?? 0.3);
const hitBox = (q) => { const [x0, y0, x1, y1] = bbox(q); const w = Math.max(HIT, x1 - x0), h = Math.max(HIT, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; };
const hitOverlap = (qa, qb) => { const A = hitBox(qa), Bx = hitBox(qb); const ox = Math.min(A[2], Bx[2]) - Math.max(A[0], Bx[0]), oy = Math.min(A[3], Bx[3]) - Math.max(A[1], Bx[1]); return ox <= 0 || oy <= 0 ? 0 : (ox * oy) / Math.min((A[2] - A[0]) * (A[3] - A[1]), (Bx[2] - Bx[0]) * (Bx[3] - Bx[1])); };
const near = (q, p, g) => { const a = bbox(q), b = bbox(p); return a[0] - g <= b[2] && b[0] - g <= a[2] && a[1] - g <= b[3] && b[1] - g <= a[3]; };
const inZone = (bb, zs) => zs.some((z) => bb[0] >= z[0] && bb[1] >= z[1] && bb[2] <= z[2] && bb[3] <= z[3]);
const occl = occluders.flatMap((o) => o.rects.map((r) => corners({ x: r[0], y: r[1], width: r[2], height: r[3] })));
// Start look (difficulty.md section 8, check-layout rule 15): >= 20 deg off square, or a tall thing lying on its side.
// Bowls are tipped over (150-160 deg), never square upside down; long things never stand upright.
const OFF = [-58, -46, -36, -27, 27, 36, 46, 58, 154, -154, 158, -158];
const rotFor = (it) => {
  if (it.id === 'gift-final') return 4 + Math.round(rnd() * 2);
  const opts = it.h > it.w ? [...OFF, 90, -90, 90, -90] : OFF;
  const r = opts[Math.floor(rnd() * opts.length)] + Math.round((rnd() - 0.5) * 6);
  if (Math.abs(Math.abs(r) - 90) <= 8) return r; // lying on its side (tall things only)
  const m = ((r % 90) + 90) % 90; // keep >= 20 deg off square after the jitter
  return m < 20 ? r + (20 - m) : m > 70 ? r - (m - 70) : r;
};
const placed = [];
for (const it of items) if (it.start) placed.push({ it, q: corners({ x: it.start[0], y: it.start[1], width: it.w, height: it.h, rotation: it.start[2] }) });
// A follower (start.under its leader) is packed together with its leader: fixed offset and rotation (partly under it).
const followerOf = (it) => items.find((f) => f.follow && f.follow[0] === it.id);
const followQ = (f, x, y) => corners({ x: x + f.follow[1], y: y + f.follow[2], width: f.w, height: f.h, rotation: f.follow[3] });
const order = items.filter((it) => !it.start && !it.follow).sort((a, b) => (b.w * b.h + (followerOf(b) ? 1e4 : 0)) - (a.w * a.h + (followerOf(a) ? 1e4 : 0)));
for (const it of order) {
  const [tx, ty] = centreT(it);
  let cands = [];
  for (const far of [FAR, FAR * 0.75, 100]) { cands = place(it, tx, ty, far); if (cands.length) break; }
  if (!cands.length) { console.error('could not place', it.id); it.start = [0, 0, 0]; continue; }
  cands.sort((m, n) => m.score - n.score);
  const c = cands[Math.floor(rnd() * Math.min(4, cands.length))];
  it.start = [c.x, c.y, c.rot];
  placed.push({ it, q: c.q });
  const fo = followerOf(it);
  if (fo) { fo.start = [c.x + fo.follow[1], c.y + fo.follow[2], fo.follow[3]]; placed.push({ it: fo, q: followQ(fo, c.x, c.y) }); }
}
function place(it, tx, ty, far) {
  const cands = [];
  for (let cy = 566; cy <= 808; cy += 3) for (let cx = 8; cx <= 384; cx += 3) {
    const x = Math.round(cx - it.w / 2 + (rnd() - 0.5) * 4), y = Math.round(cy - it.h / 2 + (rnd() - 0.5) * 4);
    const rot = it.rot ?? rotFor(it);
    if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < far) continue;
    const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
    const fo = followerOf(it), qs = fo ? [q, followQ(fo, x, y)] : [q];
    if (fo && Math.hypot(x + fo.follow[1] + fo.w / 2 - centreT(fo)[0], y + fo.follow[2] + fo.h / 2 - centreT(fo)[1]) < far) continue;
    if (!qs.every((qq) => inZone(bbox(qq), FLOOR))) continue;
    if (qs.some((qq) => tq.some((t) => near(qq, t, TARGET_GAP) && gap(qq, t) < TARGET_GAP))) continue;
    if (qs.some((qq) => cueQ.some((c) => near(qq, c, 0) && overlaps(qq, c)))) continue;
    if (qs.some((qq) => occl.some((o) => near(qq, o, 2) && gap(qq, o) < 2))) continue; // visible starts stay off the table, chair and crate
    let ming = 99, bad = false;
    for (const p of placed) for (const qq of qs) {
      if (hitOverlap(qq, p.q) > HIT_MAX) { bad = true; break; }
      if (!near(qq, p.q, 60)) continue;
      const g = gap(qq, p.q);
      if (g < START_GAP) { bad = true; break; }
      ming = Math.min(ming, g);
    }
    if (!bad) cands.push({ x, y, rot, q, score: Math.min(ming, 40) + rnd() * 10 });
  }
  return cands;
}
// ---- easy starts: floor and rug only (zones 0 and 1), airier (gap 14), nothing hidden, same start look and
// distance rules as normal (>= 100 from the own spot, 150 where it fits) ----
{
  const placedE = [];
  for (const it of items.filter((i) => EASY.has(i.id)).sort((a, b) => b.w * b.h - a.w * a.h)) {
    const [tx, ty] = centreT(it);
    let cands = [];
    for (const far of [150, 125, 100]) {
      cands = [];
      for (let cy = 566; cy <= 808; cy += 4) for (let cx = 8; cx <= 384; cx += 4) {
        const rot = rotFor(it);
        const x = Math.round(cx - it.w / 2), y = Math.round(cy - it.h / 2);
        if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < far) continue;
        const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
        if (!inZone(bbox(q), FLOOR)) continue;
        if (tq.some((t) => near(q, t, TARGET_GAP) && gap(q, t) < TARGET_GAP)) continue;
        if (cueQ.some((c) => near(q, c, 0) && overlaps(q, c))) continue;
        if (occl.some((o) => near(q, o, 2) && gap(q, o) < 2)) continue;
        if (placedE.some((p) => near(q, p, 14) && gap(q, p) < 14)) continue;
        if (placedE.some((p) => hitOverlap(q, p) > 0.25)) continue;
        let ming = 99;
        for (const p of placedE) ming = Math.min(ming, gap(q, p));
        cands.push({ x, y, rot, q, score: -Math.min(ming, 60) + rnd() * 30 });
      }
      if (cands.length) break;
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

// Easy snap radius (F12/PR 36: easy keeps generous v1-style radii; group matching, and in easy every group has one
// spot because its look-alikes are decor). The living room's v1 radii follow the item's short side, 32 to 52 units
// (book 32, stocking 40, small gift 44, present 52); same rule here: the short side clamped to 32..52, capped at half
// the distance to the nearest other easy spot, then never below the normal radius. The floor wins over the cap: where
// the normal radius is above half that distance the easy radius equals the normal one, so the cap alone does not
// keep easy snap zones apart: the rolling pin keeps its normal 36 though half the distance to the star cutter's spot
// is 31, so their zones overlap by 5 units. Harmless here (different groups, and in easy matching is by group, so
// each finds only its own spot); server/scene.test.ts checks that no easy radius reaches another easy spot and that
// no two easy items of one group have overlapping zones.
const easyTargets = items.filter((i) => EASY.has(i.id) && !i.t.basket).map((i) => ({ id: i.id, x: i.t.x + i.w / 2, y: i.t.y + i.h / 2 }));
function easySnap(it) {
  const me = easyTargets.find((e) => e.id === it.id);
  const nearest = Math.min(...easyTargets.filter((e) => e !== me).map((e) => Math.hypot(e.x - me.x, e.y - me.y)));
  return Math.max(it.snap, Math.min(52, Math.max(32, Math.min(it.w, it.h)), Math.floor(nearest / 2)));
}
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
      ...(it.easy ? { easy: { start: { x: it.easy[0], y: it.easy[1], rotation: it.easy[2] }, snapRadius: easySnap(it) } } : (!it.decoy && !EASY.has(it.id) ? { easy: { decor: true } } : {})),
    };
    if (it.id === 'gift-final') Object.assign(o, {
      locked: true, last: true,
      bubble: { x: 238, y: 564, tail: 'down', _doc: "'Tap to open' bubble anchor: the tail tip, in room units (centre-top of the placed present minus 2), as in the living room. Clear of the cookie tin and the crate." },
      lockBadge: lrPresent.lockBadge,
    });
    return o;
  }),
};
const DRY = !!process.env.DRY; // DRY=1: print only (seed search)
if (!DRY) writeFileSync(new URL('targets.json', DIR), JSON.stringify(json, null, 2) + '\n');
// scene.json "dropped" follows the layout's modes (check-layout fails otherwise)
const sceneUrl = new URL('scene.json', DIR);
const scene = JSON.parse(readFileSync(sceneUrl, 'utf8'));
scene.dropped = { _doc: scene.dropped?._doc, normal: [], easy: json.items.filter((i) => !i.modes.includes('easy')).map((i) => i.id) };
if (!DRY) writeFileSync(sceneUrl, JSON.stringify(scene, null, 2) + '\n');
console.log('kitchen targets.json v2:', json.items.length, 'items;', json.items.filter((i) => i.modes.includes('easy')).length, 'in easy');
const dist = (s, it) => r(Math.hypot(s[0] + it.w / 2 - centreT(it)[0], s[1] + it.h / 2 - centreT(it)[1]));
for (const it of items) console.log(it.id.padEnd(14), JSON.stringify(it.start), (it.vis * 100).toFixed(0) + '% visible sq ' + it.sq, 'dist', dist(it.start, it), it.easy ? 'easy ' + JSON.stringify(it.easy) + ' dist ' + dist(it.easy, it) : '');
