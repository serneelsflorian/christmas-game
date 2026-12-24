// F18: every tunable and every text of the how-to-play guide in one place (docs/design/guide.md
// sections 5 and 8). Plain data, so the node tests read it as is. Colours, strokes
// and motion are in src/style.css (the F18 block, copied from design/guide/guide.css) and design/tokens.css.
import { WISH_GUIDE } from '../wishes.ts';

export const GUIDE = {
  /** N1: the bulb nudges after this long on the idle clock (guide.md section 4; decided: 30 s normal, 20 s easy). */
  nudgeMs: { normal: 30_000, easy: 20_000, jigsaw: 30_000 },
  /** N3: the stuck toast, this long after the nudge started without a bulb tap (tidy-up only, once per play). */
  stuckToastMs: 30_000,
  /** N3: a stuck toast that comes due while the slot is taken waits; it is checked again this often. */
  stuckRetryMs: 1000,
  /** N2: the same thing dropped wrongly this many times since the last correct drop nudges at once. */
  wrongDropsForNudge: 2,
  /** R1: rings at the start of a later play (no coach). */
  startRingsMs: 4000,
  /** R2: rings after the help bubble closes. */
  bubbleRingsAfterMs: 4000,
  /** C1: "seen" is written once the coach has been visible this long (or at the first correct drop). */
  coachSeenMs: 4000,
  /** First play: the rings pop this long after "Begin met opruimen", the coach panel after coachInMs (guide.md 3.1). */
  ringsInMs: 200,
  coachInMs: 300,
  /** B1, L1: how long the basket and lock texts (and the basket ring) show. */
  basketTextMs: 3000,
  lockTextMs: 2500,
  /** The jigsaw's tip texts (the light and the gold cell carry the tip after them). */
  jigTipTextMs: 3000,
  /** Tip 1's area (room units, guide.md 2.4.1). */
  areaRadius: 84,
  areaClear: 0.7,
  areaOffset: 0.4,
  areaMargin: 4,
  /** The area's centre stays inside this box (room units). */
  areaClamp: { x0: 40, x1: 350, y0: 150, y1: 790 },
  /** Spotlight holes (room units, 2.3): the tip's thing (ring radius + this) and the spot (half-diagonal + this). */
  thingHolePad: 22,
  spotHolePad: 24,
  /** Placement rule (2.8): no panel or top toast covers more than this share of what it must leave visible. */
  coverMax: 0.2,
  /** Candidate step (CSS px) of the placement rule, and the gap kept above the bottom safe area. */
  placeStep: 4,
  placeBottomGap: 12,
  /** Gaps under the header zone: a panel's top slot and a toast's top slot (CSS px). */
  panelGap: 10,
  toastGap: 8,
  /** Jigsaw tips (in cells, 3.2). */
  jigAreaCells: 1.7,
  jigAreaOffset: 0.55,
  jigSpotCells: 0.95,
  /** V8: the coach's example, the first of these that is still loose (else the thing with the shortest way). */
  coachThing: { 'living-room': ['bauble-frost', 'bauble-red'] } as Record<string, readonly string[]>,
  /** Item ring radius: clamp(k x hypot(w, h) + add, min, max) room units (2.2). */
  ring: { k: 0.41, add: 6, min: 20, max: 44 },
} as const;

/** Storage key of "the coach has been seen" (guide.md section 5). */
export type CoachStep = 'tidy' | 'jigsaw';
export const coachKey = (step: CoachStep, mode: 'normal' | 'easy') => `cg-guide:${step}-${mode}`;

/** Dutch copy (F27; guide.md section 8 holds the design). `word` and the labels come with their article ("de krat", "het rode boek"). */
export const GUIDE_TEXT = {
  coachGlow: 'Leg alles wat oplicht op zijn plek.',
  coachGlowEasy: 'Leg alles wat oplicht op de vorm die past.',
  /** V8 (#74), the new UI: the coach shows one thing being dragged, not a glow on each. */
  coachDrag: 'Sleep alles naar zijn plek. Kleine aanwijzingen tonen waar.',
  coachDragEasy: 'Sleep alles naar de vorm die past.',
  coachStuck: 'Zit je vast? Tik op het lampje.',
  /** V8: after a wrong drop (first time): somewhere in the room, in the basket, and the tip's thing during tip 1. */
  notItsSpot: (word: string) => `Dit hoort hier niet. Wat nergens hoort, mag in ${word}.`,
  notItsOutline: 'Dit hoort hier niet. Zoek de vorm die past.',
  hasOwnSpot: 'Dit heeft wel een eigen plek. Zoek een aanwijzing.',
  almost: 'Bijna. Tik op het lampje voor de juiste plek.',
  coachHelp: 'Tik op het lampje voor hulp of een tip.',
  jigCoachDrag: 'Sleep elk stukje in de lijst.',
  jigCoachEdge: 'Begin met de randstukjes.',
  /** V8: the bigger puzzles, where no faint photo lies in the frame. */
  jigCoachPeek: 'Tik op het plaatje om de foto te zien.',
  jigCoachEdgeEasy: 'Leg elk stukje op de vage foto.',
  thingsLeft: (n: number, locked: boolean) =>
    locked ? `Nog ${n} ${n === 1 ? 'ding' : 'dingen'}, en dan het grote cadeau` : `Nog ${n} ${n === 1 ? 'ding' : 'dingen'} op te ruimen`,
  piecesLeft: (n: number) => `Nog ${n} ${n === 1 ? 'stukje' : 'stukjes'}`,
  btnTip: 'Geef een tip',
  btnHow: 'Uitleg',
  helpAria: 'Hulp: tips en wat er nog ligt',
  helpDialog: 'Hulp',
  /** tip.one: "Sleep " + label with its article (set in 600) + " naar het licht." */
  tipOne: ['Sleep ', ' naar het licht.'] as const,
  tipTwo: 'Dit is de juiste plek.',
  tipTwoDecoy: 'Dit heeft geen vaste plek. Het mag hierin.',
  lock: 'Eerst de rest opruimen, dan pas het grote cadeau.',
  basket: (word: string) => `Wat nergens hoort, mag in ${word}.`,
  stuck: 'Zit je vast? Tik op het lampje voor een tip.',
  jigTipOne: 'Sleep dit stukje naar het licht.',
  jigTipTwo: 'Hier hoort het.',
} as const;

/** F28: the texts that name the big box, for this card. */
export const guideText = (noPresent = false): { thingsLeft: (n: number, locked: boolean) => string; lock: string } =>
  noPresent
    ? { thingsLeft: (n, locked) => (locked ? WISH_GUIDE.thingsLeftLocked(n) : GUIDE_TEXT.thingsLeft(n, false)), lock: WISH_GUIDE.lock }
    : GUIDE_TEXT;
