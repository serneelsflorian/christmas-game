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
  /** V8: what must stay wholly in view (the coach's example); any cover of these fails the candidate. */
  clear?: readonly Rect[];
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
  // a touched `clear` box counts as more than the most that may be covered, so it never passes and is given up last
  const score = (r: Rect) => {
    const c = i.clear?.length ? worstCover(r, i.clear) : 0;
    return Math.max(worstCover(r, i.boxes), c > 0 ? max + c : 0);
  };
  let best: { y: number; s: number } | null = null;
  for (let y = i.top0; y + i.height <= i.maxBottom; y += step) {
    const s = score({ left, right, top: y, bottom: y + i.height });
    if (s <= max) return { y, cover: s, free: y !== i.top0, ok: true };
    if (!best || s < best.s) best = { y, s };
  }
  if (!best) {
    const s = score({ left, right, top: i.top0, bottom: i.top0 + i.height });
    return { y: i.top0, cover: s, free: false, ok: s <= max };
  }
  return { y: best.y, cover: best.s, free: best.y !== i.top0, ok: false };
}

/**
 * V8, the coach's example: what the slip must leave in view of one trip. `ends`: the thing's ring and its place;
 * `trip`: those, the way between them and the hand that hangs `hand` below and right of the thing. Room units.
 */
export function exampleBoxes(from: Circle, to: Circle, hand: { width: number; height: number }): { ends: Rect[]; trip: Rect[] } {
  const ends = [circleRect(from), circleRect(to)];
  const n = Math.max(1, Math.ceil(Math.hypot(to.cx - from.cx, to.cy - from.cy) / 24));
  const trip = [...ends];
  for (let k = 0; k <= n; k++) {
    const x = from.cx + ((to.cx - from.cx) * k) / n;
    const y = from.cy + ((to.cy - from.cy) * k) / n;
    trip.push({ left: x - 12, top: y - 12, right: x + hand.width, bottom: y + hand.height });
  }
  return { ends, trip };
}

/** The mean share of the boxes' area that `r` covers (0 to 1). */
const meanCover = (r: Rect, boxes: readonly Rect[]) => boxes.reduce((sum, b) => sum + worstCover(r, [b]), 0) / Math.max(1, boxes.length);

/**
 * V8: the first example (they come in order of preference) for which the slip has a place that hides nothing of
 * its trip. If there is none: both ends in view, and of those the one with the least of its way behind the slip.
 * `place` tries the slip and says where it would lie, in the boxes' units.
 */
export function pickExample(
  list: readonly { ends: readonly Rect[]; trip: readonly Rect[] }[],
  place: (clear: readonly Rect[]) => SlotResult & { rect: Rect },
): { index: number; clear: readonly Rect[] } {
  const whole = list.findIndex((e) => place(e.trip).ok);
  if (whole >= 0) return { index: whole, clear: list[whole].trip };
  let best = { index: 0, cover: Infinity, hidden: Infinity };
  for (const [index, e] of list.entries()) {
    const r = place(e.ends);
    const cover = r.ok ? 0 : r.cover;
    const hidden = meanCover(r.rect, e.trip);
    if (cover < best.cover || (cover === best.cover && hidden < best.hidden)) best = { index, cover, hidden };
  }
  return { index: best.index, clear: list[best.index]?.ends ?? [] };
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
