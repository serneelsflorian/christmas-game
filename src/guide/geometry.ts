// F18: the guide's geometry and the placement rule as pure functions (docs/design/guide.md 2.2 to 2.8),
// the same maths as design/guide/preview-page.js, so the node tests can check them.
import { GUIDE } from './config.ts';

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Circle {
  cx: number;
  cy: number;
  r: number;
}

export interface BoxLike {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Item ring radius (2.2): clamp(0.41 x hypot(w, h) + 6, 20, 44) room units. */
export function ringRadius(w: number, h: number): number {
  const g = GUIDE.ring;
  return Math.min(g.max, Math.max(g.min, g.k * Math.hypot(w, h) + g.add));
}

/** h = h x 31 + charCode, unsigned 32-bit (2.4.1). */
export function hashId(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export const halfDiagonal = (b: BoxLike) => Math.hypot(b.width, b.height) / 2;
export const boxCentre = (b: BoxLike) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/**
 * Tip 1's area (2.4.1): a circle of radius R >= 84 whose clear part (0.7 R) holds the whole spot with a
 * 4 unit margin, its centre moved off the spot in a direction from the thing's id, clamped to the room.
 */
export function tipArea(id: string, spot: BoxLike): Circle {
  const G = GUIDE;
  const { x: sx, y: sy } = boxCentre(spot);
  const half = halfDiagonal(spot);
  const R = Math.max(G.areaRadius, Math.ceil((half + G.areaMargin) / G.areaClear));
  const ang = ((hashId(id) % 360) * Math.PI) / 180;
  const dMax = Math.max(0, G.areaClear * R - half - G.areaMargin);
  const d = Math.min(G.areaOffset * R, dMax);
  let cx = sx + Math.cos(ang) * d;
  let cy = sy + Math.sin(ang) * d;
  const c = G.areaClamp;
  cx = Math.min(c.x1, Math.max(c.x0, cx));
  cy = Math.min(c.y1, Math.max(c.y0, cy));
  const dd = Math.hypot(cx - sx, cy - sy);
  if (dd > dMax && dd > 0) {
    const k = dMax / dd;
    cx = sx + (cx - sx) * k;
    cy = sy + (cy - sy) * k;
  }
  return { cx, cy, r: R };
}

/** The spot's hole (2.3): half-diagonal of the target box + 24. */
export function spotHole(spot: BoxLike): Circle {
  const c = boxCentre(spot);
  return { cx: c.x, cy: c.y, r: halfDiagonal(spot) + GUIDE.spotHolePad };
}

/**
 * Jigsaw tip 1 (3.2): a circle of radius 1.7 x the shorter cell side, centred 0.55 cells off the slot
 * centre in a direction from the piece index hash. Board units.
 */
export function jigArea(index: number, cx: number, cy: number, cell: number): Circle {
  const ang = (((hashId(String(index)) * 137) % 360) * Math.PI) / 180;
  const off = GUIDE.jigAreaOffset * cell;
  return { cx: cx + Math.cos(ang) * off, cy: cy + Math.sin(ang) * off, r: GUIDE.jigAreaCells * cell };
}

/** Axis-aligned box of a rotated w x h box centred at (cx, cy). */
export function rotatedBox(cx: number, cy: number, w: number, h: number, deg: number): BoxLike {
  const r = (deg * Math.PI) / 180;
  const W = Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r));
  const H = Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r));
  return { x: cx - W / 2, y: cy - H / 2, width: W, height: H };
}

export const circleRect = (c: Circle): Rect => ({ left: c.cx - c.r, top: c.cy - c.r, right: c.cx + c.r, bottom: c.cy + c.r });
export const boxRect = (b: BoxLike): Rect => ({ left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height });

export function intersection(a: Rect, b: Rect): number {
  return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
}

/** The largest share of any box's area that `r` covers (0 to 1). */
export function worstCover(r: Rect, boxes: readonly Rect[]): number {
  let m = 0;
  for (const b of boxes) {
    const area = Math.max(1, (b.right - b.left) * (b.bottom - b.top));
    m = Math.max(m, intersection(r, b) / area);
  }
  return m;
}

export interface SlotInput {
  /** The top slot's y (header zone + gap), the lowest bottom edge allowed (height - safe-bottom - 12). */
  top0: number;
  maxBottom: number;
  /** The panel's or toast's size, centred horizontally at centreX. */
  width: number;
  height: number;
  centreX: number;
  boxes: readonly Rect[];
  coverMax?: number;
  step?: number;
}

export interface SlotResult {
  y: number;
  cover: number;
  /** Placed below the top slot (a panel then has no tail). */
  free: boolean;
  /** Some candidate passed the rule (else: the least bad one, and a dev warning). */
  ok: boolean;
}

/**
 * The placement rule (2.8): candidates from the top slot downwards in 4 px steps, centred; the first
 * whose worst cover is <= 20 % wins; if none passes, the one with the smallest worst cover.
 */
export function placeInSlot(i: SlotInput): SlotResult {
  const max = i.coverMax ?? GUIDE.coverMax;
  const step = i.step ?? GUIDE.placeStep;
  const left = i.centreX - i.width / 2;
  const right = left + i.width;
  let best: { y: number; s: number } | null = null;
  for (let y = i.top0; y + i.height <= i.maxBottom; y += step) {
    const s = worstCover({ left, right, top: y, bottom: y + i.height }, i.boxes);
    if (s <= max) return { y, cover: s, free: y !== i.top0, ok: true };
    if (!best || s < best.s) best = { y, s };
  }
  if (!best) {
    const s = worstCover({ left, right, top: i.top0, bottom: i.top0 + i.height }, i.boxes);
    return { y: i.top0, cover: s, free: false, ok: s <= max };
  }
  return { y: best.y, cover: best.s, free: best.y !== i.top0, ok: false };
}

/**
 * The placement rule over size candidates (2.8, the help bubble's compact form): each size in order is placed
 * by placeInSlot (top slot first, then lower); the first size with a passing candidate wins, so a smaller form
 * is used only when the full one fits nowhere. If none passes, the least bad over all sizes (ties: the earlier
 * size). `size` is the index of the chosen size.
 */
export function placeInSlots(i: Omit<SlotInput, 'width' | 'height'>, sizes: readonly { width: number; height: number }[]): SlotResult & { size: number } {
  let best: (SlotResult & { size: number }) | null = null;
  for (let k = 0; k < sizes.length; k++) {
    const r = placeInSlot({ ...i, ...sizes[k] });
    if (r.ok) return { ...r, size: k };
    if (!best || r.cover < best.cover) best = { ...r, size: k };
  }
  return best ?? { y: i.top0, cover: 0, free: false, ok: true, size: 0 };
}

/**
 * Jigsaw tip 1 (3.2): the tray's scrollLeft that brings a cell fully into view, at least `padLeft` px from
 * the left fade and `padRight` px from the right one. Unchanged when it is already in view.
 */
export function trayScrollFor(
  cell: { left: number; right: number },
  view: { left: number; right: number },
  scrollLeft: number,
  padLeft = 28,
  padRight = 36,
): number {
  if (cell.left < view.left + padLeft) return Math.max(0, scrollLeft - (view.left + padLeft - cell.left));
  if (cell.right > view.right - padRight) return scrollLeft + (cell.right - (view.right - padRight));
  return scrollLeft;
}
