// Shared geometry for design/tools (no dependencies). Boxes are { x, y, width, height, rotation } in room units,
// x/y = top-left of the unrotated box, rotation in degrees around the box centre.
export function corners({ x, y, width: w, height: h, rotation = 0 }) {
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
export function overlaps(A, B) {
  for (const P of [A, B]) for (let i = 0; i < 4; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % 4];
    const nx = y1 - y2, ny = x2 - x1;
    const pa = A.map(([x, y]) => x * nx + y * ny), pb = B.map(([x, y]) => x * nx + y * ny);
    if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
  }
  return true;
}
export function gap(A, B) {
  if (overlaps(A, B)) return 0;
  let d = Infinity;
  for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < 4; i++) d = Math.min(d, segDist(p, Q[i], Q[(i + 1) % 4]));
  return d;
}
export function bbox(q) {
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
function inQuad(q, px, py) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = q[i], [x2, y2] = q[(i + 1) % 4];
    const c = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1);
    if (c !== 0) { if (sign && Math.sign(c) !== sign) return false; sign = Math.sign(c); }
  }
  return true;
}
const inRect = (r, px, py) => px >= r[0] && px <= r[0] + r[2] && py >= r[1] && py <= r[1] + r[3];
/**
 * Visible part of a box: samples it every `step` units; a sample is hidden when it lies in one of the
 * cover quads or cover rects ([x, y, w, h]). Returns { fraction, square }: square = side of the largest
 * fully visible axis-aligned square (in item units, multiple of step) found in the item's own grid.
 */
export function visibility(box, coverQuads = [], coverRects = [], step = 2) {
  const { x, y, width: w, height: h, rotation = 0 } = box;
  const cx = x + w / 2, cy = y + h / 2, r = (rotation * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const nx = Math.floor(w / step), ny = Math.floor(h / step);
  const vis = [];
  let seen = 0;
  for (let j = 0; j < ny; j++) {
    const row = [];
    for (let i = 0; i < nx; i++) {
      const lx = -w / 2 + (i + 0.5) * step, ly = -h / 2 + (j + 0.5) * step;
      const px = cx + lx * c - ly * s, py = cy + lx * s + ly * c;
      const hidden = coverQuads.some((q) => inQuad(q, px, py)) || coverRects.some((rc) => inRect(rc, px, py));
      row.push(hidden ? 0 : 1);
      if (!hidden) seen++;
    }
    vis.push(row);
  }
  // largest all-visible square (dynamic programming)
  let best = 0;
  const dp = vis.map((row) => row.map(() => 0));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (!vis[j][i]) continue;
    dp[j][i] = j && i ? 1 + Math.min(dp[j - 1][i], dp[j][i - 1], dp[j - 1][i - 1]) : 1;
    best = Math.max(best, dp[j][i]);
  }
  return { fraction: seen / (nx * ny), square: best * step };
}

/**
 * Visibility of every start of one mode, the same way the game stacks them (difficulty.md section 6):
 * a start is covered by every item drawn above it (later in items[] on the same layer, or any non-back item
 * when it is on layer "back") and, when on layer "back", by the occluder rects. `items` = [{ it, s }] in items[] order
 * (s = the start used in that mode; back = s.layer === 'back' in normal). Returns [{ fraction, square }].
 * HIDDEN_MAX: a start counts as partly hidden when it is at most this visible.
 */
export const HIDDEN_MAX = 0.8;
export function startVisibility(list, occluderRects, mode) {
  const box = ({ it, s }) => ({ x: s.x, y: s.y, width: it.width, height: it.height, rotation: s.rotation ?? 0 });
  const back = list.map(({ s }) => mode === 'normal' && s.layer === 'back');
  const quads = list.map((e) => corners(box(e)));
  const occl = occluderRects.map(([x, y, w, h]) => corners({ x, y, width: w, height: h }));
  return list.map((e, i) => {
    const above = quads.filter((q, j) => j !== i && ((back[i] && !back[j]) || (back[i] === back[j] && j > i)));
    return visibility(box(e), [...above, ...(back[i] ? occl : [])]);
  });
}
