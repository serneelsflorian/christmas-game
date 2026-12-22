// F13: writes design/scenes/porch/targets.json (schema version 2, docs/design/difficulty.md section 9) and keeps
// scene.json "dropped" in step with the layout's modes. Edit the tables here, then run
//   node design/scenes/porch/gen-room.mjs && node design/scenes/porch/gen-targets.mjs && node design/tools/check-layout.mjs porch
// Same rules and packer as the attic (design/scenes/attic/gen-targets.mjs); spot boxes come from art.mjs (SPOT), occluder
// and cue rects from room-geom.json. Things with a rot are packed automatically on the garden snow and the path (seeded,
// deterministic, >= 150 from their spot; LOOSE=1 allows 112 and 100), away from the fir, the posts and the snowman.
// DRY=1 SEED=n prints the layout and the spread report without writing (seed search).
import { readFileSync, writeFileSync } from 'node:fs';
import { corners, gap, bbox, overlaps, startVisibility, HIDDEN_MAX } from '../../tools/geom.mjs';
import { SPOT } from './art.mjs';

const DIR = new URL('./', import.meta.url);
const geom = JSON.parse(readFileSync(new URL('room-geom.json', DIR), 'utf8'));
const lrPresent = JSON.parse(readFileSync(new URL('../../targets.json', DIR), 'utf8')).items.find((i) => i.id === 'gift-final');
const occluders = geom.occluders;

// The wicker basket in the garden: one spot for every decoy (target box = its opening; slots = where placed decoys are drawn).
const BASKET = { x: 300, y: 744, width: 76, height: 32 };
const SLOTS = [[302, 742], [338, 742], [310, 750], [330, 752]].map(([x, y]) => ({ x, y, width: 36, height: 30 }));

const T = (spot) => { const [x, y] = SPOT[spot]; return { spot, x, y }; };
const B = () => ({ spot: 'basket', ...BASKET, basket: true });
const sz = (spot) => ({ w: SPOT[spot][2], h: SPOT[spot][3] });
// id, group, art size (= its spot's size), target, snapRadius, and one of:
//   start: [x, y, rotation, layer?]          hand-placed (the four starts behind the front layer)
//   rest: [zone, surface y, rotation, x pref] resting on a real surface: the rotated box's lowest point sits on the
//                                            surface, inside the zone; x pref 'left' | 'right' | a number
//   follow: [leader, dx, dy, rotation]       a start.under pair, packed as one unit with its leader (as in the attic)
//   rot: rotation                            packed on the garden snow or the path (zones 0 to 2), seeded
// Look-alike spots are 48 to 52 apart, so their snap radius is 24. The shovel's radius (56, F13 review round 1) covers its
// whole drawn length (116); the sled's 40 covers all but 2 units at each end, and its rope loop marks the spot too.
// F13 review round 1: per-thing start rotations (only the sled and two pairs of wellies lie on their side near +-90,
// with a few degrees of jitter; everything else 20 to 70 or 110 to 160 deg; the round wreath turns its bow and loop
// well away from hanging); 9 of 24 starts off the snow (deck, steps, window box, bench seat); the garden split into
// left snow / path / right snow so the zone count is honest; strays with no porch home (paper bag, seashell).
const items = [
  // --- partly hidden behind the front layer (array order = stacking order of loose items, later on top) ---
  { id: 'welly-small', group: 'welly', ...sz('tray-small'), t: T('tray-small'), snap: 24, start: [262, 392, -86, 'back'] },
  { id: 'mitten-diamond', group: 'mitten', ...sz('peg-diamond'), t: T('peg-diamond'), snap: 24, start: [8, 628, 34, 'back'] },
  { id: 'orn-stripes', group: 'ornament', ...sz('fir-stripes'), t: T('fir-stripes'), snap: 24, start: [284, 654, 128, 'back'] },
  { id: 'seashell', group: 'decoy', w: 30, h: 28, t: B(), snap: 40, decoy: true, start: [42, 658, -28, 'back'] },
  { id: 'pinecone', group: 'decoy', w: 26, h: 34, t: B(), snap: 40, decoy: true, start: [88, 650, 124, 'back'] },
  { id: 'paper-bag', group: 'decoy', w: 32, h: 36, t: B(), snap: 40, decoy: true, follow: ['sled', 33, 42, 34] },
  // --- off the snow, resting on real surfaces (zone, surface y, rotation, x pref); with the welly under the bench,
  // 9 of 24 starts are off the garden ---
  { id: 'welly-mid', group: 'welly', ...sz('tray-mid'), t: T('tray-mid'), snap: 24, rest: [3, 469, 112, 352] },
  { id: 'orn-dots', group: 'ornament', ...sz('fir-dots'), t: T('fir-dots'), snap: 24, rest: [3, 469, 156, 'right'] },
  { id: 'carrot', group: 'carrot', ...sz('snowman-nose'), t: T('snowman-nose'), snap: 24, rest: [6, 375, -24, 'right'] },
  { id: 'mitten-star', group: 'mitten', ...sz('peg-star'), t: T('peg-star'), snap: 24, rest: [5, 257, -22, 276] },
  { id: 'cocoa-cup', group: 'decoy', w: 26, h: 32, t: B(), snap: 40, decoy: true, rest: [5, 257, 22, 'right'] },
  { id: 'mitten-heart', group: 'mitten', ...sz('peg-heart'), t: T('peg-heart'), snap: 24, rest: [5, 257, 156, 318] },
  { id: 'bird-feeder', group: 'feeder', ...sz('feeder-hook'), t: T('feeder-hook'), snap: 28, rest: [4, 559, 156, 'left'] },
  { id: 'orn-flake', group: 'ornament', ...sz('fir-flake'), t: T('fir-flake'), snap: 24, rest: [4, 529, 24, 'right'] },
  // --- packed on the garden snow and the path ---
  { id: 'sled', group: 'sled', ...sz('post-sled'), t: T('post-sled'), snap: 40, rot: 86 },
  { id: 'welly-big', group: 'welly', ...sz('tray-big'), t: T('tray-big'), snap: 24, rot: 94 },
  { id: 'coal-buttons', group: 'buttons', ...sz('snowman-front'), t: T('snowman-front'), snap: 24, rot: -64 },
  { id: 'top-hat', group: 'hat', ...sz('snowman-head'), t: T('snowman-head'), snap: 28, rot: 26 },
  { id: 'wreath', group: 'wreath', ...sz('door-nail'), t: T('door-nail'), snap: 32, rot: 160 },
  { id: 'lantern', group: 'lantern', ...sz('post-cap'), t: T('post-cap'), snap: 26, rot: 112 },
  { id: 'scarf', group: 'scarf', ...sz('snowman-neck'), t: T('snowman-neck'), snap: 30, rot: -22 },
  { id: 'cushion', group: 'cushion', ...sz('bench-ties'), t: T('bench-ties'), snap: 30, rot: -32 },
  { id: 'shovel', group: 'shovel', ...sz('shovel-hook'), t: T('shovel-hook'), snap: 56, rot: -26 },
  { id: 'gift-final', group: 'present', ...sz('doormat'), t: T('doormat'), snap: 52, rot: -20 },
];
const EASY = new Set(['mitten-heart', 'welly-big', 'orn-flake', 'wreath', 'top-hat', 'carrot', 'sled', 'gift-final']);
const GHOSTS = { 'mitten-heart': 'ghost-mitten', 'welly-big': 'ghost-welly', 'orn-flake': 'ghost-ornament', wreath: 'ghost-wreath', 'top-hat': 'ghost-hat', carrot: 'ghost-carrot', sled: 'ghost-sled', 'gift-final': 'ghost-gift-final' };
const LIT = { lantern: 'lit-lantern' };
const allowOverlap = Object.fromEntries(items.filter((i) => i.follow).map((i) => [i.id, i.follow[0]])); // key starts partly under the value
// easy: fixed start looks, all >= 20 deg off square (F13 review round 1: the mitten and the bauble no longer lie at 90)
const EASY_ROT = { 'mitten-heart': -38, 'orn-flake': 32, sled: 62, wreath: 36, 'top-hat': 24, carrot: 28, 'welly-big': -30, 'gift-final': 20 };

// Zones [x0, y0, x1, y1], real horizontal surfaces only (none nests in another, so check-layout's zone count is honest):
//   0 garden snow left of the path   1 the stone path   2 garden snow right of the path (packed starts: 0 to 2, y >= 566)
//   3 the porch deck (y 400 to 470; the box starts at 384 for the boots standing under the bench)
//   4 the three steps   5 the window box (lowest point on its soil line, y 257)   6 the bench seat's right half (y 375)
// Not used (F13 review round 1): the left newel cap (a thing on it mirrors the lantern's cap and reads as placed).
const ZONES = [[0, 560, 160, 808], [116, 560, 274, 808], [236, 560, 390, 808], [0, 384, 390, 480], [140, 470, 250, 562], [252, 196, 380, 258], [300, 340, 382, 378]];
const PACK = [0, 1, 2];
// room art in the garden that is not a front-layer occluder: the fir crown, the newel posts, the snowman
const NOGO = [[4, 474, 130, 630], [118, 474, 146, 592], [244, 474, 272, 592], [286, 520, 394, 696]].map(([x0, y0, x1, y1]) => corners({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 }));
const START_GAP = 6, TARGET_GAP = 8, FAR = Number(process.env.FAR ?? 150), SPREAD = Number(process.env.SPREAD ?? 0), DENS = Number(process.env.DENS ?? 4);
let seed = Number(process.env.SEED ?? 33); // 33: F13 review round 1 layout (every start placed, every packed start >= 150 from its spot; at most 11 starts, 7 of them visible, in any 200 x 200 window); search with DRY=1 SEED=n
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const tq = items.map((it) => corners({ ...it.t, width: it.t.basket ? BASKET.width : it.w, height: it.t.basket ? BASKET.height : it.h }));
const cueQ = geom.cues.map((c) => corners({ x: c.rect[0], y: c.rect[1], width: c.rect[2], height: c.rect[3] }));
const centreT = (it) => it.t.basket ? [BASKET.x + BASKET.width / 2, BASKET.y + BASKET.height / 2] : [it.t.x + it.w / 2, it.t.y + it.h / 2];
const HIT = 44 / 0.787, HIT_MAX = Number(process.env.HIT ?? 0.3);
const hitBox = (q) => { const [x0, y0, x1, y1] = bbox(q); const w = Math.max(HIT, x1 - x0), h = Math.max(HIT, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; };
const hitOverlap = (qa, qb) => { const A = hitBox(qa), Bx = hitBox(qb); const ox = Math.min(A[2], Bx[2]) - Math.max(A[0], Bx[0]), oy = Math.min(A[3], Bx[3]) - Math.max(A[1], Bx[1]); return ox <= 0 || oy <= 0 ? 0 : (ox * oy) / Math.min((A[2] - A[0]) * (A[3] - A[1]), (Bx[2] - Bx[0]) * (Bx[3] - Bx[1])); };
const near = (q, p, g) => { const a = bbox(q), b = bbox(p); return a[0] - g <= b[2] && b[0] - g <= a[2] && a[1] - g <= b[3] && b[1] - g <= a[3]; };
const inZone = (bb, z) => bb[0] >= z[0] && bb[1] >= z[1] && bb[2] <= z[2] && bb[3] <= z[3];
const occl = occluders.filter((o) => !o.itemsMayRest).flatMap((o) => o.rects.map((r) => corners({ x: r[0], y: r[1], width: r[2], height: r[3] })));
const basketQ = occluders.filter((o) => o.id === 'basket').flatMap((o) => o.rects.map((r) => corners({ x: r[0], y: r[1], width: r[2], height: r[3] })));
const okBase = (q, placedQ, gapTo, ocGap) => {
  if (tq.some((t) => near(q, t, TARGET_GAP) && gap(q, t) < TARGET_GAP)) return false;
  if (cueQ.some((c) => near(q, c, 0) && overlaps(q, c))) return false;
  if (occl.some((o) => near(q, o, ocGap) && gap(q, o) < ocGap)) return false;
  if (NOGO.some((o) => near(q, o, 0) && overlaps(q, o))) return false;
  return !placedQ.some((p) => near(q, p, gapTo) && gap(q, p) < gapTo);
};
const placed = [];
for (const it of items) if (it.start) placed.push({ it, q: corners({ x: it.start[0], y: it.start[1], width: it.w, height: it.h, rotation: it.start[2] }) });
for (const it of items.filter((i) => i.rest)) {
  const [zi, sy, rot, pref] = it.rest, z = ZONES[zi];
  const cands = [];
  for (let x = z[0] - it.w; x <= z[2]; x += 1) {
    const q0 = corners({ x, y: 0, width: it.w, height: it.h, rotation: rot });
    const y = Math.floor(sy - bbox(q0)[3]);
    const q = corners({ x, y, width: it.w, height: it.h, rotation: rot }), bb = bbox(q);
    if (!inZone(bb, z)) continue;
    if (!okBase(q, placed.map((p) => p.q), START_GAP, 2)) continue;
    if (placed.some((p) => hitOverlap(q, p.q) > HIT_MAX)) continue;
    const [tx, ty] = centreT(it);
    if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < 100) continue;
    cands.push({ x, y, q, score: pref === 'left' ? bb[0] : pref === 'right' ? -bb[2] : Math.abs((bb[0] + bb[2]) / 2 - pref) });
  }
  if (!cands.length) { console.error('could not rest', it.id); it.start = [0, 0, rot]; continue; }
  cands.sort((m, n) => m.score - n.score);
  it.start = [cands[0].x, cands[0].y, rot];
  placed.push({ it, q: cands[0].q });
}
// packed starts; a follower (start.under its leader) is packed together with its leader: fixed offset and rotation
const followerOf = (it) => items.find((f) => f.follow && f.follow[0] === it.id);
const followQ = (f, x, y) => corners({ x: x + f.follow[1], y: y + f.follow[2], width: f.w, height: f.h, rotation: f.follow[3] });
const ctr = (q) => { const b = bbox(q); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
// the long shovel first (only the path is tall enough for it), then the sled with its follower, then by size
const prio = (it) => it.w * it.h + (it.id === 'shovel' ? 2e4 : 0) + (followerOf(it) ? 1e4 : 0);
const order = items.filter((it) => !it.start && !it.follow).sort((a, b) => prio(b) - prio(a));
for (const it of order) {
  const [tx, ty] = centreT(it);
  let cands = [];
  for (const far of [FAR, ...(process.env.LOOSE ? [FAR * 0.75, 100] : [])]) { cands = place(it, tx, ty, far); if (cands.length) break; }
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
  const rot = it.rot;
  for (const zi of PACK) {
    const z = [ZONES[zi][0], Math.max(566, ZONES[zi][1]), ZONES[zi][2], ZONES[zi][3]];
    for (let cy = z[1]; cy <= z[3]; cy += 3) for (let cx = z[0]; cx <= z[2]; cx += 3) {
      const x = Math.round(cx - it.w / 2 + (rnd() - 0.5) * 4), y = Math.round(cy - it.h / 2 + (rnd() - 0.5) * 4);
      if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < far) continue;
      const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
      const fo = followerOf(it), qs = fo ? [q, followQ(fo, x, y)] : [q];
      if (fo && Math.hypot(x + fo.follow[1] + fo.w / 2 - centreT(fo)[0], y + fo.follow[2] + fo.h / 2 - centreT(fo)[1]) < far) continue;
      if (!qs.every((qq) => inZone(bbox(qq), z))) continue;
      if (!qs.every((qq) => okBase(qq, [], 0, 5))) continue; // visible starts stay off the furniture art
      if (fo && basketQ.some((o) => near(qs[1], o, 30))) continue;
      let ming = 99, bad = false;
      for (const p of placed) for (const qq of qs) {
        if (hitOverlap(qq, p.q) > HIT_MAX) { bad = true; break; }
        if (!near(qq, p.q, 60)) continue;
        const g = gap(qq, p.q);
        if (g < START_GAP) { bad = true; break; }
        ming = Math.min(ming, g);
      }
      if (bad) continue;
      // spread (F13 review round 1): penalise neighbours within 100 (centres) and a row level with a neighbour
      const [qx, qy] = ctr(q), bb = bbox(q);
      const dens = placed.filter((p) => { const [px, py] = ctr(p.q); return Math.hypot(px - qx, py - qy) < 100; }).length;
      const pcs = placed.map((p) => ctr(p.q)).concat(fo ? [ctr(qs[1])] : []);
      let win = 0;
      for (let wx = qx - 195; wx <= qx; wx += 15) for (let wy = qy - 195; wy <= qy; wy += 15) win = Math.max(win, pcs.filter(([px, py]) => px >= wx && px < wx + 200 && py >= wy && py < wy + 200).length + 1);
      const rowy = placed.filter((p) => { const b = bbox(p.q); return Math.abs(b[0] - bb[0]) < 140 && (Math.abs(b[3] - bb[3]) < 7 || Math.abs((b[1] + b[3]) / 2 - qy) < 7); }).length;
      cands.push({ x, y, rot, q, score: (SPREAD ? -Math.min(ming, 30) : Math.min(ming, 40)) + dens * DENS + rowy * 10 + Math.max(0, win - 8) * 40 + rnd() * 10 });
    }
  }
  return cands;
}
// ---- easy starts: open snow in front (and the path), airier (gap 14), nothing hidden, >= 20 deg off square,
// >= 150 units from the own spot (>= 100 always), >= 30 clear of the basket ----
{
  const placedE = [];
  for (const it of items.filter((i) => EASY.has(i.id)).sort((a, b) => b.w * b.h - a.w * a.h)) {
    const z = [0, 640, 390, 808];
    const [tx, ty] = centreT(it);
    let cands = [];
    for (const far of [150, 125, 100]) {
      cands = [];
      for (let cy = z[1]; cy <= z[3]; cy += 4) for (let cx = z[0]; cx <= z[2]; cx += 4) {
        const rot = EASY_ROT[it.id];
        const x = Math.round(cx - it.w / 2), y = Math.round(cy - it.h / 2);
        if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < far) continue;
        const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
        if (!inZone(bbox(q), z) || !PACK.some((zi) => inZone(bbox(q), ZONES[zi]))) continue;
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
// spot because its look-alikes are decor). Same rule as the kitchen and the attic: the item's short side clamped to
// 32..52 units (the living room's v1 radii: book 32, stocking 40, small gift 44, present 52), capped at half the
// distance to the nearest other easy spot, then never below the item's normal radius. The floor wins over the cap:
// where the normal radius is above half that distance the easy radius equals the normal one and two zones can overlap
// (the kitchen's rolling pin). server/scene.test.ts checks that no easy radius reaches another easy spot and that no
// two easy items of one group have overlapping zones.
const easyTargets = items.filter((i) => EASY.has(i.id) && !i.t.basket).map((i) => ({ id: i.id, x: i.t.x + i.w / 2, y: i.t.y + i.h / 2 }));
// Raised minimums (F13 tester, PR 44): the carrot is the smallest easy drop; 32 still stays short of the top hat's
// spot (34 away). Easy matches by group and every easy group has one spot, so the overlap with the hat's zone
// cannot snap anything to the wrong spot. A minimum may never reach another easy spot (checked below).
const EASY_SNAP_MIN = { carrot: 32 };
function easySnap(it) {
  const me = easyTargets.find((e) => e.id === it.id);
  const nearest = Math.min(...easyTargets.filter((e) => e !== me).map((e) => Math.hypot(e.x - me.x, e.y - me.y)));
  const r = Math.max(it.snap, EASY_SNAP_MIN[it.id] ?? 0, Math.min(52, Math.max(32, Math.min(it.w, it.h)), Math.floor(nearest / 2)));
  if (r >= nearest) throw new Error(`easy snapRadius ${r} of ${it.id} reaches another easy spot (${nearest.toFixed(1)})`);
  return r;
}
const json = {
  version: 2,
  _doc: 'F13 snowy porch (scene 4). Schema v2 (docs/design/difficulty.md section 9). Coordinates are room.svg viewBox units; every box is x/y TOP-LEFT + width/height, rotation in degrees around the box centre. items[] order is the stacking order of loose items (later = on top). Generated by design/scenes/porch/gen-targets.mjs; run node design/tools/check-layout.mjs porch after any change.',
  viewBox: [0, 0, 390, 844],
  safePlayRect: { x: 0, y: 112, width: 390, height: 698, _doc: 'Room units. Targets and start positions stay inside this rect. Room y 0-112 holds decor only (sky, snowy porch roof, string lights); the header itself is sized in CSS px (safe-top + 60 px, see style guide section 6). Below room y 810 nothing is interactive (the path runs on as decor). Starts stay inside startZones (normal) or the open snow (easy).' },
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
  basket: { key: 'basket', ...BASKET, slots: SLOTS, layer: 'back', _doc: 'The porch\'s basket is the wicker basket in the snow below the snowman. A decoy dropped within its snapRadius of the box centre takes the first free slot in slots[] order and is drawn centred on that slot box, on layer back (between room.svg and room-front.svg, so it sticks out of the basket). A non-decoy dropped there glides back.' },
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
      bubble: { x: it.t.x + it.w / 2, y: it.t.y - 2, tail: 'down', _doc: "'Tap to open' bubble anchor: the tail tip, in room units (centre-top of the placed present minus 2), as in the living room. Over the door, clear of the wreath." },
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
console.log('porch targets.json v2:', json.items.length, 'items;', json.items.filter((i) => i.modes.includes('easy')).length, 'in easy');
for (const it of items) console.log(it.id.padEnd(14), JSON.stringify(it.start), (it.vis * 100).toFixed(0) + '% visible sq ' + it.sq, 'dist', r(Math.hypot(it.start[0] + it.w / 2 - centreT(it)[0], it.start[1] + it.h / 2 - centreT(it)[1])), it.easy ? 'easy ' + JSON.stringify(it.easy) : '');
// spread report (F13 review round 1): most start centres in any 200 x 200 window, starts near +-90, starts per zone
{
  const cs = items.map((it) => { const q = corners({ x: it.start[0], y: it.start[1], width: it.w, height: it.h, rotation: it.start[2] }); return { id: it.id, c: ctr(q), bb: bbox(q) }; });
  let best = [0];
  for (let x = -100; x <= 390; x += 5) for (let y = 100; y <= 810; y += 5) { const n = cs.filter((o) => o.c[0] >= x && o.c[0] < x + 200 && o.c[1] >= y && o.c[1] < y + 200); if (n.length > best[0]) best = [n.length, x, y, n.map((o) => o.id).join(' ')]; }
  const side = items.filter((it) => { const r = ((it.start[2] % 180) + 180) % 180; return Math.abs(r - 90) <= 5; }).map((it) => it.id + ' ' + it.start[2]);
  const perZone = ZONES.map((z) => cs.filter((o) => inZone(o.bb, z)).length);
  console.log('max starts in a 200x200 window', best[0], 'at', best[1], best[2], '(' + best[3] + ')');
  // build rule (later check-layout rule 16): no start's rotated box top and no target top above room y 142 (toasts)
  const tops = [...cs.map((o) => o.bb[1]), ...items.filter((it) => it.easy).map((it) => bbox(corners({ x: it.easy[0], y: it.easy[1], width: it.w, height: it.h, rotation: it.easy[2] }))[1]), ...items.map((it) => it.t.y)];
  console.log('highest start or target top y', Math.round(Math.min(...tops)), Math.min(...tops) < 142 ? 'ABOVE 142: FIX' : '(>= 142)');
  console.log('near +-90:', side.length, side.join(', '), '| per zone', perZone.join(' '), '| garden (y >= 560)', cs.filter((o) => o.c[1] >= 560).length);
}
