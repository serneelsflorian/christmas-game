/**
 * F14: every tunable of the photo jigsaw in one place (plain data, so the
 * node tests read it as is). docs/design/jigsaw.md sections 4 to 6 and 14: the jigsaw is laid out
 * in CSS px per phone (HUD row, board, a bottom tray that scrolls sideways), not in the room's
 * 390 x 844 design space.
 *
 * Colours, strokes, shadows and motion are in src/style.css (".jig..." rules) and design/tokens.css.
 */
import type { Difficulty } from '../levelConfig.ts';
import { WISH_JIGSAW } from '../wishes.ts';

/**
 * Piece count (section 5.1). Easy is always 12. Normal scales with the board on this phone:
 * round(board area / targetBody²), clamped to minNormal .. normal, so a small or landscape board
 * gets fewer, bigger pieces.
 */
export const JIGSAW_PIECES: Record<Difficulty, number> & { minNormal: number; targetBody: number; minBody: number; tinyPhoto: number } = {
  normal: 35,
  easy: 12,
  /** Normal mode never goes below this many pieces. */
  minNormal: 16,
  /** Normal mode aims for piece bodies of about this size (CSS px). */
  targetBody: 58,
  /** No piece body under this on the board (CSS px, the touch minimum). */
  minBody: 44,
  /** A photo whose short side is under this many px always gets the easy count (small photos look soft in small pieces). */
  tinyPhoto: 480,
};

/** Layout in CSS px (section 4). */
export const JIGSAW_LAYOUT = {
  /** Board area top: safe-top + this (12 + the 48 px HUD row + 12). */
  top: 72,
  /** Board area side margin. */
  side: 16,
  /** Board area bottom to tray top: holds the upper half of the tray-edge pill. */
  gap: 24,
  /** Cream mat between the 2 px ink frame and the photo (--jig-mat). */
  mat: 6,
  /** Tray cell: clamp(cellMin, (W - padLeft) / cols - gap, cellMax), so about 3.5 columns show. */
  cellMin: 88,
  cellMax: 104,
  trayCols: 3.55,
  trayGap: 4,
  /** Tray padding: 18 on top (the lower half of the pill), 8 + safe-bottom below, 20 left (iOS back swipe), 12 right. */
  trayPadTop: 18,
  trayPadBottom: 12,
  trayPadLeft: 20,
  trayPadRight: 12,
  /** Tray rows: the most rows (1 to 3) whose board is still within 10 % of the biggest board. */
  rowsKeep: 0.9,
  maxRows: 3,
  /** Photo shapes outside 9:16 .. 3:2 are cropped to it: centred horizontally, 40 % from the top (section 5.2). */
  minAspect: 9 / 16,
  maxAspect: 3 / 2,
  cropFocusY: 0.4,
} as const;

export const JIGSAW_SHAPE = {
  /** Tab size as a fraction of the edge length: reaches (3 x tab + jitter) x edge = 0.28 (section 14.1). */
  tab: 0.08,
  /** Random wobble of each edge, as a fraction of the edge length; 0 gives identical tabs. */
  jitter: 0.04,
  /** Grid choice: cells within 0.75 .. 1.33 (w / h), section 5.1. */
  maxPieceAspect: 1.33,
} as const;

export const JIGSAW_PLAY = {
  /** Snap radius: max(snapMin, snap x the shorter cell side) CSS px, body centre to slot centre (section 6.2). */
  snap: 0.6,
  snapMin: 28,
  /** A lifted piece: scale (reduced motion 1.02), and its body's bottom edge this far above the fingertip. */
  lift: 1.06,
  liftReduced: 1.02,
  fingerGap: 10,
  /** Gesture on a tray piece (section 6.1): after `decide` px, a lift if > 25° from horizontal or `liftUp` px up, else a tray scroll. */
  decide: 8,
  liftRatio: 0.47,
  liftUp: 8,
  /** A hold this long without moving also lifts. */
  holdMs: 350,
  /** Tray fling: velocity x this per 16.7 ms frame. */
  fling: 0.95,
  /** "Solve it for me" shows this long after the jigsaw starts (at once if solved before on this device). */
  helpAfterMs: 60_000,
  /** Its pieces fly in this far apart. */
  helpStaggerMs: 60,
  /** The hint toast at the start. */
  hintMs: 4000,
  /** From the counter's "Solved!" to the hand-over (--jig-hold; reduced motion 1300). */
  solvedHoldMs: 1400,
  solvedHoldReducedMs: 1300,
  /**
   * The jigsaw photo's own fetch timeout (not the present photo's 15 s). It loads in the background
   * while they tidy (minutes), and the gate never waits for it (section 8.1: not ready at the gate is
   * skipped silently), so a slow connection gets longer to deliver it before the present is tapped.
   */
  fetchTimeoutMs: 90_000,
  /** Longest wait for the photo at the gate (section 8.1: never hold the present; a ready photo still wins). */
  loadWaitMs: 0,
  /** Long side of the bitmap the pieces are cut from (px), after the crop. */
  imageMaxPx: 1000,
} as const;

/** Visible text (plain, set through textContent). Dutch (F27). */
export const JIGSAW_TEXT = {
  cardTitle: 'Nog één ding…',
  cardBody: 'Je cadeautje zit nog op slot. Leg de foto weer in elkaar om het te openen.',
  cardButton: 'Los de puzzel op',
  dialog: 'Puzzel',
  help: 'Toon de oplossing',
  /** V8 (#74): asked once more in the new UI. */
  helpArmed: 'Zeker? Tik nog eens',
  hint: 'Sleep de stukjes in de lijst.',
  solved: 'Opgelost!',
  solvedLive: 'Puzzel opgelost! Je cadeautje gaat open.',
  peek: 'Bekijk de foto',
  board: 'Puzzelbord',
  tray: 'Losse stukjes',
  progress: (placed: number, total: number) => `${placed} van ${total} stukjes gelegd`,
  piece: (i: number, total: number, edge: boolean) => `Stukje ${i} van ${total}${edge ? ', rand' : ''}. Druk op Enter om het te leggen.`,
} as const;

/** F28: the texts that name the big box, for this card. */
export const jigsawText = (noPresent = false): { cardBody: string; solvedLive: string } => (noPresent ? WISH_JIGSAW : JIGSAW_TEXT);
