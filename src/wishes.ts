/**
 * F28 (#109): a card that only brings christmas wishes ("No present, only christmas wishes" in the admin). The game is
 * the same and the big box stays the last thing to open, but nothing a player sees or hears says "cadeau".
 *
 * Every text that differs is here: the ones for the wishes, and for src/game.ts and src/reveal.ts (which node cannot
 * import) also the normal ones. GUIDE_TEXT and JIGSAW_TEXT keep their own normal texts.
 * Pure, without runtime imports: the server image copies this file for the admin's hints.
 */

/** What the game says around the big box. */
export interface BoxTexts {
  /** Screen reader name of the locked box. */
  locked: string;
  /** Screen reader: after the counter's "Alles is opgeruimd!". */
  tapToOpen: string;
  /** The toast when the box unlocks; `place` is the scene's presentPlace. */
  mayNow: (place: string) => string;
  /** Screen reader name of the box once it can be opened, and after it was opened (also on the bubble). */
  open: string;
  see: string;
}
export const boxTexts = (noPresent = false): BoxTexts => (noPresent ? WISH_BOX : GIFT_BOX);

const GIFT_BOX: BoxTexts = {
  locked: 'Het grote cadeau, op slot tot de rest is opgeruimd',
  tapToOpen: 'Tik op het cadeau om het te openen.',
  mayNow: (place) => `Het grote cadeau mag nu ${place}`,
  open: 'Open je cadeautje',
  see: 'Bekijk je cadeautje',
};
const WISH_BOX: BoxTexts = {
  locked: 'De grote kerstverrassing, op slot tot de rest is opgeruimd',
  tapToOpen: 'Tik op de grote kerstverrassing om die te openen.',
  mayNow: (place) => `De grote kerstverrassing mag nu ${place}`,
  open: 'Open je kerstverrassing',
  see: 'Bekijk je kerstwens',
};

/** What the reveal says (src/reveal.ts). */
export interface RevealTexts {
  title: string;
  dialog: (from: string) => string;
  loading: string;
  photoAlt: string;
  errNetBody: string;
}
export const revealTexts = (noPresent = false): RevealTexts => (noPresent ? WISH_REVEAL : GIFT_REVEAL);

const GIFT_REVEAL: RevealTexts = {
  title: 'Je cadeautje',
  dialog: (from) => `Je cadeautje van ${from}`,
  loading: 'Je cadeautje wordt uitgepakt…',
  photoAlt: 'Foto van je cadeautje',
  errNetBody: 'Je cadeautje wil nog niet open. Kijk je internetverbinding na en probeer het opnieuw.',
};
const WISH_REVEAL: RevealTexts = {
  title: 'Een kerstwens voor jou',
  dialog: (from) => `Een kerstwens van ${from}`,
  loading: 'Je kerstverrassing wordt uitgepakt…',
  photoAlt: 'Foto bij je kerstwens',
  errNetBody: 'Je kerstverrassing wil nog niet open. Kijk je internetverbinding na en probeer het opnieuw.',
};

/** On the opened card of somebody without a wish of their own. */
export const WISH_MESSAGE = 'Fijne kerst en een prachtig nieuwjaar, vol geluk en met elkaar!';

/** Over GUIDE_TEXT (src/guide/config.ts guideText). */
export const WISH_GUIDE = {
  /** On one line of the help bubble, also on a phone of 320 wide: no longer than "Nog 23 dingen, en dan het grote cadeau". */
  thingsLeftLocked: (n: number) => `Nog ${n} ${n === 1 ? 'ding' : 'dingen'}, dan de kerstverrassing`,
  lock: 'Eerst de rest opruimen, dan pas de grote kerstverrassing.',
};

/** Over JIGSAW_TEXT (src/jigsaw/config.ts jigsawText). */
export const WISH_JIGSAW = {
  cardBody: 'Je kerstverrassing zit nog op slot. Leg de foto weer in elkaar, dan gaat het slot open.',
  solvedLive: 'Puzzel opgelost! Je kerstverrassing gaat open.',
};

/** The names of things in the rooms (scene.json "labels") that have another one. All other things keep theirs. */
const WISH_LABELS: Readonly<Record<string, string>> = {
  'het grote cadeau': 'de grote kerstverrassing',
  'het kleine cadeau': 'het kleine pakje',
  'het cadeaupapier': 'het inpakpapier',
  'de rol cadeaupapier met hulst': 'de rol inpakpapier met hulst',
  'de rol cadeaupapier met schuine strepen': 'de rol inpakpapier met schuine strepen',
  'de rol cadeaupapier met dennenbomen': 'de rol inpakpapier met dennenbomen',
};

/** A room's standard start text: "Dan staat er een kerstverrassing voor je klaar onder de boom." */
export const wishGreeting = (text: string): string =>
  text.replace(/Dan staat (?:je cadeautje|er een cadeautje voor je) klaar/, 'Dan staat er een kerstverrassing voor je klaar');

/** The texts of a room (scene.json, or its rendered version). Everything else of it stays as it is. */
export function wishConfig<C extends { defaultGreeting?: string; labels: Record<string, string> }>(config: C): C {
  return {
    ...config,
    ...(config.defaultGreeting === undefined ? {} : { defaultGreeting: wishGreeting(config.defaultGreeting) }),
    labels: Object.fromEntries(Object.entries(config.labels).map(([id, name]) => [id, WISH_LABELS[name] ?? name])),
  };
}

/** A room for this card: as it is, or with its texts for the wishes. */
export const sceneTextsFor = <S extends { config: { defaultGreeting?: string; labels: Record<string, string> } }>(scene: S, noPresent = false): S =>
  noPresent ? { ...scene, config: wishConfig(scene.config) } : scene;
