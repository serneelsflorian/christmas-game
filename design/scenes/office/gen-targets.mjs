// F20: writes design/scenes/office/targets.json (schema version 2, docs/design/difficulty.md section 9) and keeps
// scene.json "dropped" in step with the layout's modes. Edit the tables here, then run
//   node design/scenes/office/gen-room.mjs && node design/scenes/office/gen-targets.mjs && node design/tools/check-layout.mjs office
// Same rules and packer as the bedroom (design/scenes/bedroom/gen-targets.mjs, F13 review round 1): hand-placed hidden
// starts, off-floor things rested on their surface (`rest`), the rest packed on the floor with a no-row penalty and a
// hit-box limit; a start.under pair is packed as one (`follow`). Spot boxes come from art.mjs (SPOT), occluder and cue
// rects from room-geom.json. DRY=1 SEED=n prints without writing, for a seed search.
// Toast rule (build, later check-layout rule 16): no start (rotated bounding-box top, normal and easy) and no target top
// may be above room y TOP_MIN (142): the toasts sit under the header. This file fails loudly when one is.
import { readFileSync, writeFileSync } from 'node:fs';
import { corners, gap, bbox, overlaps, startVisibility, HIDDEN_MAX } from '../../tools/geom.mjs';
import { SPOT } from './art.mjs';

const DIR = new URL('./', import.meta.url);
const geom = JSON.parse(readFileSync(new URL('room-geom.json', DIR), 'utf8'));
const lrPresent = JSON.parse(readFileSync(new URL('../../targets.json', DIR), 'utf8')).items.find((i) => i.id === 'gift-final');
const occluders = geom.occluders;
const TOP_MIN = 142;

// The open waste bin in the front right corner: one spot for every decoy (target box = its opening; slots = where placed
// decoys are drawn, first free first, on layer back so they stick out of the bin's front).
const BASKET = { x: 312, y: 706, width: 68, height: 32 };
const SLOTS = [[310, 704], [344, 704], [320, 714], [338, 716]].map(([x, y]) => ({ x, y, width: 36, height: 30 }));

const T = (spot) => { const [x, y] = SPOT[spot]; return { spot, x, y }; };
const B = () => ({ spot: 'basket', ...BASKET, basket: true });
const sz = (spot) => ({ w: SPOT[spot][2], h: SPOT[spot][3] });
// id, group, art size (= its spot's size), target, snapRadius, start.
//   start: [x, y, rotation, layer?] hand-placed; rest: [zone, surface y, rotation, x preference ('left' | 'right' | x)];
//   follow: [leader, dx, dy, rotation] = a start.under pair packed with its leader; otherwise packed on the floor with rot.
//   side: 'L' / 'R' = a packed floor start whose centre lies left of x SIDE_L / right of x SIDE_R (spread the floor
//   starts left and right).
// Look-alike spots are 48 apart (binders, mugs: snap 24) or 56 to 80 (ornaments: snap 24). Decoys 40, present 52.
const items = [
  // --- partly hidden (array order = stacking order of loose items, later on top) ---
  { id: 'binder-checks', group: 'binder', ...sz('gap-checks'), t: T('gap-checks'), snap: 24, start: [270, 624, -112, 'back'] },
  // review A12 / B11: -44, so it lies >= 40 deg off the snowflake mug's 36
  { id: 'mug-waves', group: 'mug', ...sz('hook-waves'), t: T('hook-waves'), snap: 24, start: [294, 756, -44, 'back'] },
  // review round 1: the orange fir mug and the poinsettia are tucked behind the beanbag (front left), so the floor holds
  // 12 visible starts and no 200 x 200 window more than 8
  { id: 'mug-fir', group: 'mug', ...sz('hook-fir'), t: T('hook-fir'), snap: 24, start: [60, 757, -124, 'back'] },
  { id: 'poinsettia', group: 'poinsettia', ...sz('sill-saucer'), t: T('sill-saucer'), snap: 28, start: [8, 750, -28, 'back'] },
  { id: 'calendar', group: 'calendar', ...sz('calendar-nail'), t: T('calendar-nail'), snap: 30, start: [206, 532, 24, 'back'] },
  { id: 'memo-ball', group: 'decoy', w: 28, h: 26, t: B(), snap: 40, decoy: true, start: null, follow: ['coffee-jug', 22, 24, 30] },
  { id: 'crisp-packet', group: 'decoy', w: 30, h: 26, t: B(), snap: 40, decoy: true, start: null, follow: ['gift-final', -16, 44, -36] },
  // --- off the floor, resting on real surfaces [zone, surface y, rotation, x preference] ---
  { id: 'orn-icicle', group: 'ornament', ...sz('orn-icicle'), t: T('orn-icicle'), snap: 24, rest: [1, 296, 74, 'left'] },
  { id: 'dry-pen', group: 'decoy', w: 40, h: 20, t: B(), snap: 40, decoy: true, rest: [2, 296, -22, 'right'] },
  { id: 'orn-heart', group: 'ornament', ...sz('orn-heart'), t: T('orn-heart'), snap: 24, rest: [3, 424, 118, 'left'] },
  // review B8: on the seat (zone 4 is the seat only), its brim sunk into the cushion, the tip leaning on the backrest
  { id: 'santa-hat', group: 'hat', ...sz('hat-hook'), t: T('hat-hook'), snap: 28, rest: [4, 522, -22, 'left'] },
  // printer lid: hand-placed (review F20) so the mouse sits 7 units further from the right screen edge; the lid has no
  // room for more with the paper roll at its left end (start gap 6, both bottoms on the lid at y 537)
  { id: 'paper-roll', group: 'roll', ...sz('roll-holder'), t: T('roll-holder'), snap: 28, start: [299, 505, -24] },
  { id: 'mouse', group: 'mouse', ...sz('mousepad'), t: T('mousepad'), snap: 24, start: [358, 507, -40] },
  // --- the rest, packed on the floor; each with its own start rotation (tilts 20 to 60, sides 65 to 80 / 100 to 115) ---
  // review round 1 (A6 / B1): every packed floor start has a side, 8 left (with the two start.under followers) and 7
  // right of x SIDE_MID; with the fir mug and the poinsettia behind the beanbag the visible floor starts end at 6 / 6
  { id: 'orn-bauble', group: 'ornament', ...sz('orn-bauble'), t: T('orn-bauble'), snap: 24, start: null, rot: 128, side: 'L' },
  { id: 'desk-lamp', group: 'lamp', ...sz('lamp-base'), t: T('lamp-base'), snap: 28, start: null, rot: 72, side: 'L' },
  { id: 'coffee-jug', group: 'jug', ...sz('hot-plate'), t: T('hot-plate'), snap: 26, start: null, rot: -58, side: 'L' },
  { id: 'keyboard', group: 'keyboard', ...sz('desk-mat'), t: T('desk-mat'), snap: 34, start: null, rot: 34, side: 'R' },
  { id: 'binder-dots', group: 'binder', ...sz('gap-dots'), t: T('gap-dots'), snap: 24, start: null, rot: -66, side: 'L' },
  { id: 'binder-slash', group: 'binder', ...sz('gap-slash'), t: T('gap-slash'), snap: 24, start: null, rot: 106, side: 'R' },
  { id: 'mug-flake', group: 'mug', ...sz('hook-flake'), t: T('hook-flake'), snap: 24, start: null, rot: 36, side: 'R' },
  { id: 'paper-ream', group: 'ream', ...sz('paper-drawer'), t: T('paper-drawer'), snap: 28, start: null, rot: -26, side: 'R' },
  // review A9: a pulled christmas cracker (plain christmas rubbish) replaces the rubber band ball
  { id: 'cracker', group: 'decoy', w: 40, h: 22, t: B(), snap: 40, decoy: true, start: null, rot: 42, side: 'R' },
  // a five-point star repeats every 72 deg and is mirror-symmetric every 36 deg: 54 is 18 off its nearest symmetric
  // pose, the most a five-point star can be (and 36 off square); easy uses -54
  { id: 'tree-star', group: 'star', ...sz('tree-top'), t: T('tree-top'), snap: 24, start: null, rot: 54, side: 'R' },
  { id: 'gift-final', group: 'present', ...sz('gift-rug'), t: T('gift-rug'), snap: 52, start: null, rot: 16, side: 'L' },
];
const EASY = new Set(['tree-star', 'santa-hat', 'keyboard', 'coffee-jug', 'mug-flake', 'binder-dots', 'orn-icicle', 'gift-final']);
const GHOSTS = { 'tree-star': 'ghost-star', 'santa-hat': 'ghost-hat', keyboard: 'ghost-keyboard', 'coffee-jug': 'ghost-jug', 'mug-flake': 'ghost-mug', 'binder-dots': 'ghost-binder', 'orn-icicle': 'ghost-ornament', 'gift-final': 'ghost-gift-final' };
const LIT = { 'desk-lamp': 'lit-lamp' };
const allowOverlap = Object.fromEntries(items.filter((i) => i.follow).map((i) => [i.id, i.follow[0]]));
// easy: fixed start looks (rule 15: >= 20 deg off square, or a tall thing on its side, never within 5 of +-90)
const EASY_ROT = { 'tree-star': -54, 'santa-hat': 28, keyboard: -26, 'coffee-jug': 34, 'mug-flake': -32, 'binder-dots': 68, 'orn-icicle': -42, 'gift-final': 20 };

// Zones [x0, y0, x1, y1], real horizontal surfaces only, none nests in another, none above room y TOP_MIN:
//   0 the carpet (auto-packed starts, normal and easy)
//   1 / 2 the window sill, left / right of the poinsettia's saucer (zone 1 starts at x 122, on the visible sill; A13)
//   3 the counter top, left of the coffee machine
//   4 the office chair's seat (front layer, itemsMayRest), clamped to the seat (review B8): a thing's bottom sits in the
//     seat's depth (y 512 to 524) and nothing reaches the upper backrest (above y 466)
//   5 the printer's lid (on the printer cabinet)
//   6 the carpet behind the chair's base (layer back)
//   7 the carpet behind the printer cabinet (layer back)
//   8 the carpet behind the bin (layer back)
//   9 the carpet behind the beanbag (layer back; review round 1)
// The tops of the binder shelf and the coffee machine are not zones: a thing lying there would reach above room y 142
// or onto a mug spot.
const ZONES = [[2, 552, 388, 808], [122, 236, 160, 297], [214, 236, 262, 297], [254, 376, 326, 425], [184, 466, 272, 524], [296, 496, 392, 537], [176, 520, 282, 612], [240, 590, 392, 714], [252, 742, 392, 808], [0, 700, 124, 808]];
const START_GAP = 6, TARGET_GAP = 8, FAR = Number(process.env.FAR ?? 150);
let seed = Number(process.env.SEED ?? 14); // seed search, review round 1 (DRY=1 SEED=n)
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
const binQ = [corners({ x: geom.bin.x, y: geom.bin.y - 12, width: geom.bin.w, height: 82 })];
const okBase = (q, placedQ, gapTo, ocGap) => {
  if (tq.some((t) => near(q, t, TARGET_GAP) && gap(q, t) < TARGET_GAP)) return false;
  if (cueQ.some((c) => near(q, c, 0) && overlaps(q, c))) return false;
  if (occl.some((o) => near(q, o, ocGap) && gap(q, o) < ocGap)) return false;
  return !placedQ.some((p) => near(q, p, gapTo) && gap(q, p) < gapTo);
};
// ---- extra constraints on the packed (floor) starts, normal and easy (the bedroom's review round 1 lessons) ----
// the tree-top star keeps >= 60 clear of the present's rug (A1 / B2)
const rugCue = geom.cues.find((c) => c.id === 'gift-rug').rect;
const RUG = corners({ x: rugCue[0], y: rugCue[1], width: rugCue[2], height: rugCue[3] });
const STAR_RUG_GAP = 60, SIDE_MID = 195, SIDE_L = SIDE_MID - 3, SIDE_R = SIDE_MID + 3;
// crowd windows (review A6 / B1): at most WIN_MAX visible floor starts (centres) in any WIN x WIN window
const WIN = 200, WIN_MAX = 8, WIN_SOFT = Number(process.env.WIN_SOFT ?? 5); // soft: leave room for later starts
const winMax = (pts, p) => { // the fullest WIN x WIN window (closed) that holds point p (any window when p is null);
  // a fullest window can always be slid until its left and top edges touch a point, so those are the edges tried
  let best = 0;
  const xs = pts.map((q) => q[0]).filter((x) => !p || (x <= p[0] && x >= p[0] - WIN)), ys = pts.map((q) => q[1]).filter((y) => !p || (y <= p[1] && y >= p[1] - WIN));
  for (const x0 of xs) for (const y0 of ys) {
    let n = 0; for (const q of pts) if (q[0] >= x0 && q[0] <= x0 + WIN && q[1] >= y0 && q[1] <= y0 + WIN) n++;
    if (n > best) best = n;
  }
  return best;
};
// easy (review A7 / B2): centres x 40 to 300; these two lie right of x 220 and below y 700
const EASY_RIGHT = new Set(['keyboard', 'mug-flake']), EASY_Y0 = Number(process.env.EASY_Y0 ?? 600);
// the present's lock badge (lockBadge box in the item's units, rotating with it) stays inside the room (x 4 to 386,
// A5 / B7) and >= 20 clear of every other start, so its centre is >= 30 from them (A4 / B8)
const LB = lrPresent.lockBadge, GW = SPOT['gift-rug'][2], GH = SPOT['gift-rug'][3], BADGE_X = [4, 386], BADGE_GAP = 20;
const badgeQ = (x, y, rot) => {
  const cx = x + GW / 2, cy = y + GH / 2, a = (rot * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
  return [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => { const dx = x + LB.x + u * LB.size - cx, dy = y + LB.y + v * LB.size - cy; return [cx + dx * c - dy * sn, cy + dx * sn + dy * c]; });
};
const badgeInside = (bq) => { const b = bbox(bq); return b[0] >= BADGE_X[0] && b[2] <= BADGE_X[1]; };
// extra test for a packed start q of item it (x, y, rot = its box), against the other starts of the same mode (qs) and
// the present's badge (bq, once the present is placed); side preferences apply in normal only
const extraOk = (it, q, x, y, rot, qs, bq, easy = false) => {
  if (it.id === 'tree-star' && gap(q, RUG) < STAR_RUG_GAP) return false;
  if (it.side && !easy) { const b = bbox(q), cx = (b[0] + b[2]) / 2; if (it.side === 'L' ? cx >= SIDE_L : cx <= SIDE_R) return false; }
  if (it.id === 'gift-final') { const b = badgeQ(x, y, rot); return badgeInside(b) && qs.every((p) => gap(b, p) >= BADGE_GAP); }
  return !bq || gap(q, bq) >= BADGE_GAP;
};
let presentBadge = null;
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
    if (!okBase(q, placed.map((p) => p.q), START_GAP + 4, 0)) continue;
    const [tx, ty] = centreT(it);
    if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < FAR) continue;
    cands.push({ x, y, q, score: pref === 'left' ? bb[0] : pref === 'right' ? -bb[2] : Math.abs(bb[0] - pref) });
  }
  if (!cands.length) { console.error('could not rest', it.id); it.start = [0, 0, rot]; continue; }
  cands.sort((m, n) => m.score - n.score);
  it.start = [cands[0].x, cands[0].y, rot];
  placed.push({ it, q: cands[0].q });
}
const followerOf = (it) => items.find((f) => f.follow && f.follow[0] === it.id);
const followQ = (f, x, y) => corners({ x: x + f.follow[1], y: y + f.follow[2], width: f.w, height: f.h, rotation: f.follow[3] });
// the big things first (the present, then the calendar and the lamp), then
// a start.under pair, then by size
const prio = (it) => it.w * it.h + (it.id === 'gift-final' ? 3e4 : it.id === 'desk-lamp' ? 2e4 : followerOf(it) ? 1e4 : 0);
const order = items.filter((it) => !it.start && !it.follow).sort((a, b) => prio(b) - prio(a));
const floorPlaced = () => placed.filter((p) => inZone(bbox(p.q), ZONES[0]) && !(p.it.start && p.it.start[3]));
const ctr = (q) => { const b = bbox(q); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
for (const it of order) {
  const [tx, ty] = centreT(it);
  let cands = [];
  for (const far of [FAR, FAR * 0.75, 100]) { cands = place(it, tx, ty, far); if (cands.length) break; }
  if (!cands.length) { console.error('could not place', it.id); it.start = [0, 0, 0]; continue; }
  cands.sort((m, n) => m.score - n.score);
  const c = cands[Math.floor(rnd() * Math.min(4, cands.length))];
  it.start = [c.x, c.y, c.rot];
  placed.push({ it, q: c.q });
  if (it.id === 'gift-final') presentBadge = badgeQ(c.x, c.y, c.rot);
  const fo = followerOf(it);
  if (fo) { fo.start = [c.x + fo.follow[1], c.y + fo.follow[2], fo.follow[3]]; placed.push({ it: fo, q: followQ(fo, c.x, c.y) }); }
}
function place(it, tx, ty, far) {
  const cands = [];
  const z = ZONES[0];
  const fl = floorPlaced().map((p) => bbox(p.q)), flc = floorPlaced().map((p) => ctr(p.q));
  for (let cy = z[1]; cy <= z[3]; cy += 3) for (let cx = z[0]; cx <= z[2]; cx += 3) {
    const x = Math.round(cx - it.w / 2 + (rnd() - 0.5) * 4), y = Math.round(cy - it.h / 2 + (rnd() - 0.5) * 4);
    const rot = it.rot;
    if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < far) continue;
    const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
    const fo = followerOf(it), qs = fo ? [q, followQ(fo, x, y)] : [q];
    if (fo && Math.hypot(x + fo.follow[1] + fo.w / 2 - centreT(fo)[0], y + fo.follow[2] + fo.h / 2 - centreT(fo)[1]) < far) continue;
    if (!qs.every((qq) => inZone(bbox(qq), z))) continue;
    if (!qs.every((qq) => okBase(qq, [], 0, 5))) continue; // visible starts stay off the furniture art
    if (qs.some((qq) => binQ.some((o) => near(qq, o, 4) && gap(qq, o) < 4))) continue;
    if (!extraOk(it, q, x, y, rot, placed.map((p) => p.q), presentBadge)) continue;
    if (fo && !extraOk(fo, qs[1], 0, 0, 0, [], presentBadge)) continue;
    let ming = 99, bad = false;
    for (const p of placed) for (const qq of qs) {
      if (hitOverlap(qq, p.q) > HIT_MAX) { bad = true; break; }
      if (!near(qq, p.q, 60)) continue;
      const g = gap(qq, p.q);
      if (g < START_GAP) { bad = true; break; }
      ming = Math.min(ming, g);
    }
    if (bad) continue;
    // no tidy row: penalise a bottom edge or centre level with a neighbour's
    const bb = bbox(q), cyq = (bb[1] + bb[3]) / 2;
    const rowy = fl.filter((b) => Math.abs(b[0] - bb[0]) < 160 && (Math.abs(b[3] - bb[3]) < 10 || Math.abs((b[1] + b[3]) / 2 - cyq) < 10)).length;
    // spread: penalise crowded neighbourhoods (floor starts whose centre is within 110 units)
    const crowd = fl.filter((b) => Math.hypot((b[0] + b[2]) / 2 - (bb[0] + bb[2]) / 2, (b[1] + b[3]) / 2 - cyq) < 110).length;
    cands.push({ x, y, rot, q, bb, score: Math.min(ming, 40) + rowy * 24 + crowd * 9 + rnd() * 10 });
  }
  // the crowd window: a start that would make a 200 x 200 window hold more than WIN_MAX visible floor starts is dropped
  // while another candidate is left
  const top = cands;
  for (const c of top) {
    const pts = [...flc, ctr(c.q)];
    const fo = followerOf(it); if (fo) pts.push(ctr(followQ(fo, c.x, c.y)));
    c.win = winMax(pts, ctr(c.q));
    c.score += Math.max(0, c.win - WIN_SOFT) * 25 + Math.max(0, c.win - WIN_MAX) * 1000;
  }
  return top;
}
// ---- easy starts: the open floor only, airier (gap 14), nothing hidden, the start look of rule 15, >= 150 units from
// the own spot, >= 30 clear of the bin ----
let easyBadge = null;
{
  const placedE = [];
  // the present, then the two right-hand things, then the star (it keeps clear of the rug)
  const prioE = (it) => it.w * it.h + (it.id === 'gift-final' ? 3e4 : EASY_RIGHT.has(it.id) ? 2.5e4 : it.id === 'tree-star' ? 2e4 : 0);
  for (const it of items.filter((i) => EASY.has(i.id)).sort((a, b) => prioE(b) - prioE(a))) {
    const z = [ZONES[0][0], EASY_Y0, ZONES[0][2], ZONES[0][3]];
    const [tx, ty] = centreT(it);
    let cands = [];
    for (const far of [150, 125, 100]) {
      cands = [];
      for (let cy = z[1]; cy <= z[3]; cy += 4) for (let cx = z[0]; cx <= z[2]; cx += 4) {
        const rot = EASY_ROT[it.id];
        const x = Math.round(cx - it.w / 2), y = Math.round(cy - it.h / 2);
        if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < far) continue;
        const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
        if (!inZone(bbox(q), z)) continue;
        if (!okBase(q, placedE, 14, 10)) continue;
        if (binQ.some((o) => near(q, o, 30) && gap(q, o) < 30)) continue;
        if (placedE.some((p) => hitOverlap(q, p) > 0.25)) continue;
        if (!extraOk(it, q, x, y, rot, placedE, easyBadge, true)) continue;
        const [ex, ey] = ctr(q);
        if (ex < 40 || ex > 300) continue;
        if (EASY_RIGHT.has(it.id) && (ex <= 220 || ey <= 700)) continue;
        if (it.id === 'gift-final' && ex > 190) continue; // the present stays left, the right-hand pair has room
        let ming = 99, level = 0;
        for (const p of placedE) {
          ming = Math.min(ming, gap(q, p));
          const [px, py] = ctr(p);
          // no rows and no columns: a neighbour within 150 across sits >= 30 higher or lower, one within 130 up or
          // down sits >= 30 to the side
          if (Math.abs(px - ex) < 150 && Math.abs(py - ey) < 30) level++;
          if (Math.abs(py - ey) < 130 && Math.abs(px - ex) < 30) level++;
        }
        cands.push({ x, y, rot, q, score: -Math.min(ming, 40) + level * 100 + rnd() * 30 });
      }
      if (cands.length) break;
    }
    if (!cands.length) { console.error('could not place (easy)', it.id); continue; }
    cands.sort((m, n) => m.score - n.score);
    const c = cands[0];
    it.easy = [c.x, c.y, c.rot];
    if (it.id === 'gift-final') easyBadge = badgeQ(c.x, c.y, c.rot);
    placedE.push(c.q);
  }
}
// ---- the present's lock badge: inside the room and clear of the other starts, in both modes ----
{
  const g = items.find((i) => i.id === 'gift-final');
  for (const [mode, s, others] of [['normal', g.start, items.filter((i) => i !== g).map((i) => i.start)], ['easy', g.easy, items.filter((i) => i !== g && i.easy).map((i) => i.easy)]]) {
    const b = badgeQ(s[0], s[1], s[2]), bb = bbox(b);
    if (!badgeInside(b)) console.error(`BADGE: ${mode} lock badge x ${bb[0].toFixed(1)} to ${bb[2].toFixed(1)} leaves the room (${BADGE_X.join(' to ')})`);
    const near = Math.min(...items.filter((i) => i !== g && (mode === 'normal' ? i.start : i.easy)).map((i) => { const o = mode === 'normal' ? i.start : i.easy; return gap(b, corners({ x: o[0], y: o[1], width: i.w, height: i.h, rotation: o[2] })); }));
    if (near < BADGE_GAP) console.error(`BADGE: ${mode} lock badge only ${near.toFixed(1)} from another start`);
    console.log(`${mode} lock badge centre ${((bb[0] + bb[2]) / 2).toFixed(1)}, ${((bb[1] + bb[3]) / 2).toFixed(1)}; x ${bb[0].toFixed(1)} to ${bb[2].toFixed(1)}; nearest other start ${near.toFixed(1)}`);
  }
}
// ---- toast rule: nothing above room y TOP_MIN ----
for (const it of items) {
  for (const s of [it.start, it.easy].filter(Boolean)) {
    const top = bbox(corners({ x: s[0], y: s[1], width: it.w, height: it.h, rotation: s[2] }))[1];
    if (top < TOP_MIN) console.error(`TOP_MIN: ${it.id} start top ${top.toFixed(1)} < ${TOP_MIN}`);
  }
  if (!it.t.basket && it.t.y < TOP_MIN) console.error(`TOP_MIN: ${it.id} target top ${it.t.y} < ${TOP_MIN}`);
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
// spot because its look-alikes are decor). Same rule as the kitchen, the attic and the porch: the item's short side
// clamped to 32..52 units (the living room's v1 radii: book 32, stocking 40, small gift 44, present 52), capped at half
// the distance to the nearest other easy spot, then never below the item's normal radius. The floor wins over the cap:
// where the normal radius is above half that distance the easy radius equals the normal one and two zones can overlap
// (the kitchen's rolling pin). server/scene.test.ts checks that no easy radius reaches another easy spot and that no
// two easy items of one group have overlapping zones.
const easyTargets = items.filter((i) => EASY.has(i.id) && !i.t.basket).map((i) => ({ id: i.id, x: i.t.x + i.w / 2, y: i.t.y + i.h / 2 }));
function easySnap(it) {
  const me = easyTargets.find((e) => e.id === it.id);
  const nearest = Math.min(...easyTargets.filter((e) => e !== me).map((e) => Math.hypot(e.x - me.x, e.y - me.y)));
  return Math.max(it.snap, Math.min(52, Math.max(32, Math.min(it.w, it.h)), Math.floor(nearest / 2)));
}
const json = {
  version: 2,
  _doc: "F20 christmas office (scene 6). Schema v2 (docs/design/difficulty.md section 9). Coordinates are room.svg viewBox units; every box is x/y TOP-LEFT + width/height, rotation in degrees around the box centre. items[] order is the stacking order of loose items (later = on top). No start (rotated bounding box) and no target reaches above room y 142 (toasts sit under the header). Generated by design/scenes/office/gen-targets.mjs; run node design/tools/check-layout.mjs office after any change.",
  viewBox: [0, 0, 390, 844],
  safePlayRect: { x: 0, y: 112, width: 390, height: 698, _doc: 'Room units. Targets and start positions stay inside this rect, and in this scene below room y 142 (toast rule). Room y 0-112 holds decor only (ceiling, string lights, the rolled-up blind); the header itself is sized in CSS px (safe-top + 60 px, see style guide section 6). Below room y 810 nothing is interactive (the carpet runs on as decor). Starts stay inside startZones (normal) or the floor zone (easy).' },
  layers: {
    room: 'room.svg',
    lit: 'room-lit.svg',
    front: 'room-front.svg',
    _doc: 'Stack, bottom to top: room, dim overlay, lit, ghosts (easy) / hint ring (normal), easy decor items, items with layer "back" (loose start.layer back, and decoys placed in the bin), front, all other items, name tags, dragged item, sparkles, HUD.',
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
  basket: { key: 'basket', ...BASKET, slots: SLOTS, layer: 'back', _doc: "The office's basket is the open waste bin in the front right corner, in front of the printer cabinet. A decoy dropped within its snapRadius of the box centre takes the first free slot in slots[] order and is drawn centred on that slot box, on layer back (between room.svg and room-front.svg, so it sticks out of the bin). A non-decoy dropped there glides back." },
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
      bubble: { x: it.t.x + it.w / 2, y: it.t.y - 2, tail: 'down', _doc: "'Tap to open' bubble anchor: the tail tip, in room units (centre-top of the placed present minus 2), as in the living room. Over the tree's pot and the desk's drawer pedestal, clear of every other spot." },
      lockBadge: lrPresent.lockBadge,
    });
    return o;
  }),
};
const DRY = !!process.env.DRY;
if (!DRY) writeFileSync(new URL('targets.json', DIR), JSON.stringify(json, null, 2) + '\n');
const sceneUrl = new URL('scene.json', DIR);
const scene = JSON.parse(readFileSync(sceneUrl, 'utf8'));
scene.dropped = { _doc: scene.dropped?._doc, normal: [], easy: json.items.filter((i) => !i.modes.includes('easy')).map((i) => i.id) };
if (!DRY) writeFileSync(sceneUrl, JSON.stringify(scene, null, 2) + '\n');
console.log('office targets.json v2:', json.items.length, 'items;', json.items.filter((i) => i.modes.includes('easy')).length, 'in easy');
const dist = (s, it) => r(Math.hypot(s[0] + it.w / 2 - centreT(it)[0], s[1] + it.h / 2 - centreT(it)[1]));
for (const it of items) console.log(it.id.padEnd(15), JSON.stringify(it.start), (it.vis * 100).toFixed(0) + '% visible sq ' + it.sq, 'dist', dist(it.start, it), it.easy ? 'easy ' + JSON.stringify(it.easy) + ' dist ' + dist(it.easy, it) : '');
{ const vis = items.filter((i) => i.start && !i.start[3] && !i.hidden && i.start[1] + i.h / 2 > 552).map((i) => [i.start[0] + i.w / 2, i.start[1] + i.h / 2]);
  console.log('visible floor starts', vis.length, 'left', vis.filter((p) => p[0] < SIDE_MID).length, 'right', vis.filter((p) => p[0] >= SIDE_MID).length, 'fullest 200 x 200 window', winMax(vis, null));
  const all = items.filter((i) => i.start && !i.start[3] && i.start[1] + i.h / 2 > 552).map((i) => [i.start[0] + i.w / 2, i.start[1] + i.h / 2]);
  const e = items.filter((i) => i.easy).map((i) => [i.easy[0] + i.w / 2, i.easy[1] + i.h / 2]);
  const erow = Math.max(...e.map((a) => e.filter((b) => Math.abs(b[1] - a[1]) < 30 && Math.abs(b[0] - a[0]) < 150).length));
  const ecol = Math.max(...e.map((a) => e.filter((b) => Math.abs(b[0] - a[0]) < 30 && Math.abs(b[1] - a[1]) < 130).length));
  const vlvl = Math.max(...vis.map((a) => vis.filter((b) => Math.abs(b[1] - a[1]) <= 12).length));
  const bl = items.filter((i) => i.start && i.start[1] + i.h / 2 > 600 && i.start[0] + i.w / 2 < 130).length;
  console.log('metrics: easy row', erow, 'col', ecol, 'x', Math.min(...e.map((a) => a[0])).toFixed(0), 'to', Math.max(...e.map((a) => a[0])).toFixed(0), 'right', e.filter((a) => a[0] > 220 && a[1] > 700).length, '| normal level', vlvl, 'bottom-left (x < 130, y > 600, hidden too)', bl);
  console.log('floor starts incl. under', all.length, 'left', all.filter((p) => p[0] < SIDE_MID).length, 'right', all.filter((p) => p[0] >= SIDE_MID).length, 'fullest window', winMax(all, null)); }
const fy = items.filter((i) => i.start && i.start[1] > 640 && !i.start[3]).map((i) => i.start[1] + i.h / 2).sort((a, b) => a - b);
console.log('floor starts', fy.length, 'centre y', fy.map(r).join(' '), 'max level group', Math.max(...fy.map((y) => fy.filter((v) => Math.abs(v - y) <= 8).length)));
