/**
 * Per-recipient level settings (F6), shared by the game and the server/admin.
 * Plain data, no runtime imports (one type-only import, erased): the server image copies this file
 * next to tokenFormat.ts and sceneList.ts.
 *
 * Difficulty picks the level's items and rules (F12, docs/design/difficulty.md): per scene, the layout's
 * per-item "modes" (design/targets.json version 2; src/rules.ts levelPlan). Normal: every item, one spot
 * each, no ghosts (help: the F18 guide, src/guide/); easy: a few items with ghosts. The big present is always in.
 */
import type { SceneId } from './sceneList.ts';

export const DIFFICULTIES = ['normal', 'easy'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const DEFAULT_DIFFICULTY: Difficulty = 'normal';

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
  /** F11: the room the level is played in (always sent by the server; the game maps an unknown or missing id to DEFAULT_SCENE). */
  scene: SceneId;
  /** Absent when the recipient has neither a message nor a photo yet. */
  present?: { message?: string; hasPhoto: boolean };
  /** Signature name, only when the admin set one for this recipient (the game then uses DEFAULT_FROM). */
  from?: string;
  /**
   * F14: only when the admin uploaded a jigsaw photo for this recipient; the game then fetches it
   * (POST <game>/api/jigsaw) and has the recipient solve it before the present opens. Absent means
   * no jigsaw step. An older game build ignores the key.
   */
  jigsaw?: { hasPhoto: true };
}
