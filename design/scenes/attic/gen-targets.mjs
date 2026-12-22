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
const SLOTS = [[316, 580], [348, 580], [326, 590], [344, 592]].map(([x, y]) => ({ x, y, width: 34, height: 32 }));

const T = (spot, x, y) => ({ spot, x, y });
const B = (spot) => ({ spot, ...BASKET, basket: true });
// id, group, art size, target (spot, x, y), snapRadius, normal start [x, y, rotation, layer?]
// Look-alike spots are 48 to 50 apart, so their snap radius is 24 to 25 (difficulty.md section 8). Unique things get a
// forgiving radius; the three toys on the shelf are separate one-spot groups (each silhouette fits one toy only).
const items = [
  // --- partly hidden (array order = stacking order of loose items, later on top) ---
  { id: 'hat-flake', group: 'hat', w: 32, h: 32, t: T('peg-flake', 98, 280), snap: 24, start: [80, 570, -90, 'back'] },
  { id: 'snow-globe', group: 'globe', w: 30, h: 34, t: T('shelf-globe', 198, 352), snap: 24, start: [150, 610, 90, 'back'] },
  { id: 'skates', group: 'skates', w: 40, h: 46, t: T('skates-nail', 222, 416), snap: 30, start: [20, 564, -20, 'back'] },
  { id: 'newspaper', group: 'decoy', w: 34, h: 28, t: B('basket'), snap: 40, decoy: true, start: [130, 736, -20] },
  { id: 'bubble-wrap', group: 'decoy', w: 36, h: 28, t: B('basket'), snap: 40, decoy: true, start: [300, 688, -62] },
  // --- off-floor starts: lying on the beam top, shoved into the shelf unit's bottom ---
  { id: 'photo-album', group: 'album', w: 30, h: 42, t: T('album-gap', 106, 426), snap: 26, start: [25, 195, 90] },
  { id: 'lantern-moon', group: 'lantern', w: 26, h: 40, t: T('hook-moon', 233, 258), snap: 25, start: [345, 197, -90] },
  { id: 'box-angels', group: 'box', w: 30, h: 28, t: T('slot-angels', 107, 346), snap: 24, start: [89, 518, 24] },
  { id: 'music-box', group: 'musicbox', w: 38, h: 28, t: T('shelf-musicbox', 232, 358), snap: 24, start: [217, 198, 90] },
  // --- the rest ---
  { id: 'sled', group: 'sled', w: 96, h: 32, t: T('sled-hooks', 284, 262), snap: 36, start: [152, 716, -20] },
  { id: 'scarf', group: 'scarf', w: 46, h: 56, t: T('form-neck', 307, 330), snap: 32, start: [268, 700, 28] },
  { id: 'box-baubles', group: 'box', w: 30, h: 28, t: T('slot-baubles', 11, 346), snap: 24, start: null },
  { id: 'box-lights', group: 'box', w: 30, h: 28, t: T('slot-lights', 59, 346), snap: 24, start: null },
  { id: 'hat-dots', group: 'hat', w: 32, h: 32, t: T('peg-dots', 2, 280), snap: 24, start: null },
  { id: 'hat-zigzag', group: 'hat', w: 32, h: 32, t: T('peg-zigzag', 50, 280), snap: 24, start: null },
  { id: 'lantern-star', group: 'lantern', w: 26, h: 40, t: T('hook-star', 133, 258), snap: 25, start: null },
  { id: 'lantern-heart', group: 'lantern', w: 26, h: 40, t: T('hook-heart', 183, 258), snap: 25, start: null },
  { id: 'window-star', group: 'star', w: 34, h: 34, t: T('window-ribbon', 178, 168), snap: 30, start: null },
  { id: 'light-reel', group: 'reel', w: 34, h: 34, t: T('reel-holder', 262, 172), snap: 30, start: null },
  { id: 'wreath', group: 'wreath', w: 44, h: 44, t: T('wreath-nail', 86, 166), snap: 32, start: null },
  { id: 'nutcracker', group: 'nutcracker', w: 22, h: 50, t: T('shelf-nutcracker', 166, 336), snap: 24, start: null },
  { id: 'paper-tube', group: 'decoy', w: 46, h: 22, t: B('basket'), snap: 40, decoy: true, start: null },
  { id: 'twine', group: 'decoy', w: 32, h: 28, t: B('basket'), snap: 40, decoy: true, start: null },
  { id: 'gift-final', group: 'present', w: 72, h: 64, t: T('trunk-lid', 202, 526), snap: 52, start: null },
];
const EASY = new Set(['box-lights', 'hat-dots', 'lantern-star', 'window-star', 'wreath', 'sled', 'nutcracker', 'gift-final']);
const GHOSTS = { 'box-lights': 'ghost-box', 'hat-dots': 'ghost-hat', 'lantern-star': 'ghost-lantern', 'window-star': 'ghost-star', wreath: 'ghost-wreath', sled: 'ghost-sled', nutcracker: 'ghost-nutcracker', 'gift-final': 'ghost-gift-final' };
const LIT = { 'lantern-star': 'lit-lantern-star', 'lantern-heart': 'lit-lantern-heart', 'lantern-moon': 'lit-lantern-moon' };
const allowOverlap = { newspaper: 'sled', 'bubble-wrap': 'scarf' }; // key starts partly under the value

// Zones [x0, y0, x1, y1], real horizontal surfaces only: the floor; the top face of the collar beam (things lying on it);
// the bottom board of the shelf unit right of the blankets. Auto-packed starts use the floor only.
const ZONES = [[4, 558, 386, 808], [6, 190, 384, 232], [68, 484, 140, 552]];
const START_GAP = 6, TARGET_GAP = 8, FAR = Number(process.env.FAR ?? 150);
let seed = Number(process.env.SEED ?? 1);
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const tq = items.map((it) => corners({ ...it.t, width: it.t.basket ? BASKET.width : it.w, height: it.t.basket ? BASKET.height : it.h }));
const cueQ = geom.cues.map((c) => corners({ x: c.rect[0], y: c.rect[1], width: c.rect[2], height: c.rect[3] }));
const centreT = (it) => it.t.basket ? [BASKET.x + BASKET.width / 2, BASKET.y + BASKET.height / 2] : [it.t.x + it.w / 2, it.t.y + it.h / 2];
const HIT = 44 / 0.787, HIT_MAX = Number(process.env.HIT ?? 0.3);
const hitBox = (q) => { const [x0, y0, x1, y1] = bbox(q); const w = Math.max(HIT, x1 - x0), h = Math.max(HIT, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; };
const hitOverlap = (qa, qb) => { const A = hitBox(qa), Bx = hitBox(qb); const ox = Math.min(A[2], Bx[2]) - Math.max(A[0], Bx[0]), oy = Math.min(A[3], Bx[3]) - Math.max(A[1], Bx[1]); return ox <= 0 || oy <= 0 ? 0 : (ox * oy) / Math.min((A[2] - A[0]) * (A[3] - A[1]), (Bx[2] - Bx[0]) * (Bx[3] - Bx[1])); };
const near = (q, p, g) => { const a = bbox(q), b = bbox(p); return a[0] - g <= b[2] && b[0] - g <= a[2] && a[1] - g <= b[3] && b[1] - g <= a[3]; };
const occl = occluders.filter((o) => !o.itemsMayRest).flatMap((o) => o.rects.map((r) => corners({ x: r[0], y: r[1], width: r[2], height: r[3] })));
const placed = [];
for (const it of items) if (it.start) placed.push({ it, q: corners({ x: it.start[0], y: it.start[1], width: it.w, height: it.h, rotation: it.start[2] }) });
const order = items.filter((it) => !it.start).sort((a, b) => b.w * b.h - a.w * a.h);
// never square to the room: >= 20 degrees off, or lying on a side (difficulty.md section 8)
const ROTS = [-90, 90, -90, 90, -24, 24, -32, 32, 62, -62];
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
    const rot = it.id === 'gift-final' ? -20 : ROTS[Math.floor(rnd() * ROTS.length)] + Math.round((rnd() - 0.5) * 8);
    if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < far) continue;
    const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
    const bb = bbox(q);
    if (bb[0] < z[0] || bb[1] < z[1] || bb[2] > z[2] || bb[3] > z[3]) continue;
    if (tq.some((t) => near(q, t, TARGET_GAP) && gap(q, t) < TARGET_GAP)) continue;
    if (cueQ.some((c) => near(q, c, 0) && overlaps(q, c))) continue;
    if (occl.some((o) => near(q, o, 5) && gap(q, o) < 5)) continue; // visible starts stay off the furniture art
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
// ---- easy starts: open floor only (in front of the furniture), airier (gap 14), nothing hidden, >= 20 degrees off square, >= 120 from own spot ----
{
  const placedE = [];
  const EROTS = [-90, 90, -28, 28, -34, 34, 62, -62];
  for (const it of items.filter((i) => EASY.has(i.id)).sort((a, b) => b.w * b.h - a.w * a.h)) {
    const cands = [];
    const z = [ZONES[0][0], 676, ZONES[0][2], ZONES[0][3]]; // the open floor in front of the furniture
    const [tx, ty] = centreT(it);
    for (let cy = z[1]; cy <= z[3]; cy += 4) for (let cx = z[0]; cx <= z[2]; cx += 4) {
      const rot = it.id === 'gift-final' ? 20 : EROTS[Math.floor(rnd() * EROTS.length)];
      const x = Math.round(cx - it.w / 2), y = Math.round(cy - it.h / 2);
      if (Math.hypot(x + it.w / 2 - tx, y + it.h / 2 - ty) < 120) continue;
      const q = corners({ x, y, width: it.w, height: it.h, rotation: rot });
      const bb = bbox(q);
      if (bb[0] < z[0] || bb[1] < z[1] || bb[2] > z[2] || bb[3] > z[3]) continue;
      if (tq.some((t) => near(q, t, TARGET_GAP) && gap(q, t) < TARGET_GAP)) continue;
      if (cueQ.some((c) => near(q, c, 0) && overlaps(q, c))) continue;
      if (occl.some((o) => near(q, o, 12) && gap(q, o) < 12)) continue; // well clear of the furniture art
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
      ...(it.easy ? { easy: { start: { x: it.easy[0], y: it.easy[1], rotation: it.easy[2] } } } : (!it.decoy && !EASY.has(it.id) ? { easy: { decor: true } } : {})),
    };
    if (it.id === 'gift-final') Object.assign(o, {
      locked: true, last: true,
      bubble: { x: 238, y: 524, tail: 'down', _doc: "'Tap to open' bubble anchor: the tail tip, in room units (centre-top of the placed present minus 2), as in the living room. Clear of the lamp, the skates and the dress form." },
      lockBadge: lrPresent.lockBadge,
    });
    return o;
  }),
};
writeFileSync(new URL('targets.json', DIR), JSON.stringify(json, null, 2) + '\n');
const sceneUrl = new URL('scene.json', DIR);
const scene = JSON.parse(readFileSync(sceneUrl, 'utf8'));
scene.dropped = { _doc: scene.dropped?._doc, normal: [], easy: json.items.filter((i) => !i.modes.includes('easy')).map((i) => i.id) };
writeFileSync(sceneUrl, JSON.stringify(scene, null, 2) + '\n');
console.log('attic targets.json v2:', json.items.length, 'items;', json.items.filter((i) => i.modes.includes('easy')).length, 'in easy');
for (const it of items) console.log(it.id.padEnd(14), JSON.stringify(it.start), (it.vis * 100).toFixed(0) + '% visible sq ' + it.sq, 'dist', r(Math.hypot(it.start[0] + it.w / 2 - centreT(it)[0], it.start[1] + it.h / 2 - centreT(it)[1])), it.easy ? 'easy ' + JSON.stringify(it.easy) : '');
