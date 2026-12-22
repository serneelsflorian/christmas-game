/**
 * F14: every tunable of the photo jigsaw in one place (plain data, no imports at runtime, so the
 * node tests read it as is). Sizes are in the game's design space: 390 x 844 units, the same space
 * as the living room (src/game.ts), contain-fit to the phone.
 *
 * Colours, strokes, shadows and motion are in src/style.css (".jigsaw..." rules), not here.
 */
import type { Difficulty } from '../levelConfig.ts';

/** About how many pieces per difficulty; the real count is cols x rows of the grid closest to it for the photo's shape. */
export const JIGSAW_PIECES: Record<Difficulty, number> = {
  normal: 35,
  easy: 12,
};

export const JIGSAW_LAYOUT = {
  /** The design space (same as the room). */
  width: 390,
  height: 844,
  /** Space kept free at the top for the title, and at the bottom for the skip button. */
  top: 92,
  bottom: 72,
  /** Side margin of the board and the tray. */
  side: 20,
  /** The board's largest height; the rest below it is the tray the pieces start in. */
  boardMaxHeight: 380,
  /** Gap between the board and the tray. */
  gap: 20,
  /**
   * Photo shapes outside this range are cropped (centred) to it, so a panorama or a very tall
   * photo still gives usable pieces. Width / height.
   */
  minAspect: 0.6,
  maxAspect: 1.6,
} as const;

export const JIGSAW_SHAPE = {
  /** Tab size as a fraction of the edge length (the classic look is 0.08 to 0.12). */
  tab: 0.1,
  /** Random wobble of each edge, as a fraction of the edge length; 0 gives identical tabs. */
  jitter: 0.04,
  /** Grid choice: pieces as close to square as this allows (max width / height ratio, either way). */
  maxPieceAspect: 1.4,
} as const;

export const JIGSAW_PLAY = {
  /** A dropped piece snaps to a fitting neighbour, or to its place on the board, within this fraction of a piece's size. */
  snap: 0.3,
  /** How long the finished photo shows before the present opens (ms; reduced motion: the same, nothing moves). */
  solvedHoldMs: 1100,
  /** Longest wait for the photo when the present is tapped before it has arrived (ms); then the jigsaw is skipped. */
  loadWaitMs: 6000,
  /** Long side of the image the pieces are cut from (px): big photos are scaled down once, for smooth dragging. */
  imageMaxPx: 1400,
} as const;

/** Visible text (plain, set through textContent). */
export const JIGSAW_TEXT = {
  title: 'Put the photo together to open your present',
  dialog: 'Photo jigsaw',
  skip: 'Skip the puzzle',
  /** Shown when the present is tapped while the photo is still loading (after 300 ms, like the level's loading note). */
  loading: 'Getting your puzzle ready…',
  solved: 'Well done!',
  progress: (placed: number, total: number) => `${placed} of ${total} pieces in place`,
} as const;
