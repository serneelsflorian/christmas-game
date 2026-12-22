// F13: writes design/scenes/attic/targets.json (schema version 2, docs/design/difficulty.md section 9) and keeps
// scene.json "dropped" in step with the layout's modes. Edit the tables here, then run
//   node design/scenes/attic/gen-room.mjs && node design/scenes/attic/gen-targets.mjs && node design/tools/check-layout.mjs attic
// Same rules and packer as the kitchen (design/scenes/kitchen/gen-targets.mjs); occluder and cue rects come from
// room-geom.json. Starts left as null are packed automatically on the floor (seeded, deterministic).
import { readFileSync, writeFileSync } from 'node:fs';
import { corners, gap, bbox, overlaps, startVisibility, HIDDEN_MAX } from '../../tools/geom.mjs';

const DIR = new URL('./', import.meta.url);
const geom = JSON.parse(readFileSync(new URL('room-geom.json', DIR), 'utf8'));
const lrPresent = JSON.parse(readFileSync(new URL('../../targets.json', DIR), 'utf8')).items.find((i) => i.id === 'gift-final');
const occluders = geom.occluders;

// The wicker basket: one spot for every decoy (target box = its opening; slots = where placed decoys are drawn, first free first).
const BASKET = { x: 314, y: 580, width: 70, height: 36 };
const LANT_Y = 258; // lantern spots' top (gen-room.mjs draws the hooks and cues for the same)
const SLOTS = [[316, 580], [348, 580], [326, 590], [344, 592]].map(([x, y]) => ({ x, y, width: 34, height: 32 }));

const T = (spot, x, y) => ({ spot, x, y });
const B = (spot) => ({ spot, ...BASKET, basket: true });
// id, group, art size, target (spot, x, y), snapRadius, normal start [x, y, rotation, layer?]
// Look-alike spots are 48 to 50 apart, so their snap radius is 24 to 25 (difficulty.md section 8). Unique things get a
// forgiving radius; the three toys on the shelf are separate one-spot groups (each silhouette fits one toy only).
// F13 review round 1: lantern spots moved 10 right (clear of the shortened peg rail); start rotations are spread
// (rotFor) and several starts moved off the floor onto real surfaces (rest: [zone, surface y, rotation, x preference]).
// follow: [leader, dx, dy, rotation] = a start.under pair packed as one unit with its leader (as in the kitchen).
const items = [
  // --- partly hidden (array order = stacking order of loose items, later on top) ---
  { id: 'hat-flake', group: 'hat', w: 32, h: 32, t: T('peg-flake', 98, 280), snap: 24, start: [80, 570, -66, 'back'] },
  { id: 'snow-globe', group: 'globe', w: 30, h: 34, t: T('shelf-globe', 198, 352), snap: 24, start: [150, 610, 74, 'back'] },
  { id: 'skates', group: 'skates', w: 40, h: 46, t: T('skates-nail', 222, 416), snap: 30, start: [20, 566, -24, 'back'] },
  { id: 'newspaper', group: 'decoy', w: 34, h: 28, t: B('basket'), snap: 40, decoy: true, start: null, follow: ['sled', -16, 22, 38] },
  { id: 'bubble-wrap', group: 'decoy', w: 36, h: 28, t: B('basket'), snap: 40, decoy: true, start: null, follow: ['scarf', 32, -12, -58] },
  // --- off-floor starts, resting on real surfaces (zone index, the surface's y, rotation, preferred x: 'left' | 'right' | number) ---
  { id: 'photo-album', group: 'album', w: 30, h: 42, t: T('album-gap', 106, 426), snap: 26, rest: [1, 232, 104, 'left'] },
  { id: 'music-box', group: 'musicbox', w: 38, h: 28, t: T('shelf-musicbox', 232, 358), snap: 24, rest: [2, 232, -36, 'right'] },
  { id: 'box-angels', group: 'box', w: 30, h: 28, t: T('slot-angels', 107, 346), snap: 24, rest: [3, 552, -26, 63] },
  { id: 'hat-zigzag', group: 'hat', w: 32, h: 32, t: T('peg-zigzag', 50, 280), snap: 24, rest: [3, 515, 82, 14] },
  { id: 'lantern-heart', group: 'lantern', w: 26, h: 40, t: T('hook-heart', 193, LANT_Y), snap: 25, rest: [4, 591, 108, 'right'] },
  { id: 'lantern-moon', group: 'lantern', w: 26, h: 40, t: T('hook-moon', 243, LANT_Y), snap: 25, rest: [5, 569, -68, 'left'] },
  { id: 'light-reel', group: 'reel', w: 34, h: 34, t: T('reel-holder', 262, 172), snap: 30, rest: [5, 569, 34, 'right'] },
    // --- the rest (packed on the floor; F13 review round 1: each with its own start rotation, so the floor shows a
  // spread of tilts, a few things on their side and two upside down, instead of the packer's bias to small tilts) ---
  { id: 'sled', group: 'sled', w: 96, h: 32, t: T('sled-hooks', 284, 262), snap: 36, start: null, rot: -21 },
  { id: 'scarf', group: 'scarf', w: 46, h: 56, t: T('form-neck', 307, 330), snap: 32, start: null, rot: 28 },
  { id: 'box-baubles', group: 'box', w: 30, h: 28, t: T('slot-baubles', 11, 346), snap: 24, start: null, rot: 38 },
  { id: 'box-lights', group: 'box', w: 30, h: 28, t: T('slot-lights', 59, 346), snap: 24, start: null, rot: -41 },
  { id: 'hat-dots', group: 'hat', w: 32, h: 32, t: T('peg-dots', 2, 280), snap: 24, start: null, rot: 136 },
  { id: 'lantern-star', group: 'lantern', w: 26, h: 40, t: T('hook-star', 143, LANT_Y), snap: 25, start: null, rot: -112 },
  { id: 'window-star', group: 'star', w: 34, h: 34, t: T('window-ribbon', 178, 168), snap: 30, start: null, rot: 33 },
  { id: 'wreath', group: 'wreath', w: 44, h: 44, t: T('wreath-nail', 86, 166), snap: 32, start: null, rot: 63 },
  { id: 'nutcracker', group: 'nutcracker', w: 22, h: 50, t: T('shelf-nutcracker', 166, 336), snap: 24, start: null, rot: 72 },
  { id: 'paper-tube', group: 'decoy', w: 46, h: 22, t: B('basket'), snap: 40, decoy: true, start: null, rot: 44 },
  { id: 'twine', group: 'decoy', w: 32, h: 28, t: B('basket'), snap: 40, decoy: true, start: null, rot: -152 },
  { id: 'gift-final', group: 'present', w: 72, h: 64, t: T('trunk-lid', 202, 526), snap: 52, start: null },
];
const EASY = new Set(['box-lights', 'hat-dots', 'lantern-star', 'window-star', 'wreath', 'sled', 'nutcracker', 'gift-final']);
const GHOSTS = { 'box-lights': 'ghost-box', 'hat-dots': 'ghost-hat', 'lantern-star': 'ghost-lantern', 'window-star': 'ghost-star', wreath: 'ghost-wreath', sled: 'ghost-sled', nutcracker: 'ghost-nutcracker', 'gift-final': 'ghost-gift-final' };
const LIT = { 'lantern-star': 'lit-lantern-star', 'lantern-heart': 'lit-lantern-heart', 'lantern-moon': 'lit-lantern-moon' };
const allowOverlap = Object.fromEntries(items.filter((i) => i.follow).map((i) => [i.id, i.follow[0]])); // key starts partly under the value
// easy: fixed start looks (F13 review round 1): the sled lies on the rug, the box of lights is tipped, the star turned
// half a point (36 deg = as far from upright as a five-point star gets)
const EASY_ROT = { sled: -22, 'box-lights': -30, 'window-star': 35, 'gift-final': 20 };

// Zones [x0, y0, x1, y1], real horizontal surfaces only (none nests in another, so check-layout's zone count is honest):
//   0 the floor (auto-packed starts, normal and easy)
//   1 top face of the collar beam, left of the wreath's spot      2 top face of the collar beam, right of the reel holder
//   3 the shelf unit's bottom compartment: its bottom board and the folded blankets on it
//   4 the trunk lid's left end (the lid is itemsMayRest) and the floor by the lamp
//   5 the floor along the back wall in front of the dress form, right of the trunk
// Not used: the tops of the toy shelf (y 318) and of the shelf unit (y 318) lie 20 and 6 units under the lantern and hat
// spots, less than any thing plus the 8-unit target clearance.
const ZONES = [[4, 558, 386, 808], [6, 176, 80, 232], [302, 176, 386, 232], [10, 476, 140, 552], [146, 470, 198, 596], [282, 470, 386, 573]];
const START_GAP = 6, TARGET_GAP = 8, FAR = Number(process.env.FAR ?? 150);
let seed = Number(process.env.SEED ?? 10); // 10: F13 review round 1 layout (every start placed, no level row on the rug); search with DRY=1 SEED=n
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const tq = items.map((it) => corners({ ...it.t, width: it.t.basket ? BASKET.width : it.w, height: it.t.basket ? BASKET.height : it.h }));
const cueQ = geom.cues.map((c) => corners({ x: c.rect[0], y: c.rect[1], width: c.rect[2], height: c.rect[3] }));
const centreT = (it) => it.t.basket ? [BASKET.x + BASKET.width / 2, BASKET.y + BASKET.height / 2] : [it.t.x + it.w / 2, it.t.y + it.h / 2];
const HIT = 44 / 0.787, HIT_MAX = Number(process.env.HIT ?? 0.25);
const hitBox = (q) => { const [x0, y0, x1, y1] = bbox(q); const w = Math.max(HIT, x1 - x0), h = Math.max(HIT, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; };
const hitOverlap = (qa, qb) => { const A = hitBox(qa), Bx = hitBox(qb); const ox = Math.min(A[2], Bx[2]) - Math.max(A[0], Bx[0]), oy = Math.min(A[3], Bx[3]) - Math.max(A[1], Bx[1]); return ox <= 0 || oy <= 0 ? 0 : (ox * oy) / Math.min((A[2] - A[0]) * (A[3] - A[1]), (Bx[2] - Bx[0]) * (Bx[3] - Bx[1])); };
const near = (q, p, g) => { const a = bbox(q), b = bbox(p); return a[0] - g <= b[2] && b[0] - g <= a[2] && a[1] - g <= b[3] && b[1] - g <= a[3]; };
const inZone = (bb, z) => bb[0] >= z[0] && bb[1] >= z[1] && bb[2] <= z[2] && bb[3] <= z[3];
const occl = occluders.filter((o) => !o.itemsMayRest).flatMap((o) => o.rects.map((r) => corners({ x: r[0], y: r[1], width: r[2], height: r[3] })));
const basketQ = occluders.filter((o) => o.id === 'basket').flatMap((o) => o.rects.map((r) => corners({ x: r[0], y: r[1], width: r[2], height: r[3] })));
// Start look (difficulty.md section 8, check-layout rule 15; F13 review round 1): real tilts of 24 to 46 deg, things at
// least as tall as wide may also lie on a side at 66 to 78 / 102 to 114 deg (never a square-looking +-90). Round or
// symmetric things: the star only turns 30 to 40 deg (it repeats every 72), the twine ball's turn is free.
const TILT = [-46, -40, -34, -28, -24, 24, 28, 34, 40, 46];
const SIDE = [-114, -106, -74, -66, 66, 74, 106, 114];
const rotFor = (it) => {
  if (it.id === 'window-star') return (rnd() < 0.5 ? -1 : 1) * (31 + Math.round(rnd() * 8));
  const opts = it.h >= it.w ? [...TILT, ...SIDE] : TILT;
  return opts[Math.floor(rnd() * opts.length)] + Math.round((rnd() - 0.5) * 4);
};
const okBase = (q, placedQ, gapTo, ocGap) => {
  if (tq.some((t) => near(q, t, TARGET_GAP) && gap(q, t) < TARGET_GAP)) return false;
  if (cueQ.some((c) => near(q, c, 0) && overlaps(q, c))) return false;
  if (occl.some((o) => near(q, o, ocGap) && gap(q, o) < ocGap)) return false;
  return !placedQ.some((p) => near(q, p, gapTo) && gap(q, p) < gapTo);
};
const placed = [];
for (const it of items) if (it.start) placed.push({ it, q: corners({ x: it.start[0], y: it.start[1], width: it.w, height: it.h, rotation: it.start[2] }) });
// things resting on a surface: the rotated box's lowest point sits on the surface (y), inside its zone
for (const it of items.filter((i) => i.rest)) {
  const [zi, sy, rot, pref] = it.rest, z = ZONES[zi];
  const cands = [];
  for (let x = z[0] - it.w; x <= z[2]; x += 1) {
    const q0 = corners({ x, y: 0, width: it.w, height: it.h, rotation: rot });
    const y = Math.floor(sy - bbox(q0)[3]);
    const q = corners({ x, y, width: it.w, height: it.h, rotation: rot }), bb = bbox(q);
    if (!inZone(bb, z)) continue;
    if (!okBase(q, placed.map((p) => p.q), START_GAP, 2)) continue;
    const [tx, ty] = centreT(it);
    if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < 100) continue;
    cands.push({ x, y, q, score: pref === 'left' ? bb[0] : pref === 'right' ? -bb[2] : Math.abs(bb[0] - pref) });
  }
  if (!cands.length) { console.error('could not rest', it.id); it.start = [0, 0, rot]; continue; }
  cands.sort((m, n) => m.score - n.score);
  it.start = [cands[0].x, cands[0].y, rot];
  placed.push({ it, q: cands[0].q });
}
// A follower (start.under its leader) is packed together with its leader: fixed offset and rotation (partly under it).
const followerOf = (it) => items.find((f) => f.follow && f.follow[0] === it.id);
const followQ = (f, x, y) => corners({ x: x + f.follow[1], y: y + f.follow[2], width: f.w, height: f.h, rotation: f.follow[3] });
const order = items.filter((it) => !it.start && !it.follow).sort((a, b) => (b.w * b.h + (followerOf(b) ? 1e4 : 0)) - (a.w * a.h + (followerOf(a) ? 1e4 : 0)));
const floorPlaced = () => placed.filter((p) => inZone(bbox(p.q), ZONES[0]));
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
  const z = ZONES[0];
  const fl = floorPlaced().map((p) => bbox(p.q));
  for (let cy = z[1]; cy <= z[3]; cy += 3) for (let cx = z[0]; cx <= z[2]; cx += 3) {
    const x = Math.round(cx - it.w / 2 + (rnd() - 0.5) * 4), y = Math.round(cy - it.h / 2 + (rnd() - 0.5) * 4);
    const rot = it.id === 'gift-final' ? -20 : it.rot ?? rotFor(it);
    if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < far) continue;
    const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
    const fo = followerOf(it), qs = fo ? [q, followQ(fo, x, y)] : [q];
    if (fo && Math.hypot(x + fo.follow[1] + fo.w / 2 - centreT(fo)[0], y + fo.follow[2] + fo.h / 2 - centreT(fo)[1]) < far) continue;
    if (!qs.every((qq) => inZone(bbox(qq), z))) continue;
    if (!qs.every((qq) => okBase(qq, [], 0, 5))) continue; // visible starts stay off the furniture art
    let ming = 99, bad = false;
    for (const p of placed) for (const qq of qs) {
      if (hitOverlap(qq, p.q) > HIT_MAX) { bad = true; break; }
      if (!near(qq, p.q, 60)) continue;
      const g = gap(qq, p.q);
      if (g < START_GAP) { bad = true; break; }
      ming = Math.min(ming, g);
    }
    if (bad) continue;
    // F13 review round 1: no tidy row along the rug's edge: penalise a bottom edge or centre level with a neighbour's
    const bb = bbox(q), cyq = (bb[1] + bb[3]) / 2;
    const rowy = fl.filter((b) => Math.abs(b[0] - bb[0]) < 140 && (Math.abs(b[3] - bb[3]) < 7 || Math.abs((b[1] + b[3]) / 2 - cyq) < 7)).length;
    cands.push({ x, y, rot, q, score: Math.min(ming, 40) + rowy * 14 + (bb[3] > 800 ? 10 : 0) + rnd() * 10 });
  }
  return cands;
}
// ---- easy starts: open floor only (in front of the furniture), airier (gap 14), nothing hidden, the start look of
// normal (rule 15), >= 150 units from the own spot where it fits (>= 100 always), >= 30 clear of the basket ----
{
  const placedE = [];
  for (const it of items.filter((i) => EASY.has(i.id)).sort((a, b) => (b.w * b.h + (b.id in EASY_ROT ? 1e4 : 0)) - (a.w * a.h + (a.id in EASY_ROT ? 1e4 : 0)))) {
    const z = [ZONES[0][0], 676, ZONES[0][2], ZONES[0][3]]; // the open floor in front of the furniture
    const [tx, ty] = centreT(it);
    let cands = [];
    for (const far of [150, 125, 100]) {
      cands = [];
      for (let cy = z[1]; cy <= z[3]; cy += 4) for (let cx = z[0]; cx <= z[2]; cx += 4) {
        const rot = EASY_ROT[it.id] ?? rotFor(it);
        const x = Math.round(cx - it.w / 2), y = Math.round(cy - it.h / 2);
        if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < far) continue;
        const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
        if (!inZone(bbox(q), z)) continue;
        if (!okBase(q, placedE, 14, 12)) continue; // well clear of the furniture art
        if (basketQ.some((o) => near(q, o, 30) && gap(q, o) < 30)) continue;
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
// spot because its look-alikes are decor). Same rule as the kitchen: the item's short side clamped to 32..52 units
// (the living room's v1 radii: book 32, stocking 40, small gift 44, present 52), capped at half the distance to the
// nearest other easy spot, then never below the item's normal radius. The floor wins over the cap: where the normal
// radius is above half that distance the easy radius equals the normal one and two zones can overlap (the kitchen's
// rolling pin). No attic item needs the floor, so no two attic easy zones overlap; server/scene.test.ts checks that
// no easy radius reaches another easy spot and that no two easy items of one group have overlapping zones.
const easyTargets = items.filter((i) => EASY.has(i.id) && !i.t.basket).map((i) => ({ id: i.id, x: i.t.x + i.w / 2, y: i.t.y + i.h / 2 }));
function easySnap(it) {
  const me = easyTargets.find((e) => e.id === it.id);
  const nearest = Math.min(...easyTargets.filter((e) => e !== me).map((e) => Math.hypot(e.x - me.x, e.y - me.y)));
  return Math.max(it.snap, Math.min(52, Math.max(32, Math.min(it.w, it.h)), Math.floor(nearest / 2)));
}
const json = {
  version: 2,
  _doc: 'F13 christmas attic (scene 3). Schema v2 (docs/design/difficulty.md section 9). Coordinates are room.svg viewBox units; every box is x/y TOP-LEFT + width/height, rotation in degrees around the box centre. items[] order is the stacking order of loose items (later = on top). Generated by design/scenes/attic/gen-targets.mjs; run node design/tools/check-layout.mjs attic after any change.',
  viewBox: [0, 0, 390, 844],
  safePlayRect: { x: 0, y: 112, width: 390, height: 698, _doc: 'Room units. Targets and start positions stay inside this rect. Room y 0-112 holds decor only (roof, string lights, top of the window); the header itself is sized in CSS px (safe-top + 60 px, see style guide section 6). Below room y 810 nothing is interactive (the trap door is decor). Starts stay inside startZones (normal) or the floor zone (easy).' },
  layers: {
    room: 'room.svg',
    lit: 'room-lit.svg',
    front: 'room-front.svg',
    _doc: 'Stack, bottom to top: room, dim overlay, lit, ghosts (easy) / hint ring (normal), easy decor items, items with layer "back" (loose start.layer back, and decoys placed in the basket), front, all other items, name tags, dragged item, sparkles, HUD.',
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
  basket: { key: 'basket', ...BASKET, slots: SLOTS, layer: 'back', _doc: 'The attic\'s basket is the wicker basket right of the trunk. A decoy dropped within its snapRadius of the box centre takes the first free slot in slots[] order and is drawn centred on that slot box, on layer back (between room.svg and room-front.svg, so it sticks out of the basket). A non-decoy dropped there glides back.' },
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
      target: it.t.basket ? { spot: 'basket', ...BASKET, layer: 'back' } : { spot: it.t.spot, x: it.t.x, y: it.t.y, width: it.w, height: it.h, ...(LIT[it.id] ? { lit: LIT[it.id] } : {}) },
      snapRadius: it.snap,
      start: { ...startOf(it), ...(allowOverlap[it.id] ? { under: allowOverlap[it.id] } : {}), ...(it.hidden ? { hidden: true } : {}) },
      ...(it.easy ? { easy: { start: { x: it.easy[0], y: it.easy[1], rotation: it.easy[2] }, snapRadius: easySnap(it) } } : (!it.decoy && !EASY.has(it.id) ? { easy: { decor: true } } : {})),
    };
    if (it.id === 'gift-final') Object.assign(o, {
      locked: true, last: true,
      bubble: { x: 238, y: 524, tail: 'down', _doc: "'Tap to open' bubble anchor: the tail tip, in room units (centre-top of the placed present minus 2), as in the living room. Clear of the lamp, the skates and the dress form." },
      lockBadge: lrPresent.lockBadge,
    });
    return o;
  }),
};
const DRY = !!process.env.DRY; // DRY=1: print only (seed search)
if (!DRY) writeFileSync(new URL('targets.json', DIR), JSON.stringify(json, null, 2) + '\n');
const sceneUrl = new URL('scene.json', DIR);
const scene = JSON.parse(readFileSync(sceneUrl, 'utf8'));
scene.dropped = { _doc: scene.dropped?._doc, normal: [], easy: json.items.filter((i) => !i.modes.includes('easy')).map((i) => i.id) };
if (!DRY) writeFileSync(sceneUrl, JSON.stringify(scene, null, 2) + '\n');
console.log('attic targets.json v2:', json.items.length, 'items;', json.items.filter((i) => i.modes.includes('easy')).length, 'in easy');
const dist = (s, it) => r(Math.hypot(s[0] + it.w / 2 - centreT(it)[0], s[1] + it.h / 2 - centreT(it)[1]));
for (const it of items) console.log(it.id.padEnd(14), JSON.stringify(it.start), (it.vis * 100).toFixed(0) + '% visible sq ' + it.sq, 'dist', dist(it.start, it), it.easy ? 'easy ' + JSON.stringify(it.easy) + ' dist ' + dist(it.easy, it) : '');
// seed search aid: floor starts' centre-y spread and the largest group level within 8 units
const fy = items.filter((i) => i.start && i.start[1] > 640 && !i.start[3]).map((i) => i.start[1] + i.h / 2).sort((a, b) => a - b);
console.log('floor starts', fy.length, 'centre y', fy.map(r).join(' '), 'max level group', Math.max(...fy.map((y) => fy.filter((v) => Math.abs(v - y) <= 8).length)));
