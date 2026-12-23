// F24 (#99): how a thing follows a finger, and the tunables of dragging and dropping. Pure, no imports: the node
// tests read it as is. Where a thing lands is landing() in src/rules.ts; a mouse uses none of this but the marker.

/** To tune after trying it on a phone. All of it in one place. */
export const DRAG = {
  /** Touch: the held thing's bottom edge stays this far above the touch point (CSS px). */
  gap: 16,
  /** Touch: every spot (and every jigsaw slot) takes a drop at least this close to its centre (CSS px). */
  dropMin: 44,
  /** The landing marker's strength while dragging: 0 (off) to 1. Its colours are .drop-mark in src/style.css. */
  markStrength: 0.9,
} as const;

/** A finger this far above the bottom of the screen (CSS px, plus the safe area) can still reach the lowest spot. */
export const LIFT_EDGE = 16;
/** The header's lower edge plus a small gap (CSS px, plus the safe area): a held thing stays under it. */
export const HEADER = 64;
/** The lift shrinks over this many times the distance it loses: the thing then moves at most 1.6 x as fast as the finger. */
const SHRINK_OVER = 2.5;

/**
 * Touch: the held thing's centre for a finger at `finger` (y, CSS px, down). It floats `half` (its drawn half height)
 * + DRAG.gap above the finger. Near the bottom the lift shrinks smoothly, just enough that a finger at `bottom` holds
 * it on the lowest spot (`lowest`); no shrink when that spot is in reach anyway. At the top it stops with its top edge
 * at `top`, under the header, or higher where it must to get to the highest spot (`highest`). Continuous, and never up
 * on a finger that goes down.
 */
export function liftedY(finger: number, half: number, lowest: number, bottom: number, highest: number, top: number): number {
  const y = finger - half - DRAG.gap;
  const short = Math.min(lowest, bottom) - (bottom - half - DRAG.gap);
  const upper = Math.min(top + half, highest);
  if (short <= 0) return Math.max(upper, y);
  const t = Math.min(1, Math.max(0, 1 - (bottom - finger) / (SHRINK_OVER * short)));
  return Math.max(upper, y + short * t * t * (3 - 2 * t));
}
