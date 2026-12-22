// F18 lag fix 2: the tip spotlight's maths as pure functions (docs/design/guide.md 2.3). The dim is painted once
// per tip into a small <canvas> (src/guide/spotlight.ts); every animation after that (dim in, the light narrowing
// from the area onto the spot, the held thing's hole fading, the fade at the tip's end) moves, scales or fades a
// layer whose content is already painted, so the compositor runs it and nothing is drawn again.
import type { Circle, Rect } from './geometry.ts';

/** The dim colour (--c-guide-dim, rgba(43, 28, 36, 0.5)) as RGB and alpha. */
export const DIM_RGB = '43, 28, 36';
export const DIM_ALPHA = 0.5;
/** A hole is clear up to SOFT_FROM x r, then softens to the full dim at r (the old mask's 0.7 to 1 stops). */
export const SOFT_FROM = 0.7;

/** How much of the dim is left at distance d from a hole's centre: 0 in the clear core, 1 from r on, linear between. */
export function holeMask(d: number, r: number): number {
  if (r <= 0) return 1;
  const t = (d / r - SOFT_FROM) / (1 - SOFT_FROM);
  return Math.min(1, Math.max(0, t));
}

/**
 * The patch that fills a hole again: a soft disc in the dim colour whose alpha at mask value m is
 * 1 - (1 - D) / (1 - D m). Drawn over the dim at opacity s it gives D (1 - (1 - m)(1 - s)) everywhere, which is
 * exactly the old mask with the hole's own opacity at 1 - s: so fading the patch in (a composited opacity) is the
 * same picture as fading the hole out.
 */
export function patchAlpha(m: number): number {
  return 1 - (1 - DIM_ALPHA) / (1 - DIM_ALPHA * m);
}

/** Radial gradient stops (offset 0 to 1 of r, alpha) for the patch: flat in the core, sampled across the soft edge. */
export function patchStops(samples = 8): { offset: number; alpha: number }[] {
  const out = [{ offset: 0, alpha: patchAlpha(0) }];
  for (let i = 0; i <= samples; i++) {
    const offset = SOFT_FROM + ((1 - SOFT_FROM) * i) / samples;
    out.push({ offset, alpha: patchAlpha(holeMask(offset, 1)) });
  }
  return out;
}

/** The dim's alpha at a point (the picture the canvas draws): D x the product of every hole's mask. */
export function dimAlphaAt(x: number, y: number, holes: Circle[]): number {
  let m = 1;
  for (const h of holes) m *= holeMask(Math.hypot(x - h.cx, y - h.cy), h.r);
  return DIM_ALPHA * m;
}

export const circleBox = (c: Circle): Rect => ({ left: c.cx - c.r, top: c.cy - c.r, right: c.cx + c.r, bottom: c.cy + c.r });
export const overlaps = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The smallest rect on whole pixels, `pad` px out, around both circles (the narrowing's window). */
export function windowRect(a: Circle, b: Circle, pad = 2): Rect {
  const ra = circleBox(a);
  const rb = circleBox(b);
  return {
    left: Math.floor(Math.min(ra.left, rb.left) - pad),
    top: Math.floor(Math.min(ra.top, rb.top) - pad),
    right: Math.ceil(Math.max(ra.right, rb.right) + pad),
    bottom: Math.ceil(Math.max(ra.bottom, rb.bottom) + pad),
  };
}

/**
 * The narrowing as one transform of a layer painted with the end hole `to`: at the start the layer is scaled by
 * k = from.r / to.r about `to`'s centre and moved onto `from`'s, so its hole sits exactly where `from` is.
 * A point p of the layer is shown at (from.c + k (p - to.c)).
 */
export function narrowStart(from: Circle, to: Circle): { dx: number; dy: number; k: number } {
  return { dx: from.cx - to.cx, dy: from.cy - to.cy, k: to.r > 0 ? from.r / to.r : 1 };
}

/**
 * What that layer must cover so `view` never shows past its edge, from the start transform to the end (identity):
 * `view` itself plus what the start transform maps onto `view` (whole pixels, outward).
 */
export function coverRect(view: Rect, from: Circle, to: Circle): Rect {
  const { k } = narrowStart(from, to);
  const back = (x: number, y: number) => ({ x: to.cx + (x - from.cx) / k, y: to.cy + (y - from.cy) / k });
  const a = back(view.left, view.top);
  const b = back(view.right, view.bottom);
  return {
    left: Math.floor(Math.min(view.left, a.x, b.x)),
    top: Math.floor(Math.min(view.top, a.y, b.y)),
    right: Math.ceil(Math.max(view.right, a.x, b.x)),
    bottom: Math.ceil(Math.max(view.bottom, a.y, b.y)),
  };
}
