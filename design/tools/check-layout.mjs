// Checks design/targets.json against the layout rules in docs/design/style-guide.md section 8 and, for
// schema version 2, docs/design/difficulty.md section 6.
//   node design/tools/check-layout.mjs        (no dependencies; exits 1 on any failure)
// Rules (v2; per mode, with the starts of that mode: easy uses item.easy.start when present):
//   1. Start boxes, rotated around their centre, keep >= START_GAP[mode] units clear of each other, except a
//      start with `under: <id>` may overlap that item; every start keeps >= TARGET_CLEAR units clear of every target.
//   2. Rotated start boxes stay inside one of startZones.
//   3. Starts not on layer "back" do not overlap occluders, except occluders with itemsMayRest.
//   4. Every start is >= MIN_VISIBLE of its box visible and shows an all-visible square >= MIN_SQUARE units
//      (covered by: front occluders for layer-back starts; any item stacked above it).
//   5. Partly hidden starts (visible < 90 %): normal >= HIDDEN.normal[0] and <= HIDDEN.normal[1]; easy none.
//   6. Targets keep >= TARGET_GAP clear of each other (spots that share a key, the basket slots, may overlap),
//      sit inside safePlayRect, and none starts above room y TARGET_TOP (header rule, style guide section 6).
//   7. Item art >= MIN_SIDE units on its short side and >= MIN_AREA units^2; art and ghost files exist;
//      every easy item has a ghost.
//   8. Counts per mode (items, decoys), exactly one last item in every mode, non-decoy keys unique,
//      basket slots >= decoys.
import { readFileSync, existsSync } from 'node:fs';
import { corners, gap, bbox, overlaps, visibility } from './geom.mjs';

const START_GAP = { normal: 6, easy: 8 };
const TARGET_CLEAR = 8;
const TARGET_GAP = 2;
const TARGET_TOP = 156;
const MIN_VISIBLE = 0.35, MIN_SQUARE = 16;
const HIDDEN = { normal: [3, 6], easy: [0, 0] };
const COUNTS = { normal: { items: [22, 26], decoys: [3, 5] }, easy: { items: [8, 10], decoys: [0, 0] } };
const MIN_SIDE = 20, MIN_AREA = 450;

const base = new URL('../', import.meta.url);
const cfg = JSON.parse(readFileSync(new URL('targets.json', base), 'utf8'));
const errors = [];
const info = [];
const v2 = cfg.version === 2;

const box = (it, s) => ({ x: s.x, y: s.y, width: it.width, height: it.height, rotation: s.rotation ?? 0 });
const targets = cfg.items.map((it) => ({ it, name: `${it.id} target (${it.target.spot})`, q: corners(it.target), t: it.target }));

// 6. targets
for (let i = 0; i < targets.length; i++) {
  for (let j = i + 1; j < targets.length; j++) {
    if (v2 && targets[i].it.key === targets[j].it.key) continue;
    const g = gap(targets[i].q, targets[j].q);
    if (g < TARGET_GAP) errors.push(`${targets[i].name} vs ${targets[j].name}: ${g.toFixed(1)} < ${TARGET_GAP}`);
  }
  const { x, y, width, height } = targets[i].t, r = cfg.safePlayRect;
  if (x < r.x || y < r.y || x + width > r.x + r.width || y + height > r.y + r.height) errors.push(`${targets[i].name} is outside safePlayRect`);
  if (y < TARGET_TOP) errors.push(`${targets[i].name} top ${y} < ${TARGET_TOP} (header zone)`);
}

const modes = v2 ? ['normal', 'easy'] : ['normal'];
const zones = v2 ? cfg.startZones.map((z) => [z.x, z.y, z.x + z.width, z.y + z.height]) : [[8, 584, 382, 808]];
const occl = (cfg.occluders ?? []).map((o) => ({ ...o, quads: o.rects.map(([x, y, w, h]) => corners({ x, y, width: w, height: h })) }));
for (const mode of modes) {
  const items = cfg.items.filter((it) => !v2 || it.modes.includes(mode));
  const S = items.map((it) => {
    const s = mode === 'easy' && it.easy ? it.easy.start : it.start;
    const back = mode === 'normal' && s.layer === 'back';
    return { it, s, back, name: `[${mode}] ${it.id} start`, q: corners(box(it, s)) };
  });
  let minStart = Infinity, hidden = 0;
  S.forEach((a, i) => {
    for (let j = i + 1; j < S.length; j++) {
      const b = S[j];
      if (a.s.under === b.it.id || b.s.under === a.it.id) continue;
      const g = gap(a.q, b.q);
      minStart = Math.min(minStart, g);
      if (g < START_GAP[mode]) errors.push(`${a.name} vs ${b.it.id}: ${g.toFixed(1)} < ${START_GAP[mode]}`);
    }
    for (const t of targets) {
      const g = gap(a.q, t.q);
      if (g < TARGET_CLEAR) errors.push(`${a.name} vs ${t.name}: ${g.toFixed(1)} < ${TARGET_CLEAR}`);
    }
    const bb = bbox(a.q).map((v) => +v.toFixed(1));
    if (!zones.some((z) => bb[0] >= z[0] && bb[1] >= z[1] && bb[2] <= z[2] && bb[3] <= z[3])) errors.push(`${a.name}: rotated bbox ${bb.join(',')} is in no start zone`);
    if (!a.back) for (const o of occl) if (!o.itemsMayRest && o.quads.some((q) => overlaps(a.q, q))) errors.push(`${a.name} lies on top of occluder ${o.id} (use layer "back" or move it)`);
    // 4. visibility: covered by occluders (back only) and by every item stacked above it
    const above = S.filter((b, j) => b !== a && ((a.back && !b.back) || (a.back === b.back && j > i))).map((b) => b.q);
    const covers = a.back ? occl.flatMap((o) => o.quads) : [];
    const v = visibility(box(a.it, a.s), [...above, ...covers]);
    if (v.fraction < 0.9) { hidden++; info.push(`${a.name}: ${(v.fraction * 100).toFixed(0)} % visible, square ${v.square}`); }
    if (v.fraction < MIN_VISIBLE || v.square < MIN_SQUARE) errors.push(`${a.name}: only ${(v.fraction * 100).toFixed(0)} % visible (min ${MIN_VISIBLE * 100}), largest visible square ${v.square} (min ${MIN_SQUARE})`);
  });
  if (v2) {
    const [lo, hi] = HIDDEN[mode];
    if (hidden < lo || hidden > hi) errors.push(`[${mode}] ${hidden} partly hidden starts, want ${lo}..${hi}`);
    const decoys = items.filter((i) => i.decoy).length, c = COUNTS[mode];
    if (items.length < c.items[0] || items.length > c.items[1]) errors.push(`[${mode}] ${items.length} items, want ${c.items.join('..')}`);
    if (decoys < c.decoys[0] || decoys > c.decoys[1]) errors.push(`[${mode}] ${decoys} decoys, want ${c.decoys.join('..')}`);
    if (items.filter((i) => i.last).length !== 1) errors.push(`[${mode}] needs exactly one last item`);
    const slots = items.filter((i) => i.key === 'basket').length;
    if (slots < decoys) errors.push(`[${mode}] ${decoys} decoys but ${slots} basket slots`);
  }
  info.push(`[${mode}] ${S.length} starts, closest pair ${minStart.toFixed(1)} units, ${hidden} partly hidden`);
}
// 7, 8
const keys = new Map();
for (const it of cfg.items) {
  if (Math.min(it.width, it.height) < MIN_SIDE || it.width * it.height < MIN_AREA) errors.push(`${it.id}: ${it.width}x${it.height} is below ${MIN_SIDE} units / ${MIN_AREA} units^2`);
  if (!existsSync(new URL(it.art, base))) errors.push(`${it.id}: missing art ${it.art}`);
  if (it.ghost && !existsSync(new URL(it.ghost, base))) errors.push(`${it.id}: missing ghost ${it.ghost}`);
  if (v2 && it.modes.includes('easy') && !it.ghost) errors.push(`${it.id} is in easy mode but has no ghost`);
  if (v2 && !it.decoy) { if (keys.has(it.key)) errors.push(`key ${it.key} used by ${keys.get(it.key)} and ${it.id}`); keys.set(it.key, it.id); }
  if (v2 && it.decoy && it.key !== 'basket') errors.push(`${it.id}: decoys use key "basket"`);
}

if (errors.length) {
  console.error(`check-layout: ${errors.length} problem(s)\n  ` + errors.join('\n  '));
  console.error(info.join('\n'));
  process.exit(1);
}
console.log(`check-layout: ok (v${cfg.version ?? 1}, ${cfg.items.length} items, ${targets.length} targets)\n  ` + info.join('\n  '));
