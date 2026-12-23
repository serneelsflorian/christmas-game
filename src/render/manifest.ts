// V1 (#72): the manifest of a rendered scene (design/scenes/<id>/render/render.json) and which of its images a level
// needs. Pure, no Vite or DOM, so node tests can run it. The format is described in design/scenes/README.md;
// design/tools/rendered.mjs checks the files (npm test, check-layout and every build).
import type { ItemDef, LevelPlan, PlayDef } from '../rules.ts';

/** [x, y, width, height] in room units. */
export type Rect = [number, number, number, number];

export interface Img {
  /** Path inside render/. */
  src: string;
  rect: Rect;
}

export interface Pair {
  off: string;
  on: string;
  rect: Rect;
}

/** Rects are relative to the top-left of the item's box. */
export interface ItemArt {
  upright: Img;
  shadow?: Img;
  loose?: Img;
  looseEasy?: Img;
  ghost?: Img;
  open?: Img;
}

/** A fire or candle flame, absolute room units like the room. Always at full strength, so it never looks half there. */
export interface Flame extends Img {
  /** The foot of the flame, the point it grows from. Default: the middle of the rect's bottom edge. */
  origin?: [number, number];
  /** Progress (placed / total) from which it burns. */
  from: number;
  /** Grows with the progress, from FLAME_START at `from` to its full size when the room is tidy. */
  grow?: boolean;
}

/** Texts and the glow of scene.json that a rendered version may replace; in the rendered version only. */
export interface SceneTexts {
  /** What the room looks like, for a screen reader. */
  roomLabel: string;
  /** On the start card of a recipient without a greeting of their own. */
  defaultGreeting: string;
  /** The start card's title and the small line above it, for a recipient without their own. {name} is the name. */
  cardTitle?: string;
  cardEyebrow?: string;
  /** Goes on after "Het grote cadeau mag nu ". */
  presentPlace: string;
  /** What the decoys go in, with its article, after "in ". Default: "de mand". */
  basketWord?: string;
  /** Centre of the finale glow, room units. */
  glow: { x: number; y: number };
  startThumbs: string[];
  /** By item id, with the article and no capital: "het rode boek". Sentences and screen reader names are made from it. */
  labels: Record<string, string>;
}

export interface RenderManifest extends Partial<SceneTexts> {
  /** Test images from design/tools/gen-placeholder-render.mjs: never live. */
  placeholder?: boolean;
  room: Pair;
  edge: string;
  front: Pair;
  flames?: Flame[];
  lit: Record<string, Img>;
  items: Record<string, ItemArt>;
  thumb: string;
  /** Own layout file in render/. It may have other items than the flat scene; `labels` (over the ones of scene.json) names them. */
  layout?: string;
}

const FLAME_START = 0.35;

/** The size of a flame at a progress of 0 to 1; 0 is not burning. */
export function flameScale({ from, grow }: Pick<Flame, 'from' | 'grow'>, progress: number): number {
  if (progress < from) return 0;
  if (!grow || from >= 1) return 1;
  return FLAME_START + (1 - FLAME_START) * ((Math.min(progress, 1) - from) / (1 - from));
}

/** The foot of a flame inside its own rect. */
export const flameOrigin = ({ rect: [x, y, w, h], origin }: Pick<Flame, 'rect' | 'origin'>): [number, number] =>
  origin ? [origin[0] - x, origin[1] - y] : [w / 2, h];

/** scene.json with what render.json replaces. The flat config itself stays as it is: it is the fallback's. */
export function renderedConfig<C extends SceneTexts>(flat: C, m: Partial<SceneTexts>): C {
  return {
    ...flat,
    roomLabel: m.roomLabel ?? flat.roomLabel,
    defaultGreeting: m.defaultGreeting ?? flat.defaultGreeting,
    cardTitle: m.cardTitle ?? flat.cardTitle,
    cardEyebrow: m.cardEyebrow ?? flat.cardEyebrow,
    presentPlace: m.presentPlace ?? flat.presentPlace,
    basketWord: m.basketWord ?? flat.basketWord,
    glow: m.glow ?? flat.glow,
    startThumbs: m.startThumbs ?? flat.startThumbs,
    labels: { ...flat.labels, ...m.labels },
  };
}

/**
 * The image of an item lying at its start, or null: then the upright image is shown at the start's rotation.
 * The start's rotation is baked in, so the normal image only fits an easy start with the same rotation.
 */
export function looseImage(art: ItemArt, play: PlayDef): Img | null {
  const { def, start } = play;
  if (start !== def.start && art.looseEasy) return art.looseEasy;
  return start.rotation === def.start.rotation ? (art.loose ?? null) : null;
}

/** The contact shadow of an item once placed (decoys in the basket have none). */
export const shadowImage = (art: ItemArt, def: ItemDef): Img | null => (def.decoy ? null : (art.shadow ?? null));

/** Every image a level shows, from its start card to the opened present; the room first. No doubles. */
export function imagesFor(m: RenderManifest, plan: LevelPlan): string[] {
  const out = new Set<string>([m.room.off, m.front.off, m.room.on, m.front.on, ...(m.flames ?? []).map((f) => f.src)]);
  const add = (i: Img | null | undefined) => i && out.add(i.src);
  for (const p of plan.items) {
    const a = m.items[p.def.id];
    add(looseImage(a, p));
    add(a.upright);
    add(shadowImage(a, p.def));
    if (plan.ghosts && p.def.ghost) add(a.ghost);
    if (p.def.last) add(a.open);
  }
  for (const d of plan.decor) {
    add(m.items[d.id].upright);
    add(shadowImage(m.items[d.id], d));
  }
  for (const d of [...plan.items.map((p) => p.def), ...plan.decor]) if (d.target.lit) add(m.lit[d.target.lit]);
  return [...out];
}
