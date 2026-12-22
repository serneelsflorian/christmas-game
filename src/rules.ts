// F12: the rules of a level, as pure functions (no DOM, no Vite imports), so node tests can run them.
// Layout schema: design/targets.json version 2, docs/design/difficulty.md section 9. Version 1 layouts
// (no "version", no "modes") still work: every item in both modes minus scene.json "dropped", group
// matching, ghosts always, no stuck help.
import type { Difficulty } from './levelConfig.ts';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StartDef {
  x: number;
  y: number;
  rotation: number;
  /** "back": starts behind the front furniture layer (normal only) until first grabbed. */
  layer?: 'back';
  /** This start may overlap that item's start and is drawn below it. */
  under?: string;
  /** The start is at most 80 % visible (the stuck help prefers items without it; order is generated). */
  hidden?: boolean;
}

/** One item of a scene layout (targets.json "items"). */
export interface ItemDef {
  id: string;
  group: string;
  /** v2: matching key (the spot id, or "basket" for decoys). v1 layouts have none: the spot id is used. */
  key?: string;
  art: string;
  /** Ghost art; v2 only on easy items (ghosts are an easy-mode feature). */
  ghost?: string;
  width: number;
  height: number;
  target: Box & { spot: string; layer?: 'back'; lit?: string };
  snapRadius: number;
  start: StartDef;
  /** v2: the difficulties that play this item. */
  modes?: Difficulty[];
  decoy?: boolean;
  /** Easy: its own start, its own (v1) snap radius, or drawn in place as decor. */
  easy?: { start?: StartDef; snapRadius?: number; decor?: boolean };
  locked?: boolean;
  last?: boolean;
  bubble?: { x: number; y: number };
  lockBadge?: { x: number; y: number; size: number };
}

export interface HelpConfig {
  idleMs: number;
  repeatMs: number;
  wrongDropsForRing: number;
  order: string[];
  ring: { shape: 'rounded-rect'; pad: number; rx: number };
}

export interface ModeConfig {
  matching: 'key' | 'group';
  ghosts: 'always' | 'never';
  help: HelpConfig | null;
  otherItems?: 'decor';
  timeTargetSec?: number;
}

export interface Basket extends Box {
  key: string;
  slots: Box[];
  layer?: 'back';
}

export interface Occluder {
  id: string;
  /** [x, y, width, height] in room units. */
  rects: number[][];
  layer?: string;
  itemsMayRest?: boolean;
}

/** A scene's layout file (targets.json); room units, viewBox [0, 0, width, height]. */
export interface SceneLayout {
  version?: number;
  viewBox: number[];
  items: ItemDef[];
  /** v2: room, lit and front layer art (paths relative to the scene's artRoot). */
  layers?: { room: string; lit: string; front: string };
  modes?: Record<Difficulty, ModeConfig>;
  basket?: Basket;
  occluders?: Occluder[];
}

export type Dropped = Partial<Record<Difficulty, string[]>>;

/** One playable item of a level: its definition, matching key and the start of this difficulty. */
export interface PlayDef {
  def: ItemDef;
  key: string;
  start: StartDef;
  /** Snap radius in this difficulty (easy: easy.snapRadius, the v1 radius, when the layout has one). */
  snapRadius: number;
  /** Starts on the back layer (behind the front furniture). */
  back: boolean;
}

export interface LevelPlan {
  difficulty: Difficulty;
  matching: 'key' | 'group';
  ghosts: boolean;
  help: HelpConfig | null;
  /** Playable items in items[] order (= stacking order of loose items); the counter's total is its length. */
  items: PlayDef[];
  /** Items drawn placed at their target as fixed decor (easy): not counted, not draggable, no ghost. */
  decor: ItemDef[];
  /** The basket, when the level has decoys. */
  basket: Basket | null;
  /** Time a first-time adult needs, for the start card caption. */
  timeTargetSec: number;
}

export const isV2 = (layout: SceneLayout): boolean => layout.version === 2 && !!layout.modes;

/** Is this item played in this difficulty? The big present always is. */
export function inMode(layout: SceneLayout, dropped: Dropped | undefined, d: ItemDef, difficulty: Difficulty): boolean {
  if (d.last) return true;
  if (isV2(layout)) return (d.modes ?? []).includes(difficulty);
  return !(dropped?.[difficulty] ?? []).includes(d.id);
}

/** Ids of the items a difficulty plays (layout order). v2: the layout's modes; v1: scene.json dropped. */
export function itemIdsFor(layout: SceneLayout, dropped: Dropped | undefined, difficulty: Difficulty): string[] {
  return layout.items.filter((d) => inMode(layout, dropped, d, difficulty)).map((d) => d.id);
}

/** Everything the game needs to know about a level, from the layout and the difficulty. */
export function levelPlan(layout: SceneLayout, dropped: Dropped | undefined, difficulty: Difficulty): LevelPlan {
  const v2 = isV2(layout);
  const mode: ModeConfig = v2
    ? layout.modes![difficulty]
    : { matching: 'group', ghosts: 'always', help: null, timeTargetSec: difficulty === 'easy' ? 60 : 120 };
  const items: PlayDef[] = [];
  const decor: ItemDef[] = [];
  for (const d of layout.items) {
    if (inMode(layout, dropped, d, difficulty)) {
      const easy = difficulty === 'easy';
      const start = (easy && d.easy?.start) || d.start;
      const snapRadius = (easy && d.easy?.snapRadius) || d.snapRadius;
      items.push({ def: d, key: d.key ?? d.target.spot, start, snapRadius, back: difficulty === 'normal' && start.layer === 'back' });
    } else if (v2 && mode.otherItems === 'decor' && !d.decoy && d.easy?.decor) {
      decor.push(d);
    }
  }
  const hasDecoys = items.some((p) => p.def.decoy);
  return {
    difficulty,
    matching: mode.matching,
    ghosts: mode.ghosts === 'always',
    help: mode.help ?? null,
    items,
    decor,
    basket: hasDecoys && layout.basket ? layout.basket : null,
    timeTargetSec: mode.timeTargetSec ?? (difficulty === 'easy' ? 60 : 180),
  };
}

/** Start card caption: "Takes about a minute." / "Takes about 3 minutes." */
export function timeCaption(sec: number): string {
  const min = Math.max(1, Math.round(sec / 60));
  return min === 1 ? 'Takes about a minute.' : `Takes about ${min} minutes.`;
}

// ---------- spots and matching (difficulty.md sections 4 and 5) ----------

export interface SpotState {
  id: string;
  key: string;
  group: string;
  box: Box;
  /** Basket slots (a decoy is drawn on slots[filled]); a normal spot has none and takes one item. */
  slots: Box[] | null;
  filled: number;
}

export const centre = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const capacity = (s: SpotState) => (s.slots ? s.slots.length : 1);
export const isFree = (s: SpotState) => s.filled < capacity(s);

/** The spots of a level: one per non-decoy item, plus the basket (one spot with slots) when there are decoys. */
export function spotsFor(plan: LevelPlan): SpotState[] {
  const out: SpotState[] = [];
  for (const p of plan.items) {
    if (p.def.decoy) continue;
    out.push({ id: p.def.target.spot, key: p.key, group: p.def.group, box: p.def.target, slots: null, filled: 0 });
  }
  if (plan.basket) {
    const decoy = plan.items.find((p) => p.def.decoy)!;
    const b = plan.basket;
    out.push({ id: 'basket', key: b.key, group: decoy.def.group, box: { x: b.x, y: b.y, width: b.width, height: b.height }, slots: b.slots, filled: 0 });
  }
  return out;
}

/** Does this spot take this item? key: spot key === item key (normal); group: same group (easy, v1). */
export function accepts(matching: 'key' | 'group', item: { key: string; group: string }, spot: { key: string; group: string }): boolean {
  return matching === 'key' ? spot.key === item.key : spot.group === item.group;
}

/** Nearest free spot that takes the item and whose centre is within the item's snap radius of the drop point. */
export function findSpot(
  matching: 'key' | 'group',
  item: { key: string; group: string; snapRadius: number },
  at: { x: number; y: number },
  spots: readonly SpotState[],
): SpotState | null {
  let best: SpotState | null = null;
  let bestD = Infinity;
  for (const s of spots) {
    if (!isFree(s) || !accepts(matching, item, s)) continue;
    const c = centre(s.box);
    const d = Math.hypot(c.x - at.x, c.y - at.y);
    if (d <= item.snapRadius && d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/** Where an item is drawn once in this spot: a basket slot (the next free one, in slots[] order) or the spot box. */
export function placeBox(spot: SpotState): Box {
  return spot.slots ? spot.slots[Math.min(spot.filled, spot.slots.length - 1)] : spot.box;
}

/**
 * Section 7, normal only: a spot of the item's group that is not its own, within 1.5 x the snap radius of
 * the drop point, gives a "not here" shake. Nearest such spot, or null (always null under group matching).
 */
export function wrongSpotNear(
  matching: 'key' | 'group',
  item: { key: string; group: string; snapRadius: number },
  at: { x: number; y: number },
  spots: readonly SpotState[],
): SpotState | null {
  if (matching !== 'key') return null;
  let best: SpotState | null = null;
  let bestD = Infinity;
  for (const s of spots) {
    if (s.group !== item.group || s.key === item.key) continue;
    const c = centre(s.box);
    const d = Math.hypot(c.x - at.x, c.y - at.y);
    if (d <= 1.5 * item.snapRadius && d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/** A release counts as a wrong drop only when the item was really moved (a tap is not a try). Room units. */
export const WRONG_DROP_MIN_MOVE = 16;
export function isWrongDrop(from: { x: number; y: number }, to: { x: number; y: number }, snapped: boolean): boolean {
  return !snapped && Math.hypot(to.x - from.x, to.y - from.y) >= WRONG_DROP_MIN_MOVE;
}

/** Section 3.2: wrong drops per item; from `threshold` on, lifting the item shows its spot's hint ring. */
export function createWrongDrops(threshold: number) {
  const counts = new Map<string, number>();
  return {
    record(id: string): number {
      const n = (counts.get(id) ?? 0) + 1;
      counts.set(id, n);
      return n;
    },
    count: (id: string) => counts.get(id) ?? 0,
    ringOnLift: (id: string) => threshold > 0 && (counts.get(id) ?? 0) >= threshold,
    reset: () => counts.clear(),
  };
}

// ---------- stuck help (section 3.1) ----------

/**
 * Next item to hint: the first id in `order` after index `after` (wrapping around) that is eligible
 * (loose, unlocked, its spot free). Null when none is.
 */
export function pickHelpItem(order: readonly string[], eligible: (id: string) => boolean, after = -1): { id: string; index: number } | null {
  const n = order.length;
  for (let k = 1; k <= n; k++) {
    const index = (((after + k) % n) + n) % n;
    if (eligible(order[index])) return { id: order[index], index };
  }
  return null;
}

export interface Scheduler {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

/** Delay between a wrong drop and a stuck hint that came due during the drag (the item glides back first). */
export const HINT_AFTER_DROP_MS = 700;

/**
 * The stuck-help timer: `idleMs` after begin or after the last correct drop, show a hint; then every
 * `repeatMs` the next item while still stuck. A hint that comes due during a drag waits for its end.
 */
export function createStuckHelp(
  cfg: { idleMs: number; repeatMs: number; order: readonly string[] },
  deps: { scheduler: Scheduler; eligible: (id: string) => boolean; dragging: () => boolean; show: (id: string) => void },
) {
  let timer: unknown = null;
  let last = -1;
  let pending = false;
  let running = false;
  const arm = (ms: number) => {
    if (timer !== null) deps.scheduler.clear(timer);
    timer = deps.scheduler.set(fire, ms);
  };
  function fire() {
    timer = null;
    if (!running) return;
    if (deps.dragging()) {
      pending = true;
      return;
    }
    hint();
  }
  function hint() {
    const next = pickHelpItem(cfg.order, deps.eligible, last);
    if (next) {
      last = next.index;
      deps.show(next.id);
    }
    arm(cfg.repeatMs);
  }
  return {
    start() {
      running = true;
      last = -1;
      pending = false;
      arm(cfg.idleMs);
    },
    stop() {
      running = false;
      pending = false;
      if (timer !== null) deps.scheduler.clear(timer);
      timer = null;
    },
    /** Any correct drop resets the timer (and the hint order starts over). */
    correctDrop() {
      if (!running) return;
      last = -1;
      pending = false;
      arm(cfg.idleMs);
    },
    /** A drag ended without a correct drop: a hint that came due meanwhile shows shortly. */
    dragEnded() {
      if (!running || !pending) return;
      pending = false;
      arm(HINT_AFTER_DROP_MS);
    },
    get running() {
      return running;
    },
  };
}

// ---------- hit testing (section 6) ----------

export interface HitCandidate {
  id: string;
  /** Centre, size and rotation (deg) of the art box, in room units. */
  cx: number;
  cy: number;
  width: number;
  height: number;
  rotation: number;
  /** On the back layer: art under a front occluder does not count. */
  back: boolean;
}

/** Axis-aligned bounding box of the rotated art box, padded to >= minSize on each side, centred on it. */
export function hitBox(c: HitCandidate, minSize: number): Box {
  const r = (c.rotation * Math.PI) / 180;
  const w = Math.abs(c.width * Math.cos(r)) + Math.abs(c.height * Math.sin(r));
  const h = Math.abs(c.width * Math.sin(r)) + Math.abs(c.height * Math.cos(r));
  const W = Math.max(w, minSize);
  const H = Math.max(h, minSize);
  return { x: c.cx - W / 2, y: c.cy - H / 2, width: W, height: H };
}

/** Point in the art box's own frame (unrotated, centred at 0, 0). */
function local(c: HitCandidate, p: { x: number; y: number }) {
  const r = (-c.rotation * Math.PI) / 180;
  const dx = p.x - c.cx;
  const dy = p.y - c.cy;
  return { x: dx * Math.cos(r) - dy * Math.sin(r), y: dx * Math.sin(r) + dy * Math.cos(r) };
}

/** Distance from the point to the rotated art box (0 inside). */
export function artDistance(c: HitCandidate, p: { x: number; y: number }): number {
  const q = local(c, p);
  const ox = Math.max(0, Math.abs(q.x) - c.width / 2);
  const oy = Math.max(0, Math.abs(q.y) - c.height / 2);
  return Math.hypot(ox, oy);
}

const inBox = (b: Box, p: { x: number; y: number }) => p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;

/**
 * The item a press at `p` picks (difficulty.md section 6). `candidates` are bottom to top. Among the items
 * whose hit box holds the point: the topmost one whose (rotated) art holds it, counting for back-layer
 * items only art that no front occluder covers (so what the finger is on wins where arts overlap); if
 * none does, the one whose art box is nearest to the point (ties: the topmost). Art under the furniture
 * counts as distance ~0 there, so a hidden item can still be picked by its covered part.
 */
export function pickAt(p: { x: number; y: number }, candidates: readonly HitCandidate[], minSize: number, occluders: readonly Box[]): string | null {
  let best: HitCandidate | null = null;
  let bestD = Infinity;
  for (let i = candidates.length - 1; i >= 0; i--) {
    const c = candidates[i];
    if (!inBox(hitBox(c, minSize), p)) continue;
    const d = artDistance(c, p);
    const covered = c.back && occluders.some((o) => inBox(o, p));
    if (d === 0 && !covered) return c.id; // topmost visible art under the finger
    const dd = d === 0 ? 0.001 : d; // art there, but under the furniture: as good as just next to it
    if (dd < bestD - 1e-9) {
      best = c;
      bestD = dd;
    }
  }
  return best?.id ?? null;
}

/** Occluder rects of the front layer as boxes. */
export function frontOccluders(layout: SceneLayout): Box[] {
  return (layout.occluders ?? []).filter((o) => (o.layer ?? 'front') === 'front').flatMap((o) => o.rects.map(([x, y, width, height]) => ({ x, y, width, height })));
}
