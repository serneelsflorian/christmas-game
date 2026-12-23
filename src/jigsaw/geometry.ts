// F14: the photo jigsaw's geometry, pure and DOM-free (node tests run it as is): a seeded random
// source, the crop, the piece count and grid for the board on this phone, the board and tray in CSS
// px (docs/design/jigsaw.md sections 4 and 5), the cut (which side of every inner edge has the
// tab), the piece outlines, the snap and the tray order.
import { DRAG } from '../drag.ts';
import type { Difficulty } from '../levelConfig.ts';
import { JIGSAW_LAYOUT, JIGSAW_PIECES, JIGSAW_PLAY, JIGSAW_SHAPE } from './config.ts';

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

/** The photo's shape clamped to 9:16 .. 3:2 (section 5.2); a bad value counts as square. */
export function clampRatio(width: number, height: number, L: typeof JIGSAW_LAYOUT = JIGSAW_LAYOUT): number {
  const r = width / height;
  return Math.min(L.maxAspect, Math.max(L.minAspect, r > 0 && Number.isFinite(r) ? r : 1));
}

/** The part of the photo used (source px): the clamped ratio, centred horizontally, `cropFocusY` from the top. */
export function cropRect(width: number, height: number, L: typeof JIGSAW_LAYOUT = JIGSAW_LAYOUT): { x: number; y: number; w: number; h: number } {
  const ratio = clampRatio(width, height, L);
  let w = width;
  let h = height;
  if (w / h > ratio) w = h * ratio;
  else h = w / ratio;
  return { x: (width - w) / 2, y: (height - h) * L.cropFocusY, w, h };
}

/**
 * How many pieces to aim for (section 5.1): easy (and a photo whose short side is under 480 px)
 * always 12; normal round(board area / 58²), clamped to 16 .. 35.
 */
export function targetCount(mode: Difficulty, boardW: number, boardH: number, photoShortSide?: number, P = JIGSAW_PIECES): number {
  if (mode === 'easy' || (photoShortSide !== undefined && photoShortSide > 0 && photoShortSide < P.tinyPhoto)) return P.easy;
  const n = Math.round((boardW * boardH) / (P.targetBody * P.targetBody));
  return Math.max(P.minNormal, Math.min(P.normal, n));
}

export interface CutGrid extends Grid {
  count: number;
  target: number;
  /** A piece body on the board, CSS px. */
  bodyW: number;
  bodyH: number;
}

/**
 * The grid for a board of boardW x boardH CSS px (section 5.1): every cols 2..12 x rows 2..16 whose
 * cell is at least minBody px each way and whose shape is within 0.75 .. 1.33; the lowest
 * |cols x rows - N| / N + 0.5 |ln(cellW / cellH)| wins. Nothing fits (a board under 2 x 44 px): 2 x 2.
 */
export function cutGrid(mode: Difficulty, boardW: number, boardH: number, photoShortSide?: number): CutGrid {
  const N = targetCount(mode, boardW, boardH, photoShortSide);
  const maxA = JIGSAW_SHAPE.maxPieceAspect;
  let best: Grid = { cols: 2, rows: 2 };
  let bestScore = Infinity;
  for (let cols = 2; cols <= 12; cols++) {
    for (let rows = 2; rows <= 16; rows++) {
      const cw = boardW / cols;
      const ch = boardH / rows;
      const cr = cw / ch;
      if (cw < JIGSAW_PIECES.minBody || ch < JIGSAW_PIECES.minBody || cr < 1 / maxA - 1e-9 || cr > maxA + 1e-9) continue;
      const score = Math.abs(cols * rows - N) / N + 0.5 * Math.abs(Math.log(cr));
      if (score < bestScore) {
        bestScore = score;
        best = { cols, rows };
      }
    }
  }
  return { ...best, count: best.cols * best.rows, target: N, bodyW: boardW / best.cols, bodyH: boardH / best.rows };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Safe {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface JigsawLayout {
  /** The photo board (CSS px, inside the 6 px mat and the 2 px frame). */
  board: Rect;
  /** Where the board may go (the frame is centred in it). */
  area: Rect;
  /** Tray cell size, rows, and the tray's height including safe-bottom. */
  cell: number;
  rows: number;
  trayH: number;
}

/** The fluid tray cell for a viewport this wide: clamp(88, (W - 20) / 3.55 - 4, 104), rounded. */
export function trayCellFor(width: number, L: typeof JIGSAW_LAYOUT = JIGSAW_LAYOUT): number {
  return Math.round(Math.min(L.cellMax, Math.max(L.cellMin, (width - L.trayPadLeft) / L.trayCols - L.trayGap)));
}

/**
 * Board and tray for a viewport (section 4). Each row count (1 to 3) is tried with the fluid cell and
 * with the 88 px minimum; the most rows whose board is within 10 % of the biggest board win, then
 * the bigger cell. `lock` keeps the rows and cell chosen when the jigsaw opened: a resize then only
 * rescales the board.
 */
export function jigsawLayout(vw: number, vh: number, safe: Safe, ratio: number, lock?: { rows: number; cell: number }, L: typeof JIGSAW_LAYOUT = JIGSAW_LAYOUT): JigsawLayout {
  const fluid = trayCellFor(vw - safe.left - safe.right, L);
  const cands: [number, number][] = lock
    ? [[lock.rows, lock.cell]]
    : Array.from({ length: L.maxRows }, (_, i) => i + 1).flatMap((r): [number, number][] => (fluid > L.cellMin ? [[r, fluid], [r, L.cellMin]] : [[r, fluid]]));
  const options = cands.map(([rows, cell]) => {
    const trayH = 2 + L.trayPadTop + rows * cell + (rows - 1) * L.trayGap + L.trayPadBottom + safe.bottom;
    const area = { x: safe.left + L.side, y: safe.top + L.top, w: vw - safe.left - safe.right - 2 * L.side, h: vh - safe.top - L.top - trayH - L.gap };
    const innerW = area.w - 2 * (L.mat + 2);
    const innerH = area.h - 2 * (L.mat + 2);
    let bw = innerW;
    let bh = bw / ratio;
    if (bh > innerH) {
      bh = innerH;
      bw = bh * ratio;
    }
    bw = Math.max(0, Math.floor(bw));
    bh = Math.max(0, Math.floor(bh));
    const board = { x: Math.round(area.x + (area.w - bw) / 2), y: Math.round(area.y + (area.h - bh) / 2), w: bw, h: bh };
    return { rows, cell, trayH, area, board };
  });
  const biggest = Math.max(...options.map((o) => o.board.w * o.board.h));
  const pick = options.filter((o) => o.board.w * o.board.h >= L.rowsKeep * biggest).sort((a, b) => b.rows - a.rows || b.cell - a.cell)[0];
  return { board: pick.board, area: pick.area, cell: pick.cell, rows: pick.rows, trayH: pick.trayH };
}

/**
 * A tray piece's scale (section 4): the body plus one tab each side must fit the cell + its gap;
 * never enlarged. `tab` is how far a tab reaches past the body, in the same px.
 */
export function trayScaleFor(cell: number, bodyW: number, bodyH: number, tab: number, L: typeof JIGSAW_LAYOUT = JIGSAW_LAYOUT): number {
  return Math.min(1, (cell + L.trayGap) / (Math.max(bodyW, bodyH) + 2 * tab));
}

/** Snap radius in CSS px (section 6.2): max(28, 0.6 x the shorter cell side). */
export function snapRadius(cellW: number, cellH: number): number {
  return Math.max(JIGSAW_PLAY.snapMin, JIGSAW_PLAY.snap * Math.min(cellW, cellH));
}

/** A dropped piece snaps when its body centre is within the snap radius of its own slot's centre. */
export function snaps(piece: { x: number; y: number }, slot: { x: number; y: number }, radius: number): boolean {
  return Math.hypot(piece.x - slot.x, piece.y - slot.y) <= radius;
}

/**
 * F24 (#99): a piece also snaps within DRAG.dropMin of its slot when no other slot of the board is nearer, so two
 * slots never compete for it. `at`: the slot's row and column; `cellW`, `cellH`: a slot's size in CSS px.
 */
export function snapsIn(piece: { x: number; y: number }, slot: { x: number; y: number }, at: { r: number; c: number }, grid: Grid, cellW: number, cellH: number): boolean {
  if (snaps(piece, slot, snapRadius(cellW, cellH))) return true;
  const col = at.c + (piece.x - slot.x) / cellW;
  const row = at.r + (piece.y - slot.y) / cellH;
  const nearest = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.round(v)));
  return snaps(piece, slot, DRAG.dropMin) && nearest(col, grid.cols) === at.c && nearest(row, grid.rows) === at.r;
}

/** Tray order (section 4): the edge pieces first, then the inner ones, each group shuffled. Index: row * cols + col. */
export function trayOrder(grid: Grid, rng: Rng): number[] {
  const all = Array.from({ length: grid.cols * grid.rows }, (_, i) => i);
  const isEdge = (i: number) => {
    const r = Math.floor(i / grid.cols);
    const c = i % grid.cols;
    return r === 0 || c === 0 || r === grid.rows - 1 || c === grid.cols - 1;
  };
  return [...shuffle(all.filter(isEdge), rng), ...shuffle(all.filter((i) => !isEdge(i)), rng)];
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

// ---------- tray ----------

/** Fisher-Yates with the given random source. */
export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
