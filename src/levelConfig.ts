/**
 * Per-recipient level settings (F6), shared by the game and the server/admin.
 * Plain data, no imports: the server image copies this file next to tokenFormat.ts.
 *
 * Difficulty picks which items of design/targets.json are in the level. "normal" is all 12.
 * "easy" drops one item of each group that has spares (a bauble, a book, a mug, a stocking):
 * the room art still shows those spots, but every one of them reads fine empty (a tree with two
 * baubles, a shelf with a gap, a bare coaster, a bare hook). The big present is always in.
 */
export const DIFFICULTIES = ['normal', 'easy'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const DEFAULT_DIFFICULTY: Difficulty = 'normal';

/** Items left out per difficulty (targets.json ids). Their spots are left out too. */
export const DROPPED_ITEMS: Record<Difficulty, readonly string[]> = {
  normal: [],
  easy: ['bauble-frost', 'book-blue', 'mug-candy', 'stocking-green'],
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  normal: 'Normal (all 12 things)',
  easy: 'Easy (8 things)',
};

export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && (DIFFICULTIES as readonly string[]).includes(value);
}

/** Text limits, in characters (code points). */
export const GREETING_MAX_LENGTH = 200;
export const MESSAGE_MAX_LENGTH = 280;
/** The reveal card is designed for messages up to this length (design review: the same as the limit). */
export const MESSAGE_DESIGN_LENGTH = 280;
/** Line breaks allowed in the present message (so at most 5 lines). */
export const MESSAGE_MAX_LINE_BREAKS = 4;
/** Signature name on the reveal card ("With love, {from}"); empty means DEFAULT_FROM. */
export const FROM_MAX_LENGTH = 40;
export const DEFAULT_FROM = 'Florian';

/** What POST <game>/api/level answers for a known token (plus "found": true; an unknown token gets {"found": false}). */
export interface LevelData {
  name: string;
  /** Start card body text; empty means the default copy. */
  greeting: string;
  difficulty: Difficulty;
  /** Absent when the recipient has neither a message nor a photo yet. */
  present?: { message?: string; hasPhoto: boolean };
  /** Signature name, only when the admin set one for this recipient (the game then uses DEFAULT_FROM). */
  from?: string;
}
