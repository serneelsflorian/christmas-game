// F18: every tunable and every text of the how-to-play guide in one place (docs/design/guide.md
// sections 5 and 8). Plain data, no runtime imports, so the node tests read it as is. Colours, strokes
// and motion are in src/style.css (the F18 block, copied from design/guide/guide.css) and design/tokens.css.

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
  /** First play: the rings pop this long after "Start tidying", the coach panel after coachInMs (guide.md 3.1). */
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
  /** The container decoys go in, per scene (default "basket"). */
  basketWord: { kitchen: 'crate' } as Record<string, string>,
  /** V8: the coach's example, the first of these that is still loose (else the thing with the shortest way). */
  coachThing: { 'living-room': ['bauble-frost', 'bauble-red'] } as Record<string, readonly string[]>,
  /** Item ring radius: clamp(k x hypot(w, h) + add, min, max) room units (2.2). */
  ring: { k: 0.41, add: 6, min: 20, max: 44 },
} as const;

/** Storage key of "the coach has been seen" (guide.md section 5). */
export type CoachStep = 'tidy' | 'jigsaw';
export const coachKey = (step: CoachStep, mode: 'normal' | 'easy') => `cg-guide:${step}-${mode}`;

/** English copy (guide.md section 8). Labels are lower-cased on their first letter by the caller. */
export const GUIDE_TEXT = {
  coachGlow: 'Put each glowing thing in its spot.',
  coachGlowEasy: 'Put each glowing thing on its outline.',
  /** V8 (#74), the new UI: the coach shows one thing being dragged, not a glow on each. */
  coachDrag: 'Drag each thing to its spot. Small clues show where.',
  coachDragEasy: 'Drag each thing onto its outline.',
  coachStuck: 'Stuck? Tap the bulb.',
  /** V8: after a wrong drop (first time): somewhere in the room, in the basket, and the tip's thing during tip 1. */
  notItsSpot: (word: string) => `Not its spot. Things without one go in the ${word}.`,
  notItsOutline: 'Not its spot. Look for its outline.',
  hasOwnSpot: 'This one has its own spot. Look for a clue.',
  almost: 'Almost. Tap the bulb for the exact spot.',
  coachHelp: 'Tap the bulb for what\u2019s left, or a tip.',
  jigCoachDrag: 'Drag each piece up into the frame.',
  jigCoachEdge: 'Start with the flat-edged pieces.',
  /** V8: the bigger puzzles, where no faint photo lies in the frame. */
  jigCoachPeek: 'Tap the picture to see the photo.',
  jigCoachEdgeEasy: 'Match each piece to the faint photo.',
  thingsLeft: (n: number, locked: boolean) =>
    locked ? `${n} ${n === 1 ? 'thing' : 'things'} left, then the big present` : n === 1 ? '1 thing left to tidy' : `${n} things left to tidy`,
  piecesLeft: (n: number) => (n === 1 ? '1 piece left' : `${n} pieces left`),
  btnTip: 'Give me a tip',
  btnHow: 'How to play',
  helpAria: 'Help: show what\u2019s left and tips',
  helpDialog: 'Help',
  /** tip.one: "Take the " + label (set in 600) + " into the light." */
  tipOne: ['Take the ', ' into the light.'] as const,
  tipTwo: 'Here is the spot.',
  tipTwoDecoy: 'This one has no spot. It goes here.',
  lock: 'The big present unlocks when the rest is tidy.',
  basket: (word: string) => `Things with no spot go in the ${word}.`,
  stuck: 'Stuck? Tap the bulb for a tip.',
  jigTipOne: 'This piece goes in the light.',
  jigTipTwo: 'Here is its spot.',
} as const;
