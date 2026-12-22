// F14: the photo jigsaw's geometry, pure and DOM-free (node tests run it as is): a seeded random
// source, the grid for a piece count and photo shape, the board and tray in the 390 x 844 design
// space, the cut (which side of every inner edge has the tab), the piece outlines and the scatter.
import { JIGSAW_LAYOUT, JIGSAW_SHAPE } from './config.ts';

export type Rng = () => number;

/** mulberry32: small, fast, and the same sequence for the same seed everywhere (tests are deterministic). */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Grid {
  cols: number;
  rows: number;
}

/**
 * The grid closest to `count` pieces for a photo of this shape (width / height), with pieces as
 * square as possible: no piece wider or taller than `maxPieceAspect` to 1. At least 2 x 2.
 */
export function chooseGrid(count: number, aspect: number, maxPieceAspect: number = JIGSAW_SHAPE.maxPieceAspect): Grid {
  const n = Math.max(4, Math.min(400, Math.round(count)));
  const a = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  let best: Grid = { cols: 2, rows: 2 };
  let bestScore = Infinity;
  for (let rows = 2; rows <= n; rows++) {
    for (let cols = 2; cols <= n; cols++) {
      const total = cols * rows;
      if (total > n * 2) break;
      // a piece's width / height: (photo width / cols) / (photo height / rows)
      const pieceAspect = (a * rows) / cols;
      const shape = Math.abs(Math.log(pieceAspect));
      const outOfRange = shape > Math.log(maxPieceAspect) + 1e-9 ? 100 : 0;
      const score = Math.abs(total - n) + 4 * shape + outOfRange;
      if (score < bestScore) {
        bestScore = score;
        best = { cols, rows };
      }
    }
  }
  return best;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  /** Where the solved photo goes. */
  board: Rect;
  /** Where the pieces start. */
  tray: Rect;
  /** The board's shape (the photo's, clamped to the layout's range: the photo is cropped to it, centred). */
  aspect: number;
}

/** The board (as large as fits, centred, under the title) and the tray below it, for a photo of this shape. */
export function layoutFor(photoAspect: number, L: typeof JIGSAW_LAYOUT = JIGSAW_LAYOUT): Layout {
  const aspect = Math.min(L.maxAspect, Math.max(L.minAspect, photoAspect > 0 && Number.isFinite(photoAspect) ? photoAspect : 1));
  const maxW = L.width - 2 * L.side;
  const w = Math.min(maxW, L.boardMaxHeight * aspect);
  const h = w / aspect;
  const board = { x: (L.width - w) / 2, y: L.top, w, h };
  const trayY = board.y + h + L.gap;
  const tray = { x: L.side, y: trayY, w: L.width - 2 * L.side, h: Math.max(0, L.height - L.bottom - trayY) };
  return { board, tray, aspect };
}

// ---------- the cut ----------

/** One inner edge. sign +1: the tab sticks out down (horizontal edge) or right (vertical edge). a..e: its wobble. */
export interface EdgeShape {
  sign: 1 | -1;
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
}

export interface Cut extends Grid {
  /** Horizontal inner edges: h[r][c] lies between piece (r, c) and piece (r + 1, c). rows - 1 lists of cols. */
  h: EdgeShape[][];
  /** Vertical inner edges: v[r][c] lies between piece (r, c) and piece (r, c + 1). rows lists of cols - 1. */
  v: EdgeShape[][];
}

function edge(rng: Rng, jitter: number): EdgeShape {
  const j = () => (rng() * 2 - 1) * jitter;
  return { sign: rng() < 0.5 ? 1 : -1, a: j(), b: j(), c: j(), d: j(), e: j() };
}

/** A random cut of the grid: every inner edge gets a tab on one side (random) and its own wobble. */
export function makeCut(grid: Grid, rng: Rng, jitter: number = JIGSAW_SHAPE.jitter): Cut {
  const h = Array.from({ length: grid.rows - 1 }, () => Array.from({ length: grid.cols }, () => edge(rng, jitter)));
  const v = Array.from({ length: grid.rows }, () => Array.from({ length: grid.cols - 1 }, () => edge(rng, jitter)));
  return { ...grid, h, v };
}

/** Per side of a piece: 1 a tab (sticks out), -1 a blank (goes in), 0 the flat border of the photo. */
export interface Sides {
  top: -1 | 0 | 1;
  right: -1 | 0 | 1;
  bottom: -1 | 0 | 1;
  left: -1 | 0 | 1;
}

export function sidesOf(cut: Cut, r: number, c: number): Sides {
  const neg = (s: 1 | -1) => (s === 1 ? -1 : 1) as -1 | 1;
  return {
    top: r > 0 ? neg(cut.h[r - 1][c].sign) : 0,
    right: c < cut.cols - 1 ? cut.v[r][c].sign : 0,
    bottom: r < cut.rows - 1 ? cut.h[r][c].sign : 0,
    left: c > 0 ? neg(cut.v[r][c - 1].sign) : 0,
  };
}

export type Pt = readonly [number, number];

/**
 * The classic tab as three cubic Béziers (after Draradech's jigsaw generator): from `from` to `to`,
 * bulging along `normal` (unit vector) by `sign`. Returns the 9 points after `from` (control,
 * control, end, three times). Its size scales with the edge length, so tabs stay round.
 */
export function edgePoints(e: EdgeShape, from: Pt, to: Pt, normal: Pt, tab: number = JIGSAW_SHAPE.tab): Pt[] {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const t = tab;
  const p = (u: number, v: number): Pt => [
    from[0] + (to[0] - from[0]) * u + normal[0] * v * len * e.sign,
    from[1] + (to[1] - from[1]) * u + normal[1] * v * len * e.sign,
  ];
  const { a, b, c, d } = e;
  return [
    p(0.2, a),
    p(0.5 + b + d, -t + c),
    p(0.5 - t + b, t + c),
    p(0.5 - 2 * t + b - d, 3 * t + c),
    p(0.5 + 2 * t + b - d, 3 * t + c),
    p(0.5 + t + b, t + c),
    p(0.5 + b + d, -t + c),
    p(0.8, e.e),
    p(1, 0),
  ];
}

/** How far a tab can reach past its edge, in units, for pieces of this size. */
export function tabReach(cellW: number, cellH: number, tab: number = JIGSAW_SHAPE.tab, jitter: number = JIGSAW_SHAPE.jitter): number {
  return (3 * tab + jitter) * Math.max(cellW, cellH);
}

/** The points of a piece's outline, clockwise from its top-left corner: per side, either the 9 tab points or the corner alone. */
export function outlinePoints(cut: Cut, r: number, c: number, cellW: number, cellH: number, origin: Pt = [0, 0]): { start: Pt; sides: Pt[][] } {
  const x0 = origin[0] + c * cellW;
  const y0 = origin[1] + r * cellH;
  const x1 = x0 + cellW;
  const y1 = y0 + cellH;
  const down: Pt = [0, 1];
  const right: Pt = [1, 0];
  // Edges are defined left to right (horizontal) and top to bottom (vertical); the bottom and left
  // sides walk them backwards, which for a Bézier chain is the point list reversed.
  const back = (pts: Pt[], start: Pt) => [...pts.slice(0, -1).reverse(), start];
  const top = r > 0 ? edgePoints(cut.h[r - 1][c], [x0, y0], [x1, y0], down) : [[x1, y0] as Pt];
  const rightSide = c < cut.cols - 1 ? edgePoints(cut.v[r][c], [x1, y0], [x1, y1], right) : [[x1, y1] as Pt];
  const bottom = r < cut.rows - 1 ? back(edgePoints(cut.h[r][c], [x0, y1], [x1, y1], down), [x0, y1]) : [[x0, y1] as Pt];
  const left = c > 0 ? back(edgePoints(cut.v[r][c - 1], [x0, y0], [x0, y1], right), [x0, y0]) : [[x0, y0] as Pt];
  return { start: [x0, y0], sides: [top, rightSide, bottom, left] };
}

const fmt = (n: number) => String(Math.round(n * 100) / 100);

/** The SVG path of a piece (absolute coordinates: the board's top-left corner at `origin`). */
export function piecePath(cut: Cut, r: number, c: number, cellW: number, cellH: number, origin: Pt = [0, 0]): string {
  const { start, sides } = outlinePoints(cut, r, c, cellW, cellH, origin);
  let d = `M${fmt(start[0])} ${fmt(start[1])}`;
  for (const pts of sides) {
    if (pts.length === 1) d += `L${fmt(pts[0][0])} ${fmt(pts[0][1])}`;
    else for (let i = 0; i < pts.length; i += 3) d += `C${pts.slice(i, i + 3).map((q) => `${fmt(q[0])} ${fmt(q[1])}`).join(' ')}`;
  }
  return `${d}Z`;
}

// ---------- scatter ----------

/** Fisher-Yates with the given random source. */
export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Start positions (each piece's top-left cell corner) in the tray: one jittered slot per piece in a
 * shuffled order, so pieces spread out and overlap little. The piece itself always starts inside the
 * tray (never on the board) and its tabs inside the design space. Index: row * cols + col.
 */
export function scatter(
  count: number,
  cellW: number,
  cellH: number,
  tray: Rect,
  rng: Rng,
  space: { width: number; height: number } = JIGSAW_LAYOUT,
): { x: number; y: number }[] {
  const reach = tabReach(cellW, cellH);
  const cols = Math.max(1, Math.round(Math.sqrt((count * Math.max(1, tray.w)) / Math.max(1, tray.h))));
  const rows = Math.ceil(count / cols);
  const slotW = tray.w / cols;
  const slotH = tray.h / rows;
  const slots = shuffle(
    Array.from({ length: cols * rows }, (_, i) => i),
    rng,
  ).slice(0, count);
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  return slots.map((slot) => {
    const cx = tray.x + (slot % cols + 0.5 + (rng() - 0.5) * 0.4) * slotW;
    const cy = tray.y + (Math.floor(slot / cols) + 0.5 + (rng() - 0.5) * 0.4) * slotH;
    return {
      x: clamp(cx - cellW / 2, Math.max(tray.x, reach), Math.min(tray.x + tray.w, space.width - reach) - cellW),
      y: clamp(cy - cellH / 2, tray.y, Math.min(tray.y + tray.h, space.height - reach) - cellH),
    };
  });
}
