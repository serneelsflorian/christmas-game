// Checks every scene layout (targets.json) against the layout rules in docs/design/style-guide.md section 8 and,
// for schema version 2, docs/design/difficulty.md sections 4 to 8.
//   node design/tools/check-layout.mjs              (every scene in design/scenes/; exits 1 on any failure)
//   node design/tools/check-layout.mjs living-room  (one scene; its layout is the file its scene.json names)
//   node design/tools/check-layout.mjs office --layout=render/targets.json   (only that layout file of the scene, with the
//        labels of a render.json next to it; for a rendered layout whose pictures are not there yet)
// No dependencies. Room width comes from the layout's viewBox; art and layer paths are relative to the scene's
// artRoot (scene.json). Version 1 layouts keep the F11 rules: one start band (scene.json startBand, x EDGE..width-EDGE),
// START_GAP_V1 between starts and to targets, targets apart and inside safePlayRect.
// Scene checks (F11): every "dropped" id exists and is never the last item; every item has a label. For v2 layouts the
// layout's `modes` is the source of truth (the build reads it, src/rules.ts): scene.json needs no "dropped", and one that
// is still there must equal the items whose modes exclude that mode. v2 layers: layers.room and layers.lit are the files
// scene.json names as room and roomLit, and layers.front exists (the game finds it by that path).
// Rules (v2; per mode, with the starts of that mode: easy uses item.easy.start when present):
//   1. Start boxes, rotated around their centre, keep >= START_GAP[mode] units clear of each other, except a
//      start with `under: <id>` may overlap that item; every start keeps >= TARGET_CLEAR units clear of every target.
//   2. Rotated start boxes stay inside one of startZones; normal starts use >= MIN_ZONES zones.
//   3. Starts not on layer "back" do not overlap occluders, except occluders with itemsMayRest.
//   4. Every start is >= MIN_VISIBLE of its box visible and shows an all-visible square >= MIN_SQUARE units
//      (covered by: front occluders for layer-back starts; any item stacked above it). geom.startVisibility.
//   5. Partly hidden starts (visible <= HIDDEN_MAX, 80 %): normal HIDDEN.normal[0]..[1]; easy none. start.hidden
//      must be set exactly on those.
//   6. Targets keep >= TARGET_GAP clear of each other (spots that share a key, the basket, may overlap),
//      sit inside safePlayRect, and none starts above room y TARGET_TOP (header rule, style guide section 6).
//   7. Item art >= MIN_SIDE units on its short side and >= MIN_AREA units^2; the art viewBox has the box's aspect
//      ratio; art and ghost files exist; every easy item has a ghost and only easy items have one.
//   8. Counts per mode (items, decoys), exactly one last item in every mode, non-decoy keys unique,
//      basket slots >= decoys.
//   9. `start.under` names an item of the same mode that comes LATER in items[] and whose start box overlaps.
//  10. No start box covers a cue rect (cfg.cues: the spot cues drawn in room.svg / room-front.svg).
//  11. Snap radius <= half the centre distance to the nearest other spot of the same group (look-alikes are tested).
//  12. Starts are >= FAR_MIN units (centre to target centre) from their own spot, in every mode (F13 review: easy
//      too); < FAR_WANT is reported.
//  13. Hit boxes (AABB of the rotated art, padded to 44 CSS px at the smallest room scale 0.787 = 55.9 units):
//      overlaps above HIT_REPORT of the smaller box are reported, above HIT_FAIL fail.
//  14. Easy decor: modes.easy.otherItems "decor" => every normal-only non-decoy item has easy.decor; help.order
//      lists every unlocked normal item once; target.lit names a group id in room-lit.svg.
//  15. Start look (difficulty.md section 8): every start is >= START_OFF degrees off square (0/90/180/270), or a
//      thing at least as tall as wide lying on its side (within START_OFF of +-90). The present (last item, it sits
//      flat on the floor) is exempt. Easy starts fail (F13 review); normal starts are reported only, because the
//      living room's normal layout predates the rule. START_LOOK_GRANDFATHERED lists easy starts that predate it:
//      they are reported, not failed (living room; fix them in its generator, then empty the list).
//  16. Toast clear: no start (normal or easy; top of the rotated bounding box) and no target top edge above room y
//      TOAST_CLEAR_Y. Toasts sit at the top, under the header (style guide section 6), and fail, not report.
// A room for the race only (F26, RACE_ONLY_SCENES in src/sceneList.ts) is rendered only and has no easy mode and no present:
// its layout gets every rule for normal, and must have no last item, nothing in easy, and no rule about SVG files.
// Rendered scenes (V1, #72): a scene with a render/ folder also gets the checks of rendered.mjs (files, sizes, alpha,
// boxes, budget), and when its render.json names a layout of its own, that layout gets every rule above except the
// ones about SVG files.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { corners, gap, bbox, overlaps, startVisibility, HIDDEN_MAX } from './geom.mjs';
import { checkRender, isRaceOnly, renderedScenes } from './rendered.mjs';

const START_GAP = { normal: 6, easy: 8 };
const TARGET_CLEAR = 8;
const TARGET_GAP = 2;
const TARGET_TOP = 156;
const MIN_VISIBLE = 0.35, MIN_SQUARE = 16;
const HIDDEN = { normal: [3, 6], easy: [0, 0] };
const COUNTS = { normal: { items: [22, 26], decoys: [3, 5] }, easy: { items: [8, 10], decoys: [0, 0] } };
const MIN_SIDE = 20, MIN_AREA = 450;
const MIN_ZONES = 2;
const FAR_MIN = 100, FAR_WANT = 150;
const HIT = 44 / 0.787, HIT_REPORT = 0.25, HIT_FAIL = 0.5;
const START_OFF = 20;
// Toasts sit under the header (style guide section 6: top calc(var(--header-zone) + 8px)). On the smallest phone
// (390x664 CSS px, room scale 0.787) a toast covers room y up to ~142, so nothing to pick up or aim at goes above it.
const TOAST_CLEAR_Y = 142;
const START_LOOK_GRANDFATHERED = { 'living-room': ['bauble-red', 'mug-cocoa', 'gift-small'] };

const START_GAP_V1 = 8, EDGE = 8;

const SCENES = fileURLToPath(new URL('../scenes/', import.meta.url));

/** `ownLayout`: the layout of the scene's rendered version, instead of the one scene.json names; `labels`: its labels. */
function check(id, ownLayout = null, labels = {}) {
const dir = path.join(SCENES, id);
const scene = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
const cfg = JSON.parse(readFileSync(ownLayout ?? path.join(dir, scene.layout), 'utf8'));
const artRoot = path.join(dir, scene.artRoot ?? '');
const read = (p) => readFileSync(path.join(artRoot, p), 'utf8');
const has = (p) => existsSync(path.join(artRoot, p));
const ROOM_W = cfg.viewBox[2];
const errors = [];
const info = [];
const v2 = cfg.version === 2;
const raceOnly = isRaceOnly(id);
const svgArt = ownLayout === null && !raceOnly;
const title = ownLayout === null ? id : `${id} (render layout)`;

const box = (it, s) => ({ x: s.x, y: s.y, width: it.width, height: it.height, rotation: s.rotation ?? 0 });
const centre = (b) => [b.x + b.width / 2, b.y + b.height / 2];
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
  if (v2 && y < TARGET_TOP) errors.push(`${targets[i].name} top ${y} < ${TARGET_TOP} (header zone)`);
  // 16. toast clear (targets)
  if (y < TOAST_CLEAR_Y) errors.push(`${targets[i].name} top ${y} < ${TOAST_CLEAR_Y} (rule 16, toast zone)`);
}
// 11. snap radius vs same-group spots
for (const a of cfg.items) {
  if (a.decoy) continue;
  let nearest = Infinity, who = '';
  for (const b of cfg.items) {
    if (b === a || b.decoy || b.group !== a.group || b.key === a.key) continue;
    const [ax, ay] = centre(a.target), [bx, by] = centre(b.target);
    const d = Math.hypot(ax - bx, ay - by);
    if (d < nearest) { nearest = d; who = b.id; }
  }
  if (nearest < Infinity && a.snapRadius > nearest / 2 + 1e-9) errors.push(`${a.id}: snapRadius ${a.snapRadius} > half the distance (${(nearest / 2).toFixed(1)}) to ${who}'s spot`);
}

const modes = v2 && !raceOnly ? ['normal', 'easy'] : ['normal'];
const zones = v2
  ? cfg.startZones.map((z) => [z.x, z.y, z.x + z.width, z.y + z.height])
  : [[EDGE, scene.startBand.top, ROOM_W - EDGE, scene.startBand.bottom]];
const startGap = (mode) => (v2 ? START_GAP[mode] : START_GAP_V1);
const targetClear = v2 ? TARGET_CLEAR : START_GAP_V1;
const occl = (cfg.occluders ?? []).map((o) => ({ ...o, quads: o.rects.map(([x, y, w, h]) => corners({ x, y, width: w, height: h })) }));
const cues = (cfg.cues ?? []).map((c) => ({ ...c, q: corners({ x: c.rect[0], y: c.rect[1], width: c.rect[2], height: c.rect[3] }) }));
for (const mode of modes) {
  const items = cfg.items.filter((it) => !v2 || it.modes.includes(mode));
  const S = items.map((it) => {
    const s = mode === 'easy' && it.easy?.start ? it.easy.start : it.start;
    const back = mode === 'normal' && s.layer === 'back';
    return { it, s, back, name: `[${mode}] ${it.id} start`, q: corners(box(it, s)) };
  });
  const vis = v2 ? startVisibility(S.map(({ it, s }) => ({ it, s })), occl.flatMap((o) => o.rects), mode) : [];
  let minStart = Infinity, hidden = 0;
  const zonesUsed = new Set(), near = [], looks = [];
  S.forEach((a, i) => {
    for (let j = i + 1; j < S.length; j++) {
      const b = S[j];
      if (a.s.under === b.it.id || b.s.under === a.it.id) continue;
      const g = gap(a.q, b.q);
      minStart = Math.min(minStart, g);
      if (g < startGap(mode)) errors.push(`${a.name} vs ${b.it.id}: ${g.toFixed(1)} < ${startGap(mode)}`);
    }
    for (const t of targets) {
      const g = gap(a.q, t.q);
      if (g < targetClear) errors.push(`${a.name} vs ${t.name}: ${g.toFixed(1)} < ${targetClear}`);
    }
    const bb = bbox(a.q).map((v) => +v.toFixed(1));
    const zi = zones.findIndex((z) => bb[0] >= z[0] && bb[1] >= z[1] && bb[2] <= z[2] && bb[3] <= z[3]);
    // 16. toast clear (starts): the top of the rotated bounding box
    if (bb[1] < TOAST_CLEAR_Y) errors.push(`${a.name}: rotated bbox top ${bb[1]} < ${TOAST_CLEAR_Y} (rule 16, toast zone)`);
    if (zi < 0) errors.push(`${a.name}: rotated bbox ${bb.join(',')} is in no start zone`); else zonesUsed.add(zi);
    if (v2 && !a.back) for (const o of occl) if (!o.itemsMayRest && o.quads.some((q) => overlaps(a.q, q))) errors.push(`${a.name} lies on top of occluder ${o.id} (use layer "back" or move it)`);
    // 10. cues
    if (v2) for (const c of cues) if (overlaps(a.q, c.q)) errors.push(`${a.name} covers cue ${c.id}`);
    // 9. under
    if (v2 && a.s.under) {
      const j = S.findIndex((b) => b.it.id === a.s.under);
      if (j < 0) errors.push(`${a.name}: under "${a.s.under}" is not an item of this mode`);
      else if (j < i) errors.push(`${a.name}: under "${a.s.under}" must come later in items[] (it is drawn above)`);
      else if (!overlaps(a.q, S[j].q)) errors.push(`${a.name}: under "${a.s.under}" but the boxes do not overlap (stale)`);
    }
    // 4, 5. visibility
    if (v2) {
      const v = vis[i];
      const isHidden = v.fraction <= HIDDEN_MAX;
      if (isHidden) { hidden++; info.push(`${a.name}: ${(v.fraction * 100).toFixed(0)} % visible, square ${v.square} (partly hidden)`); }
      if (mode === 'normal' && !!a.s.hidden !== isHidden) errors.push(`${a.name}: start.hidden is ${!!a.s.hidden} but it is ${(v.fraction * 100).toFixed(0)} % visible (hidden <= ${HIDDEN_MAX * 100} %)`);
      if (v.fraction < MIN_VISIBLE || v.square < MIN_SQUARE) errors.push(`${a.name}: only ${(v.fraction * 100).toFixed(0)} % visible (min ${MIN_VISIBLE * 100}), largest visible square ${v.square} (min ${MIN_SQUARE})`);
    }
    // 15. start look
    if (v2 && !a.it.last) {
      const r = (((a.s.rotation ?? 0) % 360) + 360) % 360, m = r % 90, off = Math.min(m, 90 - m);
      const side = a.it.height >= a.it.width && Math.abs((r % 180) - 90) <= START_OFF;
      if (off < START_OFF && !side) {
        const msg = `${a.it.id} ${a.s.rotation ?? 0}`;
        if (mode === 'easy' && !(START_LOOK_GRANDFATHERED[id] ?? []).includes(a.it.id)) errors.push(`${a.name}: rotation ${a.s.rotation ?? 0} is ${off} deg off square (min ${START_OFF}, or a tall thing lying on its side)`);
        else looks.push(msg);
      }
    }
    // 12. distance to own spot
    if (v2) {
      const [sx, sy] = centre(box(a.it, a.s)), [tx, ty] = centre(a.it.target);
      const d = Math.hypot(sx - tx, sy - ty);
      if (d < FAR_MIN) errors.push(`${a.name}: ${d.toFixed(0)} units from its own spot (min ${FAR_MIN})`);
      else if (d < FAR_WANT) near.push(`${a.it.id} ${d.toFixed(0)}`);
    }
  });
  // 13. hit boxes
  const hits = [];
  if (v2) {
    const hb = S.map((a) => { const [x0, y0, x1, y1] = bbox(a.q); const w = Math.max(HIT, x1 - x0), h = Math.max(HIT, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; });
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
      const A = hb[i], Bx = hb[j];
      const ox = Math.min(A[2], Bx[2]) - Math.max(A[0], Bx[0]), oy = Math.min(A[3], Bx[3]) - Math.max(A[1], Bx[1]);
      if (ox <= 0 || oy <= 0) continue;
      const frac = (ox * oy) / Math.min((A[2] - A[0]) * (A[3] - A[1]), (Bx[2] - Bx[0]) * (Bx[3] - Bx[1]));
      if (frac > HIT_FAIL) errors.push(`[${mode}] hit boxes of ${S[i].it.id} and ${S[j].it.id} overlap ${(frac * 100).toFixed(0)} % (max ${HIT_FAIL * 100})`);
      else if (frac > HIT_REPORT) hits.push(`${S[i].it.id}/${S[j].it.id} ${(frac * 100).toFixed(0)} %`);
    }
  }
  if (v2) {
    const [lo, hi] = HIDDEN[mode];
    if (hidden < lo || hidden > hi) errors.push(`[${mode}] ${hidden} partly hidden starts, want ${lo}..${hi}`);
    if (mode === 'normal' && zonesUsed.size < MIN_ZONES) errors.push(`[normal] starts use ${zonesUsed.size} start zone(s), want >= ${MIN_ZONES}`);
    const decoys = items.filter((i) => i.decoy).length, c = COUNTS[mode];
    if (items.length < c.items[0] || items.length > c.items[1]) errors.push(`[${mode}] ${items.length} items, want ${c.items.join('..')}`);
    if (decoys < c.decoys[0] || decoys > c.decoys[1]) errors.push(`[${mode}] ${decoys} decoys, want ${c.decoys.join('..')}`);
    const last = items.filter((i) => i.last).length;
    if (last !== (raceOnly ? 0 : 1)) errors.push(raceOnly ? 'a room for the race has no last item' : `[${mode}] needs exactly one last item`);
    const slots = cfg.basket?.slots?.length ?? 0;
    if (slots < decoys) errors.push(`[${mode}] ${decoys} decoys but ${slots} basket slots`);
  }
  info.push(`[${mode}] ${S.length} starts in ${zonesUsed.size} zone(s), closest pair ${minStart.toFixed(1)} units, ${hidden} partly hidden (<= ${HIDDEN_MAX * 100} % visible)`);
  if (near.length) info.push(`[${mode}] starts ${FAR_MIN}..${FAR_WANT} units from their own spot: ${near.join(', ')}`);
  if (looks.length) info.push(`[${mode}] starts square to the room (rule 15, ${mode === 'easy' ? 'grandfathered' : 'reported in normal'}): ${looks.join(', ')}`);
  if (hits.length) info.push(`[${mode}] hit-box overlaps > ${HIT_REPORT * 100} % of the smaller box (tie-break: nearest art edge): ${hits.join(', ')}`);
}
// 7, 8, 14
const keys = new Map();
const lit = v2 && svgArt ? read(cfg.layers.lit) : '';
for (const it of cfg.items) {
  if (v2 && Math.min(it.width, it.height) < MIN_SIDE || it.width * it.height < MIN_AREA) errors.push(`${it.id}: ${it.width}x${it.height} is below ${MIN_SIDE} units / ${MIN_AREA} units^2`);
  if (!svgArt) { /* rendered images: rendered.mjs */ }
  else if (!has(it.art)) errors.push(`${it.id}: missing art ${it.art}`);
  else if (v2) {
    const vb = read(it.art).match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
    if (Math.abs(vb[2] / vb[3] - it.width / it.height) > 0.02 * (it.width / it.height)) errors.push(`${it.id}: art viewBox ${vb[2]}x${vb[3]} does not match the box ${it.width}x${it.height}`);
  }
  if (svgArt && it.ghost && !has(it.ghost)) errors.push(`${it.id}: missing ghost ${it.ghost}`);
  if (v2 && it.modes.includes('easy') && !it.ghost) errors.push(`${it.id} is in easy mode but has no ghost`);
  if (v2 && !it.modes.includes('easy') && it.ghost) errors.push(`${it.id} has a ghost but is not in easy (ghosts are easy only)`);
  if (v2 && !it.decoy) { if (keys.has(it.key)) errors.push(`key ${it.key} used by ${keys.get(it.key)} and ${it.id}`); keys.set(it.key, it.id); }
  if (v2 && it.decoy && it.key !== 'basket') errors.push(`${it.id}: decoys use key "basket"`);
  if (raceOnly && it.modes.includes('easy')) errors.push(`${it.id} is in easy, a room for the race is normal only`);
  if (v2 && !raceOnly && cfg.modes.easy.otherItems === 'decor' && !it.decoy && !it.modes.includes('easy') && !it.easy?.decor) errors.push(`${it.id}: normal-only item without easy.decor`);
  if (v2 && svgArt && it.target.lit && !lit.includes(`id="${it.target.lit}"`)) errors.push(`${it.id}: target.lit ${it.target.lit} is not a group in ${cfg.layers.lit}`);
}
if (v2) {
  const order = cfg.modes.normal.help.order, want = cfg.items.filter((i) => i.modes.includes('normal') && !i.locked).map((i) => i.id);
  if (order.length !== want.length || want.some((id) => order.filter((o) => o === id).length !== 1)) errors.push(`modes.normal.help.order must list every unlocked normal item once`);
}

// F11 scene checks: labels and dropped
for (const it of cfg.items) if (!labels[it.id] && !scene.labels?.[it.id]) errors.push(`${it.id}: no label in scene.json labels`);
for (const [difficulty, ids] of Object.entries((svgArt && scene.dropped) || {})) {
  if (difficulty.startsWith('_')) continue;
  for (const did of ids) {
    const it = cfg.items.find((i) => i.id === did);
    if (!it) errors.push(`dropped.${difficulty}: no item "${did}" in the layout`);
    else if (it.last) errors.push(`dropped.${difficulty}: "${did}" is the last item and can never be dropped`);
  }
}
if (v2 && svgArt) {
  for (const [k, file] of [['room', scene.room], ['lit', scene.roomLit]]) {
    if (path.resolve(artRoot, cfg.layers[k]) !== path.resolve(dir, file)) errors.push(`layers.${k} (${cfg.layers[k]}) is not the file scene.json names (${file})`);
  }
  if (!has(cfg.layers.front)) errors.push(`layers.front: missing ${cfg.layers.front}`);
  for (const mode of ['normal', 'easy']) {
    if (!scene.dropped) break;
    const want = cfg.items.filter((i) => !i.modes.includes(mode)).map((i) => i.id).sort();
    const got = [...(scene.dropped?.[mode] ?? [])].sort();
    if (want.join() !== got.join()) errors.push(`scene.json dropped.${mode} must be the items whose modes exclude ${mode} (layout modes are the source of truth): want [${want.join(', ')}], got [${got.join(', ')}]`);
  }
}

if (errors.length) {
  console.error(`check-layout ${title}: ${errors.length} problem(s)\n  ` + errors.join('\n  '));
  console.error(info.join('\n'));
  return false;
}
console.log(`check-layout ${title}: ok (v${cfg.version ?? 1}, ${cfg.items.length} items, ${targets.length} targets)\n  ` + info.join('\n  '));
return true;
}

/** The rendered version of a scene. */
function checkRendered(id) {
  const r = checkRender(id);
  const warnings = r.warnings.map((w) => `\n  warning: ${w}`).join('');
  if (r.errors.length) console.error(`check-layout ${id} (render): ${r.errors.length} problem(s)\n  ${r.errors.join('\n  ')}${warnings}`);
  else console.log(`check-layout ${id} (render): ok (${r.info})${warnings}`);
  const ownLayout = r.layoutFile && path.dirname(r.layoutFile) === path.join(SCENES, id, 'render');
  return (!ownLayout || check(id, r.layoutFile, r.labels)) && r.errors.length === 0;
}

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const onlyLayout = process.argv.find((a) => a.startsWith('--layout='))?.slice('--layout='.length);
if (onlyLayout) {
  if (!args[0]) { console.error('check-layout: --layout needs a scene'); process.exit(1); }
  const file = path.join(SCENES, args[0], onlyLayout), manifest = path.join(path.dirname(file), 'render.json');
  const labels = existsSync(manifest) ? (JSON.parse(readFileSync(manifest, 'utf8')).labels ?? {}) : {};
  process.exit(check(args[0], file, labels) ? 0 : 1);
}
const ids = args[0]
  ? [args[0]]
  : readdirSync(SCENES, { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(path.join(SCENES, d.name, 'scene.json')))
      .map((d) => d.name);
let ok = ids.length > 0;
if (!ok) console.error('check-layout: no scene found');
for (const sid of ids) {
  ok = check(sid) && ok;
  if (renderedScenes().includes(sid)) ok = checkRendered(sid) && ok;
}
if (!ok) process.exit(1);
