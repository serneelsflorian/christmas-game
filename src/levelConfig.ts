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

/** Text limits, in characters (code points). F22: the title and the small line count as typed, so {name} is 6. */
export const CARD_TITLE_MAX_LENGTH = 60;
export const CARD_EYEBROW_MAX_LENGTH = 40;
export const GREETING_MAX_LENGTH = 200;
export const MESSAGE_MAX_LENGTH = 280;
/** The reveal card is designed for messages up to this length (design review: the same as the limit). */
export const MESSAGE_DESIGN_LENGTH = 280;
/** Line breaks allowed in the present message (so at most 5 lines). */
export const MESSAGE_MAX_LINE_BREAKS = 4;
/** Signature name on the reveal card ("Liefs, {from}", see signOff); empty means DEFAULT_FROM. */
export const FROM_MAX_LENGTH = 40;
export const DEFAULT_FROM = 'Florian';
/** The words before the signature name: an office card can go to a colleague. */
export const signOff = (scene: string): string => (scene === 'office' ? 'Groetjes,' : 'Liefs,');
/** The standard start card title, before the name. */
export const CHRISTMAS_WISH = 'Vrolijk kerstfeest';

/** What POST <game>/api/level answers for a known token (plus "found": true; an unknown token gets {"found": false}). */
export interface LevelData {
  name: string;
  /** Start card body text; empty means the default copy. */
  greeting: string;
  /** F22: the start card's own title and the small line above it, as typed ({name} not filled in); only when set. */
  cardTitle?: string;
  cardEyebrow?: string;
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
  /** F26: whether this card takes part in the christmas race. Absent (an older server) means no. An older game build ignores the key. */
  race?: boolean;
  /** F28: only when on: a card without a present, only with christmas wishes (src/wishes.ts). An older game build ignores the key. */
  noPresent?: true;
}

/** F22: puts the recipient's name where the text says {name}. One pass: a name that holds "{name}" or "$&" stays as it is. */
export function fillName(text: string, name: string): string {
  return text.replace(/\{name\}/gi, () => name);
}

/** F22: the recipient's own start card title with the name filled in, or '' without one. Also the browser tab's title. */
export function customTitle(lv: Pick<LevelData, 'name' | 'cardTitle'>): string {
  return fillName(lv.cardTitle?.trim() ?? '', lv.name);
}

/** The spaces before the emoji that end a text. */
const SPACE_BEFORE_LAST_EMOJI =
  / (?=(?:[\p{Extended_Pictographic}\p{Regional_Indicator}][\uFE0F\u200D\u20E3\p{Emoji_Modifier}\u{E0020}-\u{E007F}]*| )+$)/gu;

/**
 * The three texts of the start card, for the game (every look) and the admin's hints: the recipient's own ones (F22),
 * or the scene's, or the standard ones. The standard small line belongs to the standard title and the scene's to the
 * scene's: above any other title there is none, and `eyebrow` is ''. A scene's line with {name} is skipped without a
 * name (the demo). Plain text: it goes in with textContent, or escaped.
 */
export function startCardTexts(
  lv: Pick<LevelData, 'name' | 'greeting' | 'cardTitle' | 'cardEyebrow'>,
  scene: { defaultGreeting: string; cardTitle?: string; cardEyebrow?: string },
): { eyebrow: string; title: string; body: string; ownTitle: boolean } {
  const { name } = lv;
  const own = (text: string | undefined) => fillName(text?.trim() ?? '', name);
  const ofScene = (text: string | undefined) => (name || !/\{name\}/i.test(text ?? '') ? own(text) : '');
  // an emoji at the end stays with the word before it, never alone on a line
  const title = (customTitle(lv) || ofScene(scene.cardTitle)).replace(SPACE_BEFORE_LAST_EMOJI, '\u00A0');
  const eyebrow = own(lv.cardEyebrow) || (customTitle(lv) ? '' : ofScene(scene.cardEyebrow));
  return {
    eyebrow: eyebrow || title ? eyebrow : name ? 'Een kerstkaartje voor jou' : 'Een kerstkaartje',
    title: title || (name ? `${CHRISTMAS_WISH}, ${name}!` : `${CHRISTMAS_WISH}!`),
    body: own(lv.greeting) || scene.defaultGreeting,
    ownTitle: title !== '',
  };
}
