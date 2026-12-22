// Checks a scene layout (targets.json) against the layout rules in docs/design/style-guide.md section 8.
//   node design/tools/check-layout.mjs              (every scene in design/scenes/; exits 1 on any failure)
//   node design/tools/check-layout.mjs living-room  (one scene; its layout is the file scene.json names)
// No dependencies. F11: also checks that the scene's "dropped" ids exist and never include the last item.
// Rules:
//   1. Start boxes, rotated by start.rotation around their centre, keep >= START_GAP units clear of
//      every other start box and of every target box.
//   2. Rotated start boxes stay inside room x [EDGE, room width - EDGE] (width from the layout's viewBox)
//      and y [startBand.top, startBand.bottom] (scene.json).
//   3. Target boxes keep >= TARGET_GAP units clear of each other (dashed outlines never touch).
//   4. Every target sits inside safePlayRect.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const START_GAP = 8;
const TARGET_GAP = 2;
const EDGE = 8;

const SCENES = fileURLToPath(new URL('../scenes/', import.meta.url));

function corners({ x, y, width: w, height: h, rotation = 0 }) {
  const cx = x + w / 2, cy = y + h / 2, r = (rotation * Math.PI) / 180;
  const c = Math.cos(r), s = Math.sin(r);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([dx, dy]) => [cx + dx * c - dy * s, cy + dx * s + dy * c]);
}
function segDist(p, a, b) {
  const [px, py] = p, [ax, ay] = a, [bx, by] = b;
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
function overlaps(A, B) {
  // separating axis test for two convex quads
  for (const P of [A, B]) for (let i = 0; i < 4; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % 4];
    const nx = y1 - y2, ny = x2 - x1;
    const pa = A.map(([x, y]) => x * nx + y * ny), pb = B.map(([x, y]) => x * nx + y * ny);
    if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
  }
  return true;
}
function gap(A, B) {
  if (overlaps(A, B)) return 0;
  let d = Infinity;
  for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < 4; i++) d = Math.min(d, segDist(p, Q[i], Q[(i + 1) % 4]));
  return d;
}

function check(id) {
  const dir = path.join(SCENES, id);
  const scene = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
  const cfg = JSON.parse(readFileSync(path.join(dir, scene.layout), 'utf8'));
  const ROOM_W = cfg.viewBox[2];
  const { top: START_TOP, bottom: START_BOTTOM } = scene.startBand;
  const starts = cfg.items.map((it) => ({ name: `${it.id} start`, q: corners({ ...it.start, width: it.width, height: it.height }) }));
  const targets = cfg.items.map((it) => ({ name: `${it.id} target (${it.target.spot})`, q: corners(it.target), t: it.target }));
  const errors = [];
  let minStart = Infinity;

  for (let i = 0; i < starts.length; i++) {
    for (let j = i + 1; j < starts.length; j++) {
      const g = gap(starts[i].q, starts[j].q);
      minStart = Math.min(minStart, g);
      if (g < START_GAP) errors.push(`${starts[i].name} vs ${starts[j].name}: ${g.toFixed(1)} < ${START_GAP}`);
    }
    for (const t of targets) {
      const g = gap(starts[i].q, t.q);
      if (g < START_GAP) errors.push(`${starts[i].name} vs ${t.name}: ${g.toFixed(1)} < ${START_GAP}`);
    }
    const xs = starts[i].q.map((p) => p[0]), ys = starts[i].q.map((p) => p[1]);
    const bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => +v.toFixed(1));
    if (bb[0] < EDGE || bb[2] > ROOM_W - EDGE || bb[1] < START_TOP || bb[3] > START_BOTTOM) errors.push(`${starts[i].name}: rotated bbox ${bb.join(',')} leaves x ${EDGE}..${ROOM_W - EDGE}, y ${START_TOP}..${START_BOTTOM}`);
  }
  for (let i = 0; i < targets.length; i++) {
    for (let j = i + 1; j < targets.length; j++) {
      const g = gap(targets[i].q, targets[j].q);
      if (g < TARGET_GAP) errors.push(`${targets[i].name} vs ${targets[j].name}: ${g.toFixed(1)} < ${TARGET_GAP}`);
    }
    const { x, y, width, height } = targets[i].t, r = cfg.safePlayRect;
    if (x < r.x || y < r.y || x + width > r.x + r.width || y + height > r.y + r.height) errors.push(`${targets[i].name} is outside safePlayRect`);
  }

  for (const [difficulty, ids] of Object.entries(scene.dropped ?? {})) {
    if (difficulty.startsWith('_')) continue;
    for (const id of ids) {
      const it = cfg.items.find((i) => i.id === id);
      if (!it) errors.push(`dropped.${difficulty}: no item "${id}" in the layout`);
      else if (it.last) errors.push(`dropped.${difficulty}: "${id}" is the last item and can never be dropped`);
    }
  }

  if (errors.length) {
    console.error(`check-layout ${id}: ${errors.length} problem(s)\n  ` + errors.join('\n  '));
    return false;
  }
  console.log(`check-layout ${id}: ok (${starts.length} starts, ${targets.length} targets; closest start pair ${minStart.toFixed(1)} units)`);
  return true;
}

const ids = process.argv[2]
  ? [process.argv[2]]
  : readdirSync(SCENES, { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(path.join(SCENES, d.name, 'scene.json')))
      .map((d) => d.name);
let ok = ids.length > 0;
if (!ok) console.error('check-layout: no scene found');
for (const id of ids) ok = check(id) && ok;
if (!ok) process.exit(1);
