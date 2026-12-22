// F13: writes design/scenes/bedroom/targets.json (schema version 2, docs/design/difficulty.md section 9) and keeps
// scene.json "dropped" in step with the layout's modes. Edit the tables here, then run
//   node design/scenes/bedroom/gen-room.mjs && node design/scenes/bedroom/gen-targets.mjs && node design/tools/check-layout.mjs bedroom
// Same rules and packer as the attic (design/scenes/attic/gen-targets.mjs, F13 review round 1): hand-placed hidden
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

// The open wicker bin in the front left corner: one spot for every decoy (target box = its opening; slots = where placed
// decoys are drawn, first free first, on layer back so they stick out of the bin's front).
const BASKET = { x: 10, y: 600, width: 74, height: 32 };
const SLOTS = [[11, 598], [45, 598], [21, 608], [39, 610]].map(([x, y]) => ({ x, y, width: 36, height: 30 }));

const T = (spot) => { const [x, y] = SPOT[spot]; return { spot, x, y }; };
const B = () => ({ spot: 'basket', ...BASKET, basket: true });
const sz = (spot) => ({ w: SPOT[spot][2], h: SPOT[spot][3] });
// id, group, art size (= its spot's size), target, snapRadius, start.
//   start: [x, y, rotation, layer?] hand-placed; rest: [zone, surface y, rotation, x preference ('left' | 'right' | x)];
//   follow: [leader, dx, dy, rotation] = a start.under pair packed with its leader; otherwise packed on the floor with rot.
//   side: 'L' / 'R' = a packed floor start whose centre lies left of x SIDE_L / right of x SIDE_R (review A3: spread the
//   floor starts left and right; the engine goes right so it stays >= 150 from its spot without lying on the track).
// Look-alike spots: books and ornaments 48 to 51 apart (snap 24), cubbies 64 apart (snap 30). The dressing gown (long)
// gets 40, so a drop anywhere on its drawn length counts. Decoys 40, present 52.
const items = [
  // --- partly hidden (array order = stacking order of loose items, later on top) ---
  { id: 'gown', group: 'gown', ...sz('gown-hook'), t: T('gown-hook'), snap: 40, start: [150, 501, 68, 'back'] },
  { id: 'book-bands', group: 'book', ...sz('gap-bands'), t: T('gap-bands'), snap: 24, start: [244, 534, -106, 'back'] },
  // the bell is half down behind the toy chest's lid at its right end (only its crown and bow show over the lid)
  { id: 'orn-bell', group: 'ornament', ...sz('orn-bell'), t: T('orn-bell'), snap: 24, start: [354, 531, -38, 'back'] },
  { id: 'plush-penguin', group: 'plush', ...sz('cubby-penguin'), t: T('cubby-penguin'), snap: 30, rest: [5, 552, 74, 'left'] },
  { id: 'paper-ball', group: 'decoy', w: 28, h: 26, t: B(), snap: 40, decoy: true, start: null, follow: ['teddy', -14, 34, 41] },
  { id: 'crayon', group: 'decoy', w: 36, h: 20, t: B(), snap: 40, decoy: true, start: null, rot: -34 },
  { id: 'wrapper', group: 'decoy', w: 34, h: 20, t: B(), snap: 40, decoy: true, start: null, follow: ['gift-final', -20, 54, 28] },
  // --- off the floor, resting on real surfaces [zone, surface y, rotation, x preference] ---
  { id: 'engine', group: 'engine', ...sz('track-front'), t: T('track-front'), snap: 30, start: null, rot: -24, side: 'R' },
  { id: 'nightlight', group: 'nightlight', ...sz('socket'), t: T('socket'), snap: 26, rest: [1, 448, 38, 'right'] },
  { id: 'orn-bird', group: 'ornament', ...sz('orn-bird'), t: T('orn-bird'), snap: 24, rest: [1, 476, 44, 'left'] },
  { id: 'letter', group: 'letter', ...sz('mailbox-slot'), t: T('mailbox-slot'), snap: 28, rest: [2, 316, 24, 'left'] },
  { id: 'cookies', group: 'cookies', ...sz('nightstand-doily'), t: T('nightstand-doily'), snap: 26, rest: [3, 316, -22, 'right'] },
  { id: 'book-stars', group: 'book', ...sz('gap-stars'), t: T('gap-stars'), snap: 24, rest: [4, 407, 76, 'left'] },
  { id: 'plush-bunny', group: 'plush', ...sz('cubby-bunny'), t: T('cubby-bunny'), snap: 30, start: null, rot: -64 },
  { id: 'plush-reindeer', group: 'plush', ...sz('cubby-reindeer'), t: T('cubby-reindeer'), snap: 30, start: null, rot: -28, side: 'L' },
  { id: 'milk', group: 'milk', ...sz('nightstand-coaster'), t: T('nightstand-coaster'), snap: 24, start: null, rot: 112 },
  // --- the rest, packed on the floor; each with its own start rotation (tilts 20 to 60, sides 65 to 80 / 100 to 115) ---
  { id: 'stocking', group: 'stocking', ...sz('bedpost-hook'), t: T('bedpost-hook'), snap: 30, start: null, rot: -66 },
  { id: 'teddy', group: 'teddy', ...sz('pillow'), t: T('pillow'), snap: 30, start: null, rot: 34, side: 'L' },
  // a five-point star repeats every 72 deg and is mirror-symmetric every 36 deg: 54 is 18 off its nearest symmetric
  // pose, the most a five-point star can be (and 36 off square); easy uses -54 (review A2)
  { id: 'tree-star', group: 'star', ...sz('tree-top'), t: T('tree-top'), snap: 24, start: null, rot: 54 },
  { id: 'orn-cone', group: 'ornament', ...sz('orn-cone'), t: T('orn-cone'), snap: 24, start: null, rot: 128 },
  { id: 'slippers', group: 'slippers', ...sz('slipper-mat'), t: T('slipper-mat'), snap: 30, start: null, rot: -24 },
  { id: 'book-dots', group: 'book', ...sz('gap-dots'), t: T('gap-dots'), snap: 24, start: null, rot: -58 },
  { id: 'balloon', group: 'decoy', w: 34, h: 22, t: B(), snap: 40, decoy: true, start: null, rot: 32 },
  { id: 'gift-final', group: 'present', ...sz('gift-rug'), t: T('gift-rug'), snap: 52, start: null, rot: 18 },
];
const EASY = new Set(['teddy', 'stocking', 'tree-star', 'engine', 'book-dots', 'plush-bunny', 'orn-cone', 'gift-final']);
const GHOSTS = { teddy: 'ghost-teddy', stocking: 'ghost-stocking', 'tree-star': 'ghost-star', engine: 'ghost-engine', 'book-dots': 'ghost-book', 'plush-bunny': 'ghost-plush', 'orn-cone': 'ghost-ornament', 'gift-final': 'ghost-gift-final' };
const LIT = { nightlight: 'lit-nightlight' };
const allowOverlap = Object.fromEntries(items.filter((i) => i.follow).map((i) => [i.id, i.follow[0]]));
// easy: fixed start looks (rule 15: >= 20 deg off square, or a tall thing on its side, never within 5 of +-90)
const EASY_ROT = { teddy: -32, stocking: 64, 'tree-star': -54, engine: 26, 'book-dots': -68, 'plush-bunny': 28, 'orn-cone': -46, 'gift-final': 22 };

// Zones [x0, y0, x1, y1], real horizontal surfaces only, none nests in another, none above room y TOP_MIN:
//   0 the floor in front of the bed (auto-packed starts, normal and easy)
//   1 the quilt on the bed (its top, seen from the foot of the bed)
//   2 / 3 the window sill (x 104 to 286, drawn over the curtains' lower ends), left / right of the tree's pot
//   4 the free end of the desk top, between the lamp and the mailbox
//   5 the lid of the toy chest under the desk (itemsMayRest)
//   6 the floor under the bed (layer back, behind the footboard)
//   7 the floor behind the toy chest (layer back)
// The tops of the book shelf and the cubby tower are not zones: a thing lying there would reach above room y 142.
const ZONES = [[2, 588, 388, 808], [128, 404, 262, 478], [128, 264, 176, 316], [214, 264, 266, 316], [296, 356, 341, 408], [284, 496, 388, 554], [110, 500, 282, 588], [282, 500, 390, 602]];
if (ZONES.some((z) => z[1] < TOP_MIN)) throw new Error('a start zone reaches above room y ' + TOP_MIN);
const START_GAP = 6, TARGET_GAP = 8, FAR = Number(process.env.FAR ?? 150);
let seed = Number(process.env.SEED ?? 2);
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
// ---- review round 1 constraints on the packed (floor) starts, normal and easy ----
// the engine and the broken crayon never start on the train track (its band, x 38 to 362, y 758 to 810): an engine
// on the rails reads as placed, crayon halves read as track pieces (A11 / B9)
const TRACK = corners({ x: 38, y: 758, width: 324, height: 52 }), OFF_TRACK = new Set(['engine', 'crayon']);
// the tree-top star keeps >= 60 clear of the present's rug (A1 / B2)
const rugCue = geom.cues.find((c) => c.id === 'gift-rug').rect;
const RUG = corners({ x: rugCue[0], y: rugCue[1], width: rugCue[2], height: rugCue[3] });
const STAR_RUG_GAP = 60, SIDE_L = 170, SIDE_R = 220;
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
  if (OFF_TRACK.has(it.id) && overlaps(q, TRACK)) return false;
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
// the big things first (present, then the engine, which must find a place >= 150 from its spot and off the track), then
// a start.under pair, then by size
const prio = (it) => it.w * it.h + (it.id === 'gift-final' ? 3e4 : it.id === 'engine' ? 2.5e4 : it.id === 'gown' ? 2e4 : followerOf(it) ? 1e4 : 0);
const order = items.filter((it) => !it.start && !it.follow).sort((a, b) => prio(b) - prio(a));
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
  if (it.id === 'gift-final') presentBadge = badgeQ(c.x, c.y, c.rot);
  const fo = followerOf(it);
  if (fo) { fo.start = [c.x + fo.follow[1], c.y + fo.follow[2], fo.follow[3]]; placed.push({ it: fo, q: followQ(fo, c.x, c.y) }); }
}
function place(it, tx, ty, far) {
  const cands = [];
  const z = ZONES[0];
  const fl = floorPlaced().map((p) => bbox(p.q));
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
    const rowy = fl.filter((b) => Math.abs(b[0] - bb[0]) < 140 && (Math.abs(b[3] - bb[3]) < 7 || Math.abs((b[1] + b[3]) / 2 - cyq) < 7)).length;
    cands.push({ x, y, rot, q, score: Math.min(ming, 40) + rowy * 14 + rnd() * 10 });
  }
  return cands;
}
// ---- easy starts: the open floor only, airier (gap 14), nothing hidden, the start look of rule 15, >= 150 units from
// the own spot, >= 30 clear of the bin ----
let easyBadge = null;
{
  const placedE = [];
  const prioE = (it) => it.w * it.h + (it.id === 'gift-final' ? 3e4 : it.id === 'engine' ? 2e4 : it.id === 'tree-star' ? 1e4 : 0); // the present, then the two with the most constraints
  for (const it of items.filter((i) => EASY.has(i.id)).sort((a, b) => prioE(b) - prioE(a))) {
    const z = [ZONES[0][0], 620, ZONES[0][2], ZONES[0][3]];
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
  _doc: "F13 kids' bedroom (scene 5). Schema v2 (docs/design/difficulty.md section 9). Coordinates are room.svg viewBox units; every box is x/y TOP-LEFT + width/height, rotation in degrees around the box centre. items[] order is the stacking order of loose items (later = on top). No start (rotated bounding box) and no target reaches above room y 142 (toasts sit under the header). Generated by design/scenes/bedroom/gen-targets.mjs; run node design/tools/check-layout.mjs bedroom after any change.",
  viewBox: [0, 0, 390, 844],
  safePlayRect: { x: 0, y: 112, width: 390, height: 698, _doc: 'Room units. Targets and start positions stay inside this rect, and in this scene below room y 142 (toast rule). Room y 0-112 holds decor only (ceiling, fairy lights, curtain rod, top of the window); the header itself is sized in CSS px (safe-top + 60 px, see style guide section 6). Below room y 810 nothing is interactive (the rug runs on as decor). Starts stay inside startZones (normal) or the floor zone (easy).' },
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
  basket: { key: 'basket', ...BASKET, slots: SLOTS, layer: 'back', _doc: "The bedroom's basket is the open wicker bin in the front left corner. A decoy dropped within its snapRadius of the box centre takes the first free slot in slots[] order and is drawn centred on that slot box, on layer back (between room.svg and room-front.svg, so it sticks out of the bin). A non-decoy dropped there glides back." },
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
      bubble: { x: it.t.x + it.w / 2, y: it.t.y - 2, tail: 'down', _doc: "'Tap to open' bubble anchor: the tail tip, in room units (centre-top of the placed present minus 2), as in the living room. Over the footboard, clear of the stocking and the slippers." },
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
console.log('bedroom targets.json v2:', json.items.length, 'items;', json.items.filter((i) => i.modes.includes('easy')).length, 'in easy');
const dist = (s, it) => r(Math.hypot(s[0] + it.w / 2 - centreT(it)[0], s[1] + it.h / 2 - centreT(it)[1]));
for (const it of items) console.log(it.id.padEnd(15), JSON.stringify(it.start), (it.vis * 100).toFixed(0) + '% visible sq ' + it.sq, 'dist', dist(it.start, it), it.easy ? 'easy ' + JSON.stringify(it.easy) + ' dist ' + dist(it.easy, it) : '');
const fy = items.filter((i) => i.start && i.start[1] > 640 && !i.start[3]).map((i) => i.start[1] + i.h / 2).sort((a, b) => a - b);
console.log('floor starts', fy.length, 'centre y', fy.map(r).join(' '), 'max level group', Math.max(...fy.map((y) => fy.filter((v) => Math.abs(v - y) <= 8).length)));
