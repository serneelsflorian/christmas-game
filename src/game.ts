// F4: room scene and drag-and-snap.
// The scene lives in a fixed design space (room units, from the scene's targets.json; 390 x 844
// for the living room). One "stage" element is scaled to contain-fit the viewport, so every
// position, target and snap radius stays in room units at any phone size. HUD, toast and bubble
// are in CSS px. F11: the room, its items and their texts come from the scene (src/scenes.ts).
//
// F12 (docs/design/difficulty.md): the level's rules come from src/rules.ts (levelPlan): normal matches by
// key (one spot per item) with no ghosts and decoys that go in a basket (help: the F18 guide below); easy is
// v1 (group matching, ghosts) with the other items drawn as fixed decor. Layers, bottom to top: room, dim,
// lit, ghosts, back items, front furniture, easy decor, rings, items, spotlight, name tags, sparkles, HUD.
//
// F18 (docs/design/guide.md): no automatic hint ring any more. Help comes when the player asks: the bulb
// chip in the counter pill rings what is left and opens a help bubble (a tip, or how to play); tips light
// the area of one thing's spot, then the spot; the bulb nudges after a quiet spell; the first play per
// device and mode starts with a tap-through coach. The rules live in src/guide/guide.ts (pure).
import { art, svg, svgParts } from './assets.ts';
import { artFor, planFor, sceneFor, type Box, type ItemDef, type Scene } from './scenes.ts';
import {
  accepts,
  centre,
  dropReach,
  tipSpotFor,
  frontOccluders,
  isFree,
  isWrongDrop,
  isWrongSpot,
  landing,
  pickAt,
  placeBox,
  spotsFor,
  wrongSpotNear,
  type HitCandidate,
  type LevelPlan,
  type PlayDef,
  type SpotState,
  type TouchDrop,
} from './rules.ts';
import { DRAG, HEADER, LIFT_EDGE, liftedY } from './drag.ts';
import { GUIDE, GUIDE_TEXT, coachKey, guideText } from './guide/config.ts';
import { boxTexts } from './wishes.ts';
import { createGuide, type Tip } from './guide/guide.ts';
import { coachForced, createCoachMemory, createCoachTracker, type CoachMemory } from './guide/coach.ts';
import { boxRect, circleRect, exampleBoxes, pickExample, ringRadius, rotatedBox, spotHole, tipArea, type Circle, type Rect } from './guide/geometry.ts';
import { circleBox, overlaps, windowRect } from './guide/dim.ts';
import { dimLayer, narrowLayer, paintDim, patchLayer, releaseCanvases } from './guide/spotlight.ts';
import { announce, buildBubble, buildCoach, checkGuideCover, counterGroup, panelText, placeBySlot, shrinkToText, slip, trySlot, type SlotFrame } from './guide/dom.ts';
import { readSafe } from './jigsaw/view.ts';
import type { Pictures } from './render/pictures.ts';
import { dragDemo, keepControls, newUi, shapeGlow } from './look/ui.ts';
import { deviceStore } from './storage.ts';

type ItemState = 'loose' | 'locked' | 'dragging' | 'moving' | 'placed';

interface Spot extends SpotState {
  /** Easy (ghosts "always"): the ghost outline of this spot. */
  ghost: HTMLElement | null;
}

interface Item {
  def: ItemDef;
  play: PlayDef;
  el: HTMLElement;
  /** Drawn on the back layer (behind the front furniture): a back start until first grabbed, or in the basket. */
  inBack: boolean;
  state: ItemState;
  spot: Spot | null;
  /** Current centre (room units), rotation (deg) and scale as last written to the element. */
  x: number;
  y: number;
  rot: number;
  scale: number;
  /** Bumped on every new motion, so a stale glide callback never changes the state. */
  seq: number;
}

interface Drag {
  item: Item;
  pointerId: number;
  /** Pointer position in room units. */
  px: number;
  py: number;
  /** Item centre minus pointer at the grab, in room units. A mouse keeps it. */
  ox0: number;
  oy0: number;
  /** A finger or pen: the item goes to its place above the finger (F24, liftedY). */
  touch: boolean;
  /** How far it is on its way there: 0 (at the grab point) to 1. */
  e: number;
  /** Where the item lands if it is let go now, as the marker shows it. */
  land: { spot: Spot | null; mark: Spot | null };
  t0: number;
  /** Lift duration (ms), read once per drag. */
  dur: number;
  raf: number;
  /**
   * Finger (pointer) position at the press, room units: a release far enough from it is a wrong drop.
   * The finger, not the item centre: on touch the lift moves the item up without the finger moving.
   */
  gx: number;
  gy: number;
}

export interface GameOptions {
  /** F11: the room to play in. Default: the living room. */
  scene?: Scene;
  /** V1 (#72): the scene's rendered images, loaded and decoded (src/render/). Without them the SVG art is drawn. */
  pictures?: Pictures | null;
  /** Called when the finished present (or its bubble) is tapped: F7 opens the reveal. */
  onReveal?: () => void;
  /** F5: text of the name tag on the big present (first name, see roomTagText). Default "Voor jou". */
  tagName?: string;
  /**
   * F12: the level's rules for the recipient's difficulty (src/scenes.ts planFor): its items and their
   * starts, matching, ghosts, stuck help, easy decor and basket. Default: the scene's normal level.
   */
  plan?: LevelPlan;
  /** F6: a start card covers the room; the first hint waits for begin(). */
  intro?: boolean;
  /**
   * Called after every restart (the HUD restart and the reveal's "Play again"). With `intro`, the
   * caller shows the start card again and calls begin() when it is closed, as on a first visit.
   */
  onRestart?: () => void;
  /** F15: the HUD's right slot (the music toggle); default an empty spacer. */
  hudEnd?: HTMLElement;
  /**
   * F18: "the coach has been seen", once per device per mode, shared with the jigsaw (src/guide/coach.ts).
   * Default: this device's storage, with the ?coach flag of the page's URL.
   */
  coach?: CoachMemory;
  /** F26 (#101): this room is played as a race (src/race/flow.ts): there is no present to open. */
  race?: RaceHooks;
  /** F28: a card with only christmas wishes: no text calls the big box a present (src/wishes.ts). */
  noPresent?: boolean;
}

/** F26: what the race hears from the room. `from`: a point of the page, clientX and clientY. */
export interface RaceHooks {
  /** A tip shows: tip 1, or tip 2 of the same or another thing. `from`: the bulb. */
  onTip(from: { x: number; y: number }): void;
  /** A thing was let go on a place where something else goes (isWrongSpot). `from`: the finger. */
  onWrongSpot(from: { x: number; y: number }): void;
  /** The restart knob was tapped; the room asks nothing itself. */
  onStop(): void;
  /** The last thing was let go on its place. */
  onDone(): void;
}

/** Screen box (CSS px, relative to the game root) of something in the room. */
export interface ScreenBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Game {
  /** Puts every item back at its start spot and relocks the present, then calls onRestart. */
  restart(): void;
  /** Starts play after the start card (shows the first hint); again after each restart. */
  begin(): void;
  /** Number of items in this level (the counter's total). */
  readonly total: number;
  /** Removes every listener and observer and empties the root. */
  destroy(): void;
  // ---------- F7: what the reveal needs from the room ----------
  /** The placed present's box on screen (unrotated, at its target spot). */
  presentBox(): ScreenBox;
  /** The room parts the reveal fades out and back in. */
  readonly parts: { hud: HTMLElement; bubble: HTMLElement; present: HTMLElement; tag: HTMLElement };
  /** Makes the room, HUD and bubble inert (behind the reveal dialog) or live again. */
  setInert(on: boolean): void;
  /** After the reveal closes: the present is drawn open, its tag swings, the bubble says "Bekijk je cadeautje" and gets focus. */
  showOpened(): void;
  /** F26: puts a new room in the state after the present: all tidy, the present open (the way back from the race). */
  showTidied(): void;
  /** After an error card closes: the present stays closed, the "Tik om te openen" bubble gets focus. */
  focusBubble(): void;
  /** F15: a toast in the room ("♪ Now playing"). */
  toast(text: string, holdMs: number): void;
}

/** F5 room tag: the first name only (split on the first space), at most 10 characters, else 9 and "…". */
export function roomTagText(name: string): string {
  const first = name.trim().split(/\s+/u)[0] ?? '';
  if (!first) return 'Voor jou';
  const chars = [...first];
  return chars.length > 10 ? `${chars.slice(0, 9).join('')}…` : first;
}

const TAP_MIN = 44; // CSS px, minimum hit box
/** The second tap on "Start over" and "Play again" counts from this long after the first (ms). */
export const ARM_GUARD = 600;
/** Room tag eyelet on the present, in item units (under the left bow loop), and its inset from the tag's right end (CSS px). */
const TAG_AT = { x: 12, y: 18 };
const TAG_EYE = 9;

const startCentre = (p: PlayDef) => ({ x: p.start.x + p.def.width / 2, y: p.start.y + p.def.height / 2 });

/** Top toasts in one slot, highest first (guide.md 2.7): restart, events (unlock, music, lock, basket), tip text, stuck. */
type ToastKind = 'restart' | 'event' | 'music' | 'lock' | 'basket' | 'stuck' | 'tip';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

export function createGame(root: HTMLElement, opts: GameOptions = {}): Game {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const landscape = window.matchMedia('(orientation: landscape) and (max-height: 500px)');

  // ---------- motion tokens (read from design/tokens.css, reduced-motion aware) ----------
  // Read once and kept: getComputedStyle after a DOM change forces a style pass of the whole document (tens of ms
  // on a phone, at a tip and at a drop: F18 lag fix). Only the reduced-motion block of the tokens changes them.
  const tokenCache = new Map<string, string>();
  const token = (name: string) => {
    let v = tokenCache.get(name);
    if (v === undefined) {
      v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      tokenCache.set(name, v);
    }
    return v;
  };
  const ms = (name: string, fallback: number) => {
    const v = token(name);
    const n = parseFloat(v);
    if (Number.isNaN(n)) return fallback;
    return v.endsWith('ms') ? n : v.endsWith('s') ? n * 1000 : n;
  };
  const ease = (name: string, fallback: string) => token(name) || fallback;
  const num = (name: string, fallback: number) => {
    const n = parseFloat(token(name));
    return Number.isNaN(n) ? fallback : n;
  };

  // ---------- scene (F11) ----------
  const scene = opts.scene ?? sceneFor(undefined);
  const ROOM_W = scene.layout.viewBox[2];
  const ROOM_H = scene.layout.viewBox[3];
  const ALL_DEFS = scene.layout.items;
  const BOX = boxTexts(opts.noPresent);
  const BOX_GUIDE = guideText(opts.noPresent);
  const LABELS = scene.config.labels; // with their article: "het rode boek"
  const nameOf = (id: string) => (LABELS[id] ?? id).replace(/^./u, (c) => c.toUpperCase());
  /** Finale glow centre, in room units. */
  const GLOW = scene.config.glow;
  const itemArt = (path: string) => artFor(scene, path);
  const pics = opts.pictures ?? null;

  const plan = opts.plan ?? planFor(scene, 'normal');
  const PLAYS = plan.items;
  const DEFS = PLAYS.map((p) => p.def);
  const TOTAL = DEFS.length;
  const OCCLUDERS = frontOccluders(scene.layout);

  const ac = new AbortController();
  const signal = ac.signal;
  reducedMotion.addEventListener('change', () => tokenCache.clear(), { signal });

  // ---------- DOM ----------
  root.classList.add('game');
  root.innerHTML = '';

  // Two stages share the same transform: the room below, everything else above. The dusk
  // overlay sits between them as a viewport-sized layer (not a huge layer inside the scaled stage).
  const backStage = el('div', 'stage');
  const stage = el('div', 'stage');
  const roomLayer = el('div', 'room', pics ? '' : svg(scene.room, 'class="room-svg" preserveAspectRatio="xMidYMid meet"'));
  roomLayer.setAttribute('role', 'img');
  roomLayer.setAttribute('aria-label', scene.config.roomLabel);
  const dim = el('div', 'dim');
  const lit = el('div', 'lit', pics ? '' : svg(scene.roomLit, 'class="room-svg"'));
  const ghostLayer = el('div', 'ghosts');
  /** V1: rendered furniture has depth (a table top) and would cover the ghosts of what stands on it. */
  const frontGhosts = el('div', 'ghosts ghosts--front');
  // F12: back items, the front furniture (dimmed by a black copy of itself on top, see style.css), easy decor and the
  // hint ring (both above the furniture, as in design/difficulty-preview.html, so the teddy on the armchair
  // and a ring around the armchair seat stay visible), then the items.
  const backLayer = el('div', 'items items--back');
  // F16: the shade is the same art again, drawn black (style.css); no CSS filter on the furniture.
  const frontLayer = el(
    'div',
    'front',
    scene.roomFront && !pics ? svg(scene.roomFront, 'class="room-svg"') + svg(scene.roomFront, 'class="room-svg front-shade"') : '',
  );
  const flames = pics?.flames();
  if (pics) {
    // V1: lamps off, with lamps on fading in over it; no dusk layer and no shade
    root.classList.add('is-rendered');
    root.style.background = pics.edge;
    roomLayer.append(...pics.room(), ...(flames?.els ?? []));
    frontLayer.append(...pics.front());
  }
  const decorLayer = el('div', 'decor');
  const ringLayer = el('div', 'rings');
  // F18: the item rings, the tip's gold ring and the spot / basket rings (guide.md 2.2), in room units. Each is a small
  // HTML box with its own SVG, animated by transform and opacity only (pop, breathe, twinkle, pulse, leave): the
  // compositor runs them, so neither a drag nor a waiting tip repaints the room (lag fix; a stage-sized SVG with
  // animated children repainted the whole room every frame)
  const ringFx = el('div', 'g-ring-fx');
  ringFx.setAttribute('aria-hidden', 'true');
  ringLayer.append(ringFx);
  const itemLayer = el('div', 'items');
  // F18: the tip spotlight, right after the items in the tree (z 2): above resting items, below tags and held things (2.3)
  const spotLayer = el('div', 'spotlight');
  const fxLayer = el('div', 'fx');
  // F5: name tags live above every item (the dragged item goes above them), in CSS px (counter-scaled).
  const tagLayer = el('div', 'tags');
  const tag = el('div', 'room-tag');
  tag.setAttribute('aria-hidden', 'true');
  const tagText = el('span', 'name-tag-text');
  tagText.textContent = opts.tagName ?? 'Voor jou';
  const tagBody = el('span', 'name-tag-body');
  tagBody.append(tagText);
  const tagShape = el('span', 'name-tag name-tag--room');
  tagShape.append(tagBody);
  tag.append(tagShape);
  tagLayer.append(tag);
  backStage.append(roomLayer);
  if (newUi()) keepControls();
  stage.append(lit, ghostLayer, backLayer, frontLayer, ...(pics ? [frontGhosts] : []), decorLayer, ringLayer, itemLayer, ...(newUi() ? [tagLayer, spotLayer] : [spotLayer, tagLayer]), fxLayer);
  // F5 finale: one warm glow pulse over the tree when the present lands (above the room, under the HUD).
  const finaleGlow = el('div', 'finale-glow');
  finaleGlow.setAttribute('aria-hidden', 'true');

  const hud = el('header', 'hud');
  const restartBtn = el('button', 'icon-btn restart', svg(art.iconRestart, 'width="24" height="24"'));
  restartBtn.type = 'button';
  restartBtn.setAttribute('aria-label', 'Opnieuw beginnen');
  const counter = el('div', 'counter');
  counter.setAttribute('role', 'status');
  const counterRow = el('span', 'counter-row');
  counterRow.setAttribute('aria-hidden', 'true');
  const counterIcon = el('span', 'counter-icon');
  const counterText = el('span', 'counter-text');
  counterRow.append(counterIcon, counterText);
  const counterBar = el('span', 'counter-bar', '<i></i>');
  counterBar.setAttribute('aria-hidden', 'true');
  const counterSr = el('span', 'sr-only');
  counter.append(counterRow, counterBar, counterSr);
  hud.append(restartBtn, counter, opts.hudEnd ?? el('span', 'hud-spacer'));
  // F18: the counter and the help chip share one pill (guide.md 2.1)
  const guideIcons = { hint: svg(art.iconHint, 'width="24" height="24"'), hintLit: svg(art.iconHintLit, 'width="24" height="24"'), how: svg(art.iconHow, 'width="24" height="24"') };
  const { group: counterPill, chip } = counterGroup(counter, guideIcons);

  // every game toast at the top, under the HUD (room y 0 to 112 is decor only in every scene)
  const toast = el('p', 'toast toast--top');
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  const bubble = el('button', 'bubble', 'Tik om te openen');
  bubble.type = 'button';
  bubble.hidden = true;

  const turnNote = el(
    'div',
    'turn-layer',
    `<div class="turn-note">${svg(art.iconPhone, 'width="32" height="32"')}<span>Draai je telefoon rechtop</span></div>`,
  );

  // F18: the guide's own polite status region (coach and bubble texts are announced once through it)
  const guideLive = el('p', 'sr-only');
  guideLive.setAttribute('role', 'status');
  guideLive.setAttribute('aria-live', 'polite');

  root.append(backStage, ...(pics ? [] : [dim]), stage, finaleGlow, hud, bubble, toast, guideLive, turnNote);

  // ---------- spots, decor and items ----------
  const spots: Spot[] = spotsFor(plan).map((s) => {
    const d = PLAYS.find((p) => !p.def.decoy && p.def.target.spot === s.id)?.def;
    let ghost: HTMLElement | null = null;
    if (plan.ghosts && d?.ghost) {
      ghost = el('div', 'ghost', pics ? '' : svg(itemArt(d.ghost), 'preserveAspectRatio="none"'));
      if (pics) ghost.append(...pics.ghost(d));
      ghost.dataset.spot = s.id;
      Object.assign(ghost.style, {
        left: `${s.box.x}px`,
        top: `${s.box.y}px`,
        width: `${s.box.width}px`,
        height: `${s.box.height}px`,
      });
      (pics && d.target.layer !== 'back' ? frontGhosts : ghostLayer).append(ghost);
    }
    return { ...s, ghost };
  });
  /** The spot that takes an item under this level's matching (key: its own spot; group: the first of its group). */
  const ownSpot = (it: Item) => spots.find((s) => accepts(plan.matching, { key: it.play.key, group: it.def.group }, s)) ?? null;

  // Easy: the items the mode leaves out are drawn placed, as fixed decor (not counted, no pointer events).
  for (const d of plan.decor) {
    const e = el('div', 'decor-item', pics ? '' : svg(itemArt(d.art), 'class="art-svg"'));
    if (pics) e.append(...pics.decor(d));
    e.dataset.id = d.id;
    e.setAttribute('aria-hidden', 'true');
    Object.assign(e.style, { left: `${d.target.x}px`, top: `${d.target.y}px`, width: `${d.target.width}px`, height: `${d.target.height}px` });
    decorLayer.append(e);
  }

  const items: Item[] = PLAYS.map((p) => {
    const d = p.def;
    const e = el('div', 'item');
    e.dataset.id = d.id;
    e.setAttribute('role', 'img');
    e.setAttribute('aria-label', nameOf(d.id));
    const box = el('div', 'art');
    box.style.width = `${d.width}px`;
    box.style.height = `${d.height}px`;
    if (pics) {
      const p2 = pics.item(p);
      e.append(p2.under);
      e.classList.toggle('has-loose', p2.hasLoose);
      box.append(...p2.art);
    } else box.innerHTML = svg(itemArt(d.art), 'class="art-svg"');
    if (d.lockBadge) {
      const b = el('div', 'badge', svg(art.badgeLock));
      Object.assign(b.style, {
        left: `${d.lockBadge.x}px`,
        top: `${d.lockBadge.y}px`,
        width: `${d.lockBadge.size}px`,
        height: `${d.lockBadge.size}px`,
      });
      box.append(b);
    }
    e.append(box);
    (p.back ? backLayer : itemLayer).append(e);
    const c = startCentre(p);
    return { def: d, play: p, el: e, inBack: p.back, state: 'loose', spot: null, x: c.x, y: c.y, rot: p.start.rotation, scale: 1, seq: 0 } as Item;
  });

  /** Moves an item to the back layer or the item layer, keeping items[] order (= stacking order) in each. */
  function setLayer(it: Item, back: boolean) {
    if (it.inBack === back && it.el.parentElement) return;
    it.inBack = back;
    const layer = back ? backLayer : itemLayer;
    const i = items.indexOf(it);
    const next = items.slice(i + 1).find((o) => o.inBack === back && o.el.parentElement === layer);
    layer.insertBefore(it.el, next?.el ?? null);
  }

  // ---------- F12: lit groups (target.lit), shown once their item is placed or is easy decor ----------
  const litPics = new Map<string, HTMLElement>();
  if (pics) {
    for (const d of [...DEFS, ...plan.decor]) if (d.target.lit) litPics.set(d.target.lit, pics.lit(d.target.lit));
    lit.append(...litPics.values());
  }
  function showLit(id: string, on: boolean) {
    if (pics) litPics.get(id)?.classList.toggle('is-on', on);
    else lit.querySelector<SVGElement>(`[id="${id}"]`)?.setAttribute('display', on ? 'inline' : 'none');
  }
  function syncLit() {
    for (const it of items) if (it.def.target.lit) showLit(it.def.target.lit, it.state === 'placed');
    for (const d of plan.decor) if (d.target.lit) showLit(d.target.lit, true);
  }
  // Groups of items that are neither in this level nor decor stay hidden.
  for (const d of ALL_DEFS) {
    if (d.target.lit && !DEFS.includes(d) && !plan.decor.includes(d)) showLit(d.target.lit, false);
  }

  // ---------- layout: contain-fit the 390 x 844 stage ----------
  let scale = 1;
  let offX = 0;
  let offY = 0;
  let rootLeft = 0;
  let rootTop = 0;
  /** The root's size (CSS px) at the last layout (the ResizeObserver lays out again on any change), so the guide
   *  never forces a style and layout pass just to read it. */
  let rootW = 0;
  let rootH = 0;
  /** Safe-area insets (CSS px), read on every layout (the placement rule needs them). */
  let safe = { top: 0, right: 0, bottom: 0, left: 0 };

  function layout() {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (!w || !h) return;
    rootW = w;
    rootH = h;
    scale = Math.min(w / ROOM_W, h / ROOM_H);
    offX = (w - ROOM_W * scale) / 2;
    offY = (h - ROOM_H * scale) / 2;
    const r = root.getBoundingClientRect();
    rootLeft = r.left;
    rootTop = r.top;
    const t = `translate(${offX}px, ${offY}px) scale(${scale})`;
    stage.style.transform = t;
    backStage.style.transform = t;
    // hit boxes stay >= 44 CSS px whatever the scale
    const min = TAP_MIN / scale;
    for (const it of items) {
      const hw = Math.max(it.def.width, min);
      const hh = Math.max(it.def.height, min);
      Object.assign(it.el.style, {
        width: `${hw}px`,
        height: `${hh}px`,
        marginLeft: `${-hw / 2}px`,
        marginTop: `${-hh / 2}px`,
      });
    }
    placeBubble();
    finaleGlow.style.setProperty('--gx', `${offX + GLOW.x * scale}px`);
    finaleGlow.style.setProperty('--gy', `${offY + GLOW.y * scale}px`);
    syncTag();
    safe = readSafe(root);
    paintDimBox(); // the tip's dim is in CSS px: paint it again for the new size (no-op without a tip)
    relayoutGuide();
    if (import.meta.env.DEV) checkHeaderZone();
  }

  /**
   * Tail tip on the anchor; the pill (centre 8 px left of the tip) is clamped 8 px inside both
   * screen edges, and the tail slides along so it still points at the anchor (style guide 13.5).
   */
  function placeBubble() {
    const anchor = DEFS.find((d) => d.bubble)?.bubble;
    if (!anchor) return;
    const tip = offX + anchor.x * scale;
    const bw = bubble.offsetWidth;
    const left = bw ? Math.min(Math.max(tip, bw / 2 + 16), root.clientWidth - bw / 2) : tip;
    bubble.style.left = `${left}px`;
    bubble.style.top = `${offY + anchor.y * scale}px`;
    bubble.style.setProperty('--tail-shift', `${tip - left}px`);
  }

  function checkHeaderZone() {
    // style guide section 6: no target top edge inside the header zone + 8 px
    const safeTop = parseFloat(getComputedStyle(hud).paddingTop) - 12;
    const top = Math.min(...DEFS.map((d) => d.target.y));
    if (offY + top * scale < safeTop + 68) {
      console.warn(`[layout] highest target (room y ${top}) sits under the header at scale ${scale.toFixed(2)}`);
    }
  }

  let lastW = 0;
  let lastH = 0;
  const ro = new ResizeObserver(() => {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (w === lastW && h === lastH) return;
    lastW = w;
    lastH = h;
    if (drag) cancelDrag(); // the stage transform is about to change under the finger
    layout();
  });
  ro.observe(root);
  landscape.addEventListener(
    'change',
    () => {
      if (drag) cancelDrag();
      // F18: the idle clock is stopped while the turn note shows, and starts again after it
      syncGuidePause();
    },
    { signal },
  );

  // ---------- rendering helpers ----------
  function write(it: Item) {
    it.el.style.translate = `${it.x}px ${it.y}px`;
    it.el.style.rotate = `${it.rot}deg`;
    it.el.style.scale = `${it.scale}`;
    if (it === present) kickTag();
  }

  function setState(it: Item, s: ItemState) {
    it.state = s;
    it.el.dataset.state = s;
  }

  function stopAnimations(it: Item) {
    it.seq++;
    for (const a of it.el.getAnimations()) a.cancel();
  }

  /** Reads the on-screen (possibly mid-animation) position into the item, then stops its animations. */
  function freeze(it: Item) {
    const cs = getComputedStyle(it.el);
    const [tx, ty] = cs.translate.split(' ').map((v) => parseFloat(v));
    const rot = parseFloat(cs.rotate);
    const sc = parseFloat(cs.scale);
    if (Number.isFinite(tx) && Number.isFinite(ty)) {
      it.x = tx;
      it.y = ty;
    }
    if (Number.isFinite(rot)) it.rot = rot;
    else if (cs.rotate === 'none') it.rot = 0;
    if (Number.isFinite(sc)) it.scale = sc;
    stopAnimations(it);
    write(it);
  }

  const frame = (it: Item) => ({ translate: `${it.x}px ${it.y}px`, rotate: `${it.rot}deg`, scale: `${it.scale}` });

  function placedCount() {
    return items.filter((i) => i.state === 'placed').length;
  }

  function othersDone() {
    return items.every((i) => i.def.locked || i.state === 'placed');
  }

  /** Room brightness and the progress track: at once on every placement (style guide 13.1, t = 0). */
  function updateProgress() {
    const n = placedCount();
    // only on the layers that read it (.dim, .lit, .front-shade; rendered: .pic-on): set on the root it restyled the whole page
    for (const e of pics ? [roomLayer, frontLayer] : [dim, lit, frontLayer]) e.style.setProperty('--progress', String(n / TOTAL));
    flames?.at(n / TOTAL);
    // the fill slides in (a composited transform); a width transition laid out the header every frame
    (counterBar.firstElementChild as HTMLElement).style.transform = `translateX(${(n / TOTAL - 1) * 100}%)`;
    restartBtn.disabled = n === 0 && !opts.race;
    if (n === 0) disarmRestart();
  }

  /** Counter text and its label: after the item has glided in (13.1, t = 200 ms). */
  function updateCounter(bump = false) {
    const n = placedCount();
    const all = n === TOTAL;
    counter.classList.toggle('is-done', all);
    counterPill.classList.toggle('is-done', all); // F18: the chip goes, the pill is the plain counter again
    counterIcon.innerHTML = svg(all ? art.iconCheck : art.iconGift, 'width="24" height="24"');
    counterText.innerHTML = all ? 'Klaar!' : `<b>${n}</b>&thinsp;/&thinsp;${TOTAL}`;
    counterSr.textContent = all ? `Alles is opgeruimd!${opts.race ? '' : ` ${BOX.tapToOpen}`}` : `${n} van ${TOTAL} opgeruimd`;
    if (all && bump && !reducedMotion.matches) {
      counterRow.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: ease('--ease-out', 'ease-out') });
    }
    if (bump && !reducedMotion.matches) {
      // F18: the bump animates the whole pill (counter + chip)
      counterPill.animate([{ scale: 1 }, { scale: 1.12, offset: 0.4 }, { scale: 1 }], {
        duration: ms('--dur-bump', 300),
        easing: ease('--ease-spring', 'ease-out'),
      });
    }
  }

  function updateHud() {
    updateProgress();
    updateCounter();
  }

  /** Timers of the current placement sequence; a restart or destroy cancels them. */
  const timers = new Set<number>();
  function later(delay: number, fn: () => void) {
    const t = window.setTimeout(() => {
      timers.delete(t);
      fn();
    }, delay);
    timers.add(t);
  }
  function clearTimers() {
    for (const t of timers) window.clearTimeout(t);
    timers.clear();
  }

  // ---------- F5 name tag on the present ----------
  const present = items.find((i) => i.def.last) ?? null;
  if (!present) tag.hidden = true;
  let tagRaf = 0;

  /** Reads where the present is drawn right now (mid-animation too) and puts the tag's eyelet on its lid. */
  function syncTag() {
    if (!present) return;
    const cs = getComputedStyle(present.el);
    const [tx, ty] = cs.translate.split(' ').map((v) => parseFloat(v));
    const x = Number.isFinite(tx) ? tx : present.x;
    const y = Number.isFinite(ty) ? ty : present.y;
    const rot = cs.rotate === 'none' ? 0 : Number.isFinite(parseFloat(cs.rotate)) ? parseFloat(cs.rotate) : present.rot;
    const sc = cs.scale === 'none' ? 1 : Number.isFinite(parseFloat(cs.scale)) ? parseFloat(cs.scale) : present.scale;
    const r = (rot * Math.PI) / 180;
    const dx = (TAG_AT.x - present.def.width / 2) * sc;
    const dy = (TAG_AT.y - present.def.height / 2) * sc;
    const ax = x + dx * Math.cos(r) - dy * Math.sin(r);
    const ay = y + dx * Math.sin(r) + dy * Math.cos(r);
    const w = tag.offsetWidth;
    const h = tag.offsetHeight;
    // the far (left) end must stay 4 px inside the screen: slide right if it would not
    const th = ((rot + num('--tag-tilt-room', 14)) * Math.PI) / 180;
    const far = offX + ax * scale - ((w - TAG_EYE) * Math.cos(th) + (h / 2) * Math.abs(Math.sin(th))) * sc;
    const shift = Math.max(0, 4 - far) / scale;
    const k = sc / scale;
    tag.style.transform = `translate(${ax + shift}px, ${ay}px) rotate(${rot}deg) scale(${k}) translate(${-(w - TAG_EYE)}px, ${-h / 2}px)`;
  }

  /** Follows the present every frame while it moves (drag, glide, wobble), then stops. */
  function kickTag() {
    if (tagRaf || !present) return;
    const step = () => {
      syncTag();
      const moving = drag?.item === present || present.el.getAnimations().some((a) => a.playState === 'running');
      tagRaf = moving ? requestAnimationFrame(step) : 0;
    };
    tagRaf = requestAnimationFrame(step);
  }

  function swingTag() {
    if (reducedMotion.matches) return;
    tagShape.classList.remove('is-swing');
    void tagShape.offsetWidth; // restart the CSS animation
    tagShape.classList.add('is-swing');
  }

  // ---------- toast: one slot under the header, by priority (guide.md 2.7), placed by the rule of 2.8 ----------
  let toastTimer = 0;
  /** What the slot shows now (null: nothing). */
  let toastKind: ToastKind | null = null;
  /** The current tip's text: it shows whenever no higher toast, bubble or coach-free slot rule says otherwise. */
  let tipText: (string | { b: string })[] | null = null;
  /** "♪ Now playing" that came while the help bubble was open: it shows once the bubble closes. */
  let pendingMusic: { text: string; ms: number } | null = null;

  function fillToast(parts: (string | { b: string })[]) {
    toast.replaceChildren(...parts.map((p) => (typeof p === 'string' ? document.createTextNode(p) : Object.assign(document.createElement('b'), { textContent: p.b }))));
  }
  /** An event toast (restart, unlock, music, lock, basket, stuck) for `holdMs`, then the tip text comes back. */
  function showToast(text: string, holdMs: number, kind: Exclude<ToastKind, 'tip'> = 'event') {
    if (helpOpen && kind !== 'restart') {
      // the bubble owns the slot: "♪ Now playing" waits for it, every other toast is dropped
      if (kind === 'music') pendingMusic = { text, ms: holdMs };
      return;
    }
    window.clearTimeout(toastTimer);
    toast.classList.remove('toast--tip');
    fillToast([slip(text)]);
    toastKind = kind;
    toast.classList.add('is-shown');
    relayoutGuide();
    toastTimer = window.setTimeout(hideToast, holdMs);
  }
  /** The event toast goes (timer, a grab); the tip text, if any, takes the slot again. */
  function hideToast() {
    window.clearTimeout(toastTimer);
    toastKind = null;
    if (tipText && !helpOpen) {
      showTipText();
      return;
    }
    toast.classList.remove('is-shown', 'toast--tip');
    relayoutGuide();
  }
  function showTipText() {
    if (!tipText) return;
    toast.classList.add('toast--tip');
    fillToast(tipText);
    toastKind = 'tip';
    toast.classList.add('is-shown');
    // placed in the next frame, before it paints (no jump): measuring the toast now would force a layout of the
    // whole page inside the tap's task
    relayoutSoon();
  }
  /** The tip's text changes (null: the tip ended). An event toast showing now keeps the slot until it goes. */
  function setTipText(parts: (string | { b: string })[] | null) {
    if (parts && parts.length === 1 && typeof parts[0] === 'string') parts = [slip(parts[0])];
    else if (parts && newUi()) parts = parts.map((p) => (typeof p === 'string' ? p.replace(/\.$/, '') : p));
    tipText = parts;
    if (toastKind !== null && toastKind !== 'tip') return;
    if (parts && !helpOpen) showTipText();
    else if (toastKind === 'tip') {
      toastKind = null;
      toast.classList.remove('is-shown', 'toast--tip');
    }
  }
  /** A grab hides every event toast at once (style guide section 6); a tip text stays with its tip. */
  function hideEventToast() {
    if (toastKind !== null && toastKind !== 'tip') hideToast();
  }

  // ---------- sparkles ----------
  function sparkles(b: Box) {
    if (reducedMotion.matches) return;
    const list: [number, number, number, number][] = [
      [b.x - 2, b.y + 0.25 * b.height, 16, 0],
      [b.x + b.width + 2, b.y + 0.45 * b.height, 13, 120],
      [b.x + 0.6 * b.width, b.y + b.height + 4, 11, 240],
    ];
    for (const [x, y, s, delay] of list) {
      const sp = el('div', 'sparkle', svg(art.sparkle));
      Object.assign(sp.style, { left: `${x - s / 2}px`, top: `${y - s / 2}px`, width: `${s}px`, height: `${s}px` });
      fxLayer.append(sp);
      const a = sp.animate(
        [
          { transform: 'scale(.2) rotate(-30deg)', opacity: 0 },
          { transform: 'scale(.9) rotate(-8deg)', opacity: 1, offset: 0.6 },
          { transform: 'scale(1) rotate(0deg)', opacity: 0 },
        ],
        { duration: ms('--dur-sparkle', 520), delay, easing: ease('--ease-out', 'ease-out'), fill: 'both' },
      );
      a.onfinish = () => sp.remove();
      a.oncancel = () => sp.remove();
    }
  }

  // ---------- F12: the "not here" shake on a look-alike spot (difficulty.md section 7) ----------
  const RING = plan.help?.ring ?? { shape: 'rounded-rect', pad: 4, rx: 8 };
  function ringEl(b: Box, cls: string): HTMLElement {
    const pad = RING.pad;
    const w = b.width + 2 * pad;
    const h = b.height + 2 * pad;
    const r = el(
      'div',
      cls,
      `<svg aria-hidden="true" focusable="false" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">` +
        `<rect class="hint-ring-edge" x="0" y="0" width="${w}" height="${h}" rx="${RING.rx}"/>` +
        `<rect class="hint-ring-dash" x="0" y="0" width="${w}" height="${h}" rx="${RING.rx}"/></svg>`,
    );
    Object.assign(r.style, { left: `${b.x - pad}px`, top: `${b.y - pad}px`, width: `${w}px`, height: `${h}px` });
    return r;
  }
  /** Section 7: a "not here" shake on a look-alike spot that is not the item's own. */
  function shakeSpot(b: Box) {
    if (reducedMotion.matches) return;
    const r = ringEl(b, 'hint-ring is-shake');
    ringLayer.append(r);
    const a = r.animate(
      [
        { translate: '0 0', opacity: 0 },
        { translate: '-4px 0', opacity: 0.4, offset: 0.125 },
        { translate: '4px 0', opacity: 0.4, offset: 0.375 },
        { translate: '-4px 0', opacity: 0.4, offset: 0.625 },
        { translate: '4px 0', opacity: 0.4, offset: 0.875 },
        { translate: '0 0', opacity: 0 },
      ],
      { duration: 240, easing: 'ease-in-out' },
    );
    a.onfinish = () => r.remove();
    a.oncancel = () => r.remove();
  }

  // ---------- F18: the how-to-play guide (docs/design/guide.md) ----------
  const MODE = plan.difficulty;
  const byId = (id: string) => items.find((i) => i.def.id === id) ?? null;
  const label = (id: string) => LABELS[id] ?? id;
  // 4.1 rule 3: help.order (easy: the normal order filtered to its things); a layout without one goes by items[]
  const normalOrder = scene.layout.modes?.normal.help?.order ?? [];
  const ORDER = normalOrder.length ? normalOrder.filter((id) => items.some((i) => i.def.id === id && !i.def.locked)) : items.filter((i) => !i.def.locked).map((i) => i.def.id);
  const basketWord = scene.config.basketWord ?? 'de mand';
  const scheduler = { set: (fn: () => void, delay: number) => window.setTimeout(fn, delay), clear: (h: unknown) => window.clearTimeout(h as number) };
  const coachMemory = opts.coach ?? createCoachMemory(deviceStore(), coachForced(window.location.search));
  const COACH_KEY = coachKey('tidy', MODE);
  const coachTracker = createCoachTracker({ scheduler, seenMs: GUIDE.coachSeenMs, memory: coachMemory, key: COACH_KEY });
  const sparkle = svgParts(art.sparkle);

  /** Is this thing still to be tidied and free to move (the locked present is not)? */
  const isLoose = (it: Item) => it.state !== 'placed' && !(it.def.locked && !othersDone());
  /**
   * Where a tip points (review round 1): the thing's own spot while free, else a free spot that takes it (easy:
   * a look-alike may sit in its own spot); for a decoy the whole basket (F12 rule).
   */
  const placeOf = (it: Item): Box =>
    tipSpotFor(plan.matching, { key: it.play.key, group: it.def.group, spot: it.def.target.spot }, spots)?.box ?? (it.def.decoy && plan.basket ? plan.basket : it.def.target);
  /** The ring around a thing where it lies (its start: a wrong drop glides it back there), room units. */
  const ringOf = (it: Item): Circle => {
    const c = startCentre(it.play);
    return { cx: c.x, cy: c.y, r: ringRadius(it.def.width, it.def.height) };
  };

  const guide = createGuide({
    scheduler,
    nudgeMs: GUIDE.nudgeMs[MODE],
    stuckToast: true,
    twoLevels: MODE === 'normal',
    order: () => ORDER,
    loose: (id) => {
      const it = byId(id);
      return !!it && isLoose(it);
    },
    present: () => (present && present.state !== 'placed' && othersDone() ? present.def.id : null),
    slotFree: () => drag === null && !coachEl && !helpOpen && toastKind === null,
    onNudge: (on) => chip.classList.toggle('is-nudge', on),
    onTip: (tip, prev) => {
      renderTip(tip, prev);
      chip.classList.toggle('is-tip', tip !== null); // V8: the bulb stays lit during a tip (no effect in the old UI)
      if (tip && opts.race) {
        const b = chip.getBoundingClientRect();
        opts.race.onTip({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
      }
    },
    onStuck: () => showToast(GUIDE_TEXT.stuck, 3000, 'stuck'),
  });

  // ---------- room units -> CSS px (relative to the game root) ----------
  const toScreen = (r: Rect): Rect => ({ left: offX + r.left * scale, top: offY + r.top * scale, right: offX + r.right * scale, bottom: offY + r.bottom * scale });
  /** Art box of a thing where it is drawn (rotated), CSS px. */
  const artRect = (it: Item) => toScreen(boxRect(rotatedBox(it.x, it.y, it.def.width * it.scale, it.def.height * it.scale, it.rot)));

  // ---------- item rings (2.2) ----------
  /** The rings on screen, by item id (their rest circles, for the placement rule). */
  const ringsShown = new Map<string, Circle>();
  let ringsGroup: HTMLElement | null = null;
  let ringsTimer = 0;
  function ringMarkup(c: Circle, cls: string, delay: number) {
    const k = Math.SQRT1_2;
    const ss = 13;
    const sx = c.cx + c.r * k - ss / 2;
    const sy = c.cy - c.r * k - ss / 2;
    const at = `cx="${c.cx}" cy="${c.cy}" r="${c.r}"`;
    // the box is the ring's circle box (its centre is the transform origin); the strokes overflow it
    const box = `left:${c.cx - c.r}px;top:${c.cy - c.r}px;width:${2 * c.r}px;height:${2 * c.r}px`;
    return (
      `<div class="g-ring${cls ? ` ${cls}` : ''}" style="${box};animation-delay:${delay}ms,${delay + ms('--dur-ring-pop', 280)}ms">` +
      `<svg width="${2 * c.r}" height="${2 * c.r}" viewBox="${c.cx - c.r} ${c.cy - c.r} ${2 * c.r} ${2 * c.r}" overflow="visible">` +
      `<circle class="halo" ${at}/><circle class="edge" ${at}/><circle class="core" ${at}/></svg>` +
      `<div class="g-spark" style="left:${sx - (c.cx - c.r)}px;top:${sy - (c.cy - c.r)}px;width:${ss}px;height:${ss}px">` +
      `<svg width="${ss}" height="${ss}" viewBox="${sparkle.viewBox}" overflow="visible">${sparkle.inner}</svg></div></div>`
    );
  }
  function fxBox(cls: string, html: string): HTMLElement {
    const d = el('div', cls);
    d.innerHTML = html; // generated markup: numbers and the static sparkle asset only
    return d;
  }
  /** Rings on every thing still to tidy (decoys too), top to bottom; the locked present's badge hops instead. */
  function showRings() {
    // never while a thing is held (guide.md 2.2): a second finger on the bulb, or the start timer, mid-drag
    if (drag) return;
    window.clearTimeout(ringsTimer);
    removeRings(true);
    const list = items.filter(isLoose).map((it) => ({ it, c: ringOf(it) }));
    list.sort((a, b) => a.c.cy - b.c.cy || a.c.cx - b.c.cx);
    const stagger = ms('--ring-stagger', 25);
    ringsGroup = fxBox('g-ring-set', list.map(({ c }, i) => ringMarkup(c, '', i * stagger)).join(''));
    ringFx.prepend(ringsGroup);
    if (newUi()) shapeRings(ringsGroup, list.map(({ it }) => it));
    for (const [i, { it, c }] of list.entries()) {
      ringsShown.set(it.def.id, c);
      // V8 (#74): in the new UI the thing itself swells a little in its light (src/look/ui.css; no effect without it)
      it.el.style.setProperty('--left-delay', `${i * stagger}ms`);
      it.el.classList.add('is-left');
    }
    if (present && present.state === 'locked') hopBadge();
    relayoutGuide();
  }
  /** The rings fade (300 ms) after `afterMs`, or now. */
  function releaseRings(afterMs: number) {
    window.clearTimeout(ringsTimer);
    ringsTimer = window.setTimeout(() => removeRings(false), afterMs);
  }
  function removeRings(instant: boolean) {
    window.clearTimeout(ringsTimer);
    for (const it of items) it.el.classList.remove('is-left');
    demoEl?.remove();
    demoEl = null;
    demoClear = [];
    const g = ringsGroup;
    ringsGroup = null;
    const behind = behindRings;
    behindRings = [];
    if (ringsShown.size) {
      ringsShown.clear();
      relayoutGuide();
    }
    if (!g) return;
    const gone = () => [g, ...behind].forEach((e) => e.remove());
    if (instant) return gone();
    for (const r of [...g.querySelectorAll('.g-ring'), ...behind]) r.classList.add('is-leaving');
    window.setTimeout(gone, ms('--dur-ring-out', 300));
  }
  const glowPic = (it: Item) => it.el.querySelector<HTMLImageElement>('.pic-loose') ?? it.el.querySelector<HTMLImageElement>('.pic-up');
  // they are painted one by one while the start card shows, so neither "Start tidying" nor the bulb waits for them
  if (pics && newUi()) {
    const queue = items.filter((it) => !it.def.locked);
    const next = () => {
      const it = queue.shift();
      if (!it || signal.aborted) return;
      const img = drag ? null : glowPic(it);
      if (img) shapeGlow(img, 'thing');
      window.setTimeout(next, 40);
    };
    window.setTimeout(next, 300);
  }
  /** The rings that lie in the back layer, behind the furniture. */
  let behindRings: HTMLElement[] = [];
  /** A box of the thing's own size, centred in a ring or a frame, with light in the thing's shape (null: flat art). */
  function shapeBox(it: Item, img: HTMLImageElement | null, kind: 'thing' | 'spot', deg: number): HTMLElement | null {
    const glow = img && shapeGlow(img, kind);
    if (!glow) return null;
    const box = el('div', 'g-shape-box');
    Object.assign(box.style, { width: `${it.def.width}px`, height: `${it.def.height}px`, margin: `${-it.def.height / 2}px 0 0 ${-it.def.width / 2}px` });
    if (deg) box.style.rotate = `${deg}deg`;
    box.append(glow);
    return box;
  }
  /**
   * V8 (#74), the new UI: the light around a thing follows its shape instead of a circle (rendered rooms). The light of
   * a thing behind the furniture lies there too, so it shows only around the part one can see.
   */
  function shapeRings(group: HTMLElement, list: Item[]) {
    const rings = [...group.querySelectorAll<HTMLElement>('.g-ring')];
    for (const [i, it] of list.entries()) {
      const ring = rings[i];
      if (!ring) continue;
      const img = glowPic(it);
      // a loose picture has its turn baked in, the upright one is turned here
      const box = shapeBox(it, img, 'thing', img?.classList.contains('pic-up') ? it.play.start.rotation : 0);
      if (box) {
        ring.classList.add('has-shape');
        ring.prepend(box);
      }
      if (it.inBack) {
        backLayer.prepend(ring);
        behindRings.push(ring);
      }
    }
  }
  /** V8 (#74), the new UI's coach: one example thing, dragged by a hand all the way to its place. */
  let demoEl: HTMLElement | null = null;
  /** What the slip must leave in view of a chosen example (room units); empty for a room's own example (coachThing). */
  let demoClear: readonly Rect[] = [];
  let demoThing: Item | null = null;
  const DEMO_HAND = { width: 53, height: 75 }; // .g-demo-hand, from the thing's centre
  const placeRing = (it: Item): Circle => {
    const b = placeOf(it);
    const p = centre(b);
    return { cx: p.x, cy: p.y, r: Math.max(b.width, b.height) / 2 + 12 };
  };
  const wayOf = (it: Item) => {
    const t = centre(placeOf(it));
    const c = startCentre(it.play);
    return { dx: t.x - c.x, dy: t.y - c.y, d: Math.hypot(t.x - c.x, t.y - c.y) };
  };
  /** The room's own example, else the shortest way that the slip can leave in view at this size. */
  function chooseExample(): { it: Item | null; clear: readonly Rect[] } {
    const free = ORDER.map(byId).filter((it): it is Item => !!it && isLoose(it) && !it.def.decoy);
    const named = (GUIDE.coachThing[scene.id] ?? []).map(byId).find((i) => i && free.includes(i));
    if (named) return { it: named, clear: [] };
    const open = free.filter((i) => !i.inBack && wayOf(i).d > 90).sort((a, b) => wayOf(a).d - wayOf(b).d);
    const list = open.length ? open : free;
    if (!list.length || !coachEl || !rootW) return { it: list[0] ?? null, clear: [] };
    const things = items.filter(inTheWay).map(artRect);
    const place = trySlot(coachEl, slotFrame(), things);
    const toRoom = (r: Rect): Rect => ({ left: (r.left - offX) / scale, top: (r.top - offY) / scale, right: (r.right - offX) / scale, bottom: (r.bottom - offY) / scale });
    const pick = pickExample(
      list.map((i) => exampleBoxes(ringOf(i), placeRing(i), DEMO_HAND)),
      (clear) => {
        const r = place(clear.map(toScreen));
        return { ...r, rect: toRoom(r.rect) };
      },
    );
    return { it: list[pick.index], clear: pick.clear };
  }
  function showExample() {
    if (drag) return;
    removeRings(true);
    const { it, clear } = chooseExample();
    if (!it) return showRings(); // only basket things, or the present, are left
    demoThing = it;
    demoClear = clear;
    const c = ringOf(it);
    const place = placeOf(it);
    const { dx, dy } = wayOf(it);
    ringsGroup = fxBox('g-ring-set', ringMarkup(c, '', 0));
    ringFx.prepend(ringsGroup);
    shapeRings(ringsGroup, [it]);
    // the clue beside the spot (the medal over a bauble's place) lights up with it
    const p = centre(place);
    const near = (r: number[]) => Math.hypot(r[0] + r[2] / 2 - p.x, r[1] + r[3] / 2 - p.y);
    // the clue named after the spot, else the nearest: in the porch's fir another bauble's clue is nearer
    const cues = (scene.layout as { cues?: { id: string; rect: number[] }[] }).cues ?? [];
    const cue = (cues.find((q) => q.id === `tag-${it.def.target.spot}`) ?? [...cues].sort((a, b) => near(a.rect) - near(b.rect))[0])?.rect;
    demoEl = dragDemo(it.el.querySelector('.art > .pic-up, .art > .art-svg'), {
      x: c.cx,
      y: c.cy,
      dx,
      dy,
      width: it.def.width,
      height: it.def.height,
      cue: cue && near(cue) < 48 ? { x: cue[0] + cue[2] / 2, y: cue[1] + cue[3] / 2, r: Math.max(cue[2], cue[3]) / 2 } : null,
      spot: shapeBox(it, it.el.querySelector<HTMLImageElement>('.pic-up'), 'spot', 0),
    });
    stage.append(demoEl);
    // the coach panel leaves the thing and its place visible
    ringsShown.set(it.def.id, c);
    ringsShown.set('demo', placeRing(it));
    relayoutGuide();
  }
  function hopBadge() {
    const b = present?.el.querySelector('.badge');
    if (!b || reducedMotion.matches) return;
    b.classList.remove('is-hop');
    void (b as HTMLElement).offsetWidth;
    b.classList.add('is-hop');
  }

  // ---------- spot ring (tip 2) and basket ring (B1): the F12 hint ring in room units (2.4.2) ----------
  const SPOT_RING = plan.help?.ring ?? scene.layout.modes?.normal.help?.ring ?? { shape: 'rounded-rect' as const, pad: 4, rx: 8 };
  /** The spot / basket ring: a small HTML box with its own SVG, so its pulse (a transform) is composited. */
  function spotRingG(b: Box): HTMLElement {
    const p = SPOT_RING.pad;
    const w = b.width + 2 * p;
    const h = b.height + 2 * p;
    const at = `width="${w}" height="${h}" rx="${SPOT_RING.rx}"`;
    const d = fxBox('g-spot', `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" overflow="visible"><rect class="edge" ${at}/><rect class="dash" ${at}/></svg>`);
    Object.assign(d.style, { left: `${b.x - p}px`, top: `${b.y - p}px`, width: `${w}px`, height: `${h}px` });
    return d;
  }
  /** V8 (#74): a tip's place. Light in the thing's own shape where it goes; the basket gets a frame around all of it. */
  const basketFront = (scene.layout as { occluders?: { id: string; rects: number[][] }[] }).occluders?.find((o) => o.id === 'basket' || o.id === 'bin' || o.id === 'crate');
  const wholeBasket = (b: Box): Box => (newUi() && b === plan.basket ? basketBody(b) : b);
  /** The basket's opening and its front together. */
  const basketBody = (b: Box): Box => {
    if (!basketFront) return b;
    const x0 = Math.min(b.x, ...basketFront.rects.map((q) => q[0]));
    const y0 = Math.min(b.y, ...basketFront.rects.map((q) => q[1]));
    const x1 = Math.max(b.x + b.width, ...basketFront.rects.map((q) => q[0] + q[2]));
    const y1 = Math.max(b.y + b.height, ...basketFront.rects.map((q) => q[1] + q[3]));
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  };
  function spotMark(it: Item, place: Box): HTMLElement {
    const box = newUi() && place !== plan.basket ? shapeBox(it, it.el.querySelector<HTMLImageElement>('.pic-up'), 'spot', 0) : null;
    if (!box) return spotRingG(wholeBasket(place));
    const d = el('div', 'g-spot has-shape');
    Object.assign(d.style, { left: `${place.x}px`, top: `${place.y}px`, width: `${place.width}px`, height: `${place.height}px` });
    d.append(box);
    return d;
  }
  const spotRingRect = (b: Box) => toScreen(boxRect({ x: b.x - SPOT_RING.pad, y: b.y - SPOT_RING.pad, width: b.width + 2 * SPOT_RING.pad, height: b.height + 2 * SPOT_RING.pad }));
  let basketRing: HTMLElement | null = null;
  let basketTimer = 0;
  function hideBasketRing() {
    window.clearTimeout(basketTimer);
    basketRing?.remove();
    basketRing = null;
  }

  // ---------- tips: gold ring, spotlight, spot ring, text (2.3, 2.4, 4.1) ----------
  let tipRing: HTMLElement | null = null;
  let tipSpot: HTMLElement | null = null;
  /** The spotlight (src/guide/spotlight.ts): .g-spotlight in room units, faded as one layer at the tip's end. */
  let spotEl: HTMLElement | null = null;
  /** Its dim frame: root-sized, in CSS px (counter-scaled), holding the canvases painted once per tip. */
  let dimBox: HTMLElement | null = null;
  /** The patch over the thing's hole: faded in while the thing is held (the hole fading out, dim.ts patchAlpha). */
  let thingPatch: HTMLCanvasElement | null = null;
  /** The holes in room units, to paint the dim again after a resize. */
  let spotHoles: { thing: Circle | null; place: Circle } | null = null;
  let narrowRaf = 0;
  /** Bumped by every repaint and narrowing: a narrowing that ends after a newer one began does nothing. */
  let narrowGen = 0;
  let paintTimer = 0;
  /** The tip's thing is held: its gold ring and its hole are faded out. */
  let tipHeld = false;
  /** The tip's place on screen for the tip text's placement: the area's clear part or the spot ring. */
  let tipPlace: Rect | null = null;

  /** A room-unit circle in root CSS px. */
  const screenCircle = (c: Circle): Circle => ({ cx: offX + c.cx * scale, cy: offY + c.cy * scale, r: c.r * scale });
  const rootView = (): Rect => ({ left: 0, top: 0, right: rootW, bottom: rootH });
  /** The dim frame covers the root (letterbox bands too), so its canvases are in CSS px whatever the stage scale. */
  function placeDimBox(box: HTMLElement) {
    Object.assign(box.style, {
      left: `${-offX / scale}px`,
      top: `${-offY / scale}px`,
      width: `${rootW}px`,
      height: `${rootH}px`,
      transform: `scale(${1 / scale})`,
    });
  }
  /**
   * Paints the dim frame's static content: one canvas with every hole, and the thing's patch on top (both holes'
   * shapes go into it). `fadeIn`: a patch that starts held fades in (200 ms) instead of showing at once.
   */
  function paintDimBox(fadeIn = false) {
    window.clearTimeout(paintTimer);
    if (!dimBox || !spotHoles) return;
    cancelAnimationFrame(narrowRaf);
    narrowGen++;
    placeDimBox(dimBox);
    const place = screenCircle(spotHoles.place);
    const thing = spotHoles.thing ? screenCircle(spotHoles.thing) : null;
    const patch = thing ? patchLayer('g-thing-patch', thing, place) : null;
    if (patch && tipHeld && !fadeIn) patch.classList.add('is-held');
    releaseCanvases(dimBox);
    dimBox.replaceChildren(dimLayer('g-dim-canvas', rootView(), thing ? [place, thing] : [place]), ...(patch ? [patch] : []));
    thingPatch = patch;
    if (patch && tipHeld && fadeIn) {
      // two frames: the patch is first styled at opacity 0, so is-held then runs its transition
      requestAnimationFrame(() => requestAnimationFrame(() => patch.classList.toggle('is-held', tipHeld && thingPatch === patch)));
    }
  }
  /** The dashed edge of the tip-1 area: a small HTML box with its own SVG (room units), crisp at any scale. */
  function areaEdgeBox(c: Circle): HTMLElement {
    const r = c.r * 0.86;
    const p = 3;
    const s = 2 * (r + p);
    const d = fxBox('g-area-box', `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"><circle class="g-area-edge" cx="${r + p}" cy="${r + p}" r="${r}"/></svg>`);
    Object.assign(d.style, { left: `${c.cx - r - p}px`, top: `${c.cy - r - p}px`, width: `${s}px`, height: `${s}px` });
    return d;
  }
  function buildSpotlight(holes: { thing: Circle | null; place: Circle; area: boolean }): HTMLElement {
    const s = el('div', 'g-spotlight');
    s.setAttribute('aria-hidden', 'true');
    dimBox = el('div', 'g-dim-box');
    spotHoles = { thing: holes.thing, place: holes.place };
    thingPatch = null;
    // the canvases are painted in a task of their own, right after the tap's (the dim fades in from 0 anyway):
    // the tap's task (guide state, gold ring, tip text placement) stays short
    window.clearTimeout(paintTimer);
    paintTimer = window.setTimeout(() => paintDimBox(true), 0);
    s.append(dimBox);
    if (holes.area) s.append(areaEdgeBox(holes.place));
    return s;
  }
  /**
   * Tip 1 -> tip 2: the place hole moves and shrinks from the area onto the spot. The dim without the place hole is
   * painted once with a clear window there (crisp pixels, so its edge meets the window's exactly); inside the window
   * one canvas with the spot hole is scaled and moved by a composited transform. Only when the thing's hole reaches
   * into that window is the window's small canvas painted again each frame. At the end the single smooth canvas is
   * painted once, so neither the window's edge nor its crisp pixels stay for the rest of the tip.
   */
  function narrowSpotlight(from: Circle, to: Circle, dur: number, easing: string) {
    if (!dimBox || !spotHoles) return;
    cancelAnimationFrame(narrowRaf);
    window.clearTimeout(paintTimer);
    const gen = ++narrowGen;
    const settle = () => {
      if (gen === narrowGen) paintDimBox();
    };
    const view = rootView();
    const A = screenCircle(from);
    const S = screenCircle(to);
    const thing = spotHoles.thing ? screenCircle(spotHoles.thing) : null;
    const w = windowRect(A, S);
    const win = { left: Math.max(view.left, w.left), top: Math.max(view.top, w.top), right: Math.min(view.right, w.right), bottom: Math.min(view.bottom, w.bottom) };
    const patch = thing ? patchLayer('g-thing-patch', thing, S) : null;
    if (patch && tipHeld) patch.classList.add('is-held');
    const base = dimLayer('g-dim-canvas is-crisp', view, thing ? [thing] : [], win);
    let moving: HTMLElement;
    if (thing && overlaps(circleBox(thing), win)) {
      const live = dimLayer('g-dim-canvas', win, [thing, A]);
      const timing = new Animation(new KeyframeEffect(null, null, { duration: dur, easing }));
      timing.play();
      const step = () => {
        if (gen !== narrowGen) return;
        const p = timing.effect?.getComputedTiming().progress;
        if (p == null || timing.playState === 'finished') return settle();
        paintDim(live, [thing, { cx: A.cx + (S.cx - A.cx) * p, cy: A.cy + (S.cy - A.cy) * p, r: A.r + (S.r - A.r) * p }]);
        narrowRaf = requestAnimationFrame(step);
      };
      narrowRaf = requestAnimationFrame(step);
      moving = live;
    } else {
      const n = narrowLayer(win, A, S, dur, easing);
      moving = n.el;
      if (n.anim) n.anim.finished.then(settle, () => {});
      else settle();
    }
    releaseCanvases(dimBox);
    dimBox.replaceChildren(base, moving, ...(patch ? [patch] : []));
    thingPatch = patch;
  }
  function dropSpotlight(fade: boolean) {
    const s = spotEl;
    spotEl = null;
    dimBox = null;
    thingPatch = null;
    spotHoles = null;
    narrowGen++;
    cancelAnimationFrame(narrowRaf);
    window.clearTimeout(paintTimer);
    if (!s) return;
    const gone = () => {
      s.remove();
      releaseCanvases(s);
    };
    if (!fade || reducedMotion.matches) return gone();
    // an HTML layer whose content is already painted (will-change: opacity): the compositor runs the fade
    const a = s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    a.onfinish = gone;
    a.oncancel = gone;
  }
  function clearTipMarks(fade: boolean) {
    tipRing?.remove();
    tipRing = null;
    tipSpot?.remove();
    tipSpot = null;
    tipPlace = null;
    tipHeld = false;
    dropSpotlight(fade);
  }

  /** Tip 1's area; V8: moved as far as the spot allows, so the whole circle is on screen. */
  function areaOf(id: string, place: Box): Circle {
    const a = tipArea(id, place);
    if (!newUi()) return a;
    const r = a.r * 0.86 + 5;
    const p = centre(place);
    const max = Math.max(0, GUIDE.areaClear * a.r - Math.hypot(place.width, place.height) / 2 - GUIDE.areaMargin);
    const into = (v: number, off: number, size: number) => Math.min((size - off) / scale - r, Math.max(-off / scale + r, v));
    let dx = into(a.cx, offX, rootW) - p.x;
    let dy = into(a.cy, offY, rootH) - p.y;
    const d = Math.hypot(dx, dy);
    if (d > max) [dx, dy] = [(dx / d) * max, (dy / d) * max];
    return { ...a, cx: p.x + dx, cy: p.y + dy };
  }

  function renderTip(tip: Tip | null, prev: Tip | null) {
    if (!tip) {
      clearTipMarks(true);
      setTipText(null);
      return;
    }
    const it = byId(tip.thing);
    if (!it) return;
    const ring = ringOf(it);
    const place = placeOf(it);
    const thingHole: Circle = { ...ring, r: ring.r + GUIDE.thingHolePad };
    const narrowing = tip.level === 2 && prev?.level === 1 && prev.thing === tip.thing && !!spotEl;
    if (narrowing && spotEl && spotHoles) {
      // tip 1 -> tip 2: the place hole moves and shrinks from the area onto the spot (420 ms; reduced motion: a jump)
      const area = areaOf(it.def.id, place);
      const spot = spotHole(place);
      spotHoles.place = spot;
      const edge = spotEl.querySelector<HTMLElement>('.g-area-box');
      const dur = ms('--dur-spot-move', 420);
      if (!reducedMotion.matches && dur > 0) {
        narrowSpotlight(area, spot, dur, ease('--ease-in-out', 'ease-in-out'));
        if (edge) {
          const a = edge.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
          a.onfinish = () => edge.remove();
        }
      } else {
        paintDimBox();
        edge?.remove();
      }
    } else {
      clearTipMarks(false);
      const placeHole = tip.level === 1 ? areaOf(it.def.id, place) : spotHole(place);
      spotEl = buildSpotlight({ thing: thingHole, place: placeHole, area: tip.level === 1 });
      spotLayer.append(spotEl);
      tipRing = fxBox('g-tip', ringMarkup(ring, 'is-tip', 0));
      ringFx.append(tipRing);
    }
    if (tip.level === 2) {
      tipSpot?.remove();
      tipSpot = spotMark(it, place);
      ringFx.append(tipSpot);
      tipPlace = spotRingRect(place);
    } else {
      const a = areaOf(it.def.id, place);
      tipPlace = toScreen(circleRect({ ...a, r: a.r * GUIDE.areaClear }));
    }
    setTipHeld(drag?.item === it);
    wobble(it, 6, 3, 300);
    // tip.one names the thing; the bulb's tip 2 says "here"; a decoy's spot is the basket (guide.md 8)
    const decoy = !!it.def.decoy;
    if (tip.level === 2 && (tip.via === 'bulb' || decoy) && MODE === 'normal') setTipText([decoy ? GUIDE_TEXT.tipTwoDecoy : GUIDE_TEXT.tipTwo]);
    else setTipText([GUIDE_TEXT.tipOne[0], { b: label(it.def.id) }, GUIDE_TEXT.tipOne[1]]);
  }
  /** While the tip's thing is held, its gold ring fades and its hole's patch fades in (200 ms, composited); put down, they come back. */
  function setTipHeld(on: boolean) {
    tipHeld = on;
    tipRing?.classList.toggle('is-held', on);
    thingPatch?.classList.toggle('is-held', on);
  }

  // ---------- help bubble (2.5) ----------
  const helpBubble = buildBubble(guideIcons);
  if (opts.race) {
    helpBubble.howBtn.remove(); // its example shows a thing's place, and that is what a tip costs seconds for
    helpBubble.tipBtn.style.gridColumn = '1 / -1';
  }
  let helpOpen = false;
  let helpByKeyboard = false;
  function thingsLeftTitle() {
    const n = items.filter(isLoose).length;
    const locked = !!present && present.state === 'locked';
    return BOX_GUIDE.thingsLeft(n, locked);
  }
  function openHelp(byKeyboard: boolean) {
    helpOpen = true;
    helpByKeyboard = byKeyboard;
    chip.setAttribute('aria-expanded', 'true');
    helpBubble.setTitle(thingsLeftTitle());
    helpBubble.el.classList.remove('is-leaving');
    for (const a of helpBubble.el.getAnimations()) a.cancel();
    root.append(helpBubble.el);
    // while open, no toast shows (2.7): the restart confirmation closes the bubble first
    window.clearTimeout(toastTimer);
    if (toastKind !== null) {
      toastKind = null;
      toast.classList.remove('is-shown', 'toast--tip');
    }
    showRings();
    announce(guideLive, helpBubble.el.querySelector('.help-title')?.textContent ?? '');
    relayoutGuide();
    if (byKeyboard) helpBubble.tipBtn.focus({ preventScroll: true });
  }
  /** Closes the bubble. `rings`: hold the rings 4 s more (else they stay as they are for the caller). */
  function closeHelp(opts2: { rings: 'hold' | 'keep' | 'drop'; focusChip?: boolean } = { rings: 'hold' }) {
    if (!helpOpen) return;
    helpOpen = false;
    chip.setAttribute('aria-expanded', 'false');
    leavePanel(helpBubble.el, false);
    if (opts2.rings === 'hold') releaseRings(GUIDE.bubbleRingsAfterMs);
    else if (opts2.rings === 'drop') removeRings(false);
    if (opts2.focusChip || (helpByKeyboard && helpBubble.el.contains(document.activeElement))) chip.focus({ preventScroll: true });
    if (pendingMusic) {
      const m = pendingMusic;
      pendingMusic = null;
      showToast(m.text, m.ms, 'music');
    } else if (tipText && toastKind === null) showTipText();
  }
  /** A panel fades out (200 ms; reduced motion 150 ms) and leaves the DOM. */
  function leavePanel(p: HTMLElement, removeOnly: boolean) {
    if (removeOnly || !p.isConnected) return p.remove();
    p.classList.add('is-leaving');
    window.setTimeout(() => {
      if (p.classList.contains('is-leaving')) p.remove();
    }, reducedMotion.matches ? 150 : 200);
  }
  helpBubble.tipBtn.addEventListener(
    'click',
    () => {
      if (!helpOpen) return; // the second tap of a double tap, on a bubble that is on its way out: one tip, not two
      const kb = helpByKeyboard;
      closeHelp({ rings: 'drop', focusChip: kb });
      guide.giveTip();
    },
    { signal },
  );
  helpBubble.howBtn.addEventListener(
    'click',
    () => {
      if (!helpOpen) return;
      const kb = helpByKeyboard;
      closeHelp({ rings: 'keep', focusChip: kb });
      showCoach(false);
    },
    { signal },
  );
  helpBubble.el.addEventListener(
    'keydown',
    (ev) => {
      // Tab past the last button closes it and returns focus to the chip (guide.md section 10)
      // Shift+Tab before the first button does the same, so focus never strands behind it
      const out = ev.shiftKey || opts.race ? helpBubble.tipBtn : helpBubble.howBtn;
      if (ev.key === 'Tab' && document.activeElement === out) {
        ev.preventDefault();
        closeHelp({ rings: 'hold', focusChip: true });
      }
    },
    { signal },
  );

  // ---------- coach (2.6) ----------
  let coachEl: HTMLElement | null = null;
  /** The idle clock (and the stuck toast) stop while the page is hidden, the turn note or a coach shows. */
  function syncGuidePause() {
    if (document.hidden || landscape.matches || coachEl) guide.pause();
    else guide.resume();
  }
  let coachAuto = false;
  let coachTimer = 0;
  function showCoach(auto: boolean) {
    window.clearTimeout(coachTimer);
    coachTimer = 0;
    if (coachEl) coachEl.remove();
    coachAuto = auto;
    const icon = (raw: string) => svg(raw, 'width="22" height="22"');
    coachEl = buildCoach([
      newUi()
        ? { icon: icon(art.iconGlow), text: MODE === 'easy' ? GUIDE_TEXT.coachDragEasy : GUIDE_TEXT.coachDrag }
        : { icon: icon(art.iconGlow), text: MODE === 'easy' ? GUIDE_TEXT.coachGlowEasy : GUIDE_TEXT.coachGlow },
      { icon: icon(art.iconHint), text: newUi() ? GUIDE_TEXT.coachStuck : GUIDE_TEXT.coachHelp, help: true },
    ]);
    root.append(coachEl);
    if (newUi()) showExample();
    else if (!ringsGroup) showRings();
    else window.clearTimeout(ringsTimer); // the rings hold for as long as the coach shows
    announce(guideLive, panelText(coachEl));
    syncGuidePause();
    relayoutGuide();
    if (auto) coachTracker.shown();
  }
  /** The coach closes (a grab, the bulb, a HUD button, Escape): panel and rings fade, the idle clock starts. */
  function closeCoach(keepRings = false) {
    if (coachTimer) {
      // a grab before the panel appeared: it never shows in this play
      window.clearTimeout(coachTimer);
      coachTimer = 0;
      if (!guide.running) guide.begin();
    }
    if (!coachEl) return;
    const p = coachEl;
    coachEl = null;
    leavePanel(p, false);
    if (coachAuto) coachTracker.hidden();
    if (!keepRings) removeRings(false);
    if (!guide.running) guide.begin();
    syncGuidePause();
    relayoutGuide();
  }

  // ---------- the bulb ----------
  chip.addEventListener(
    'click',
    (ev) => {
      const byKeyboard = ev.detail === 0;
      if (helpOpen) {
        guide.bulb(); // no tip shows while the bubble is open: this only restarts the idle clock (N1)
        closeHelp({ rings: 'hold' });
        return;
      }
      closeCoach(true);
      if (!guide.running) guide.begin();
      if (guide.bulb() === 'tip2') {
        removeRings(true);
        return;
      }
      openHelp(byKeyboard);
    },
    { signal },
  );
  // any other HUD press (restart, music) closes the coach and the bubble first, so it is never swallowed (2.7)
  hud.addEventListener(
    'click',
    (ev) => {
      const b = (ev.target as Element | null)?.closest?.('button');
      if (!b || b === chip) return;
      closeCoach();
      closeHelp({ rings: 'hold' });
    },
    { capture: true, signal },
  );
  document.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key !== 'Escape' || root.inert || stage.inert) return;
      if (helpOpen) {
        ev.preventDefault();
        closeHelp({ rings: 'hold', focusChip: true });
      } else if (coachEl) {
        ev.preventDefault();
        closeCoach();
      }
    },
    { signal },
  );
  /** A press outside the bubble closes it (a press on a thing also picks it up, in onRoomPointerDown). */
  function onGuidePointerDown(ev: PointerEvent) {
    if (!helpOpen) return;
    const t = ev.target as Node | null;
    if (t && (helpBubble.el.contains(t) || chip.contains(t) || hud.contains(t))) return;
    closeHelp({ rings: 'hold' });
  }

  // ---------- placement rule (2.8) for the toast, the coach and the bubble ----------
  const inTheWay = (it: Item) => it.state === 'loose' || it.state === 'locked' || it.state === 'moving';
  /** What a coach, the bubble or a room toast must leave visible: every ring (rest size) and every loose thing. */
  function roomBoxes(): Rect[] {
    const out: Rect[] = [];
    for (const c of ringsShown.values()) out.push(toScreen(circleRect(c)));
    for (const it of items) if (inTheWay(it)) out.push(artRect(it));
    return out;
  }
  /** What the tip text must leave visible: the gold ring, the place, the held thing. */
  function tipBoxes(): Rect[] {
    const tip = guide.tip;
    const it = tip ? byId(tip.thing) : null;
    if (!it) return [];
    const out: Rect[] = [];
    if (!tipHeld) out.push(toScreen(circleRect(ringOf(it))));
    if (tipPlace) out.push(tipPlace);
    if (drag?.item === it) out.push(artRect(it));
    return out;
  }
  function slotFrame(): SlotFrame {
    return { safeTop: safe.top, safeBottom: safe.bottom, height: rootH, width: rootW };
  }
  let relayoutRaf = 0;
  /** relayoutGuide in the next frame (once however often asked); a direct relayoutGuide before then does it. */
  function relayoutSoon() {
    if (!relayoutRaf) relayoutRaf = requestAnimationFrame(relayoutGuide);
  }
  function relayoutGuide() {
    cancelAnimationFrame(relayoutRaf);
    relayoutRaf = 0;
    if (!rootW || signal.aborted) return;
    const f = slotFrame();
    let toastRect: Rect | null = null;
    if (toastKind !== null) {
      const boxes = toastKind === 'tip' ? tipBoxes() : [...roomBoxes(), ...(toastKind === 'basket' && plan.basket ? [spotRingRect(wholeBasket(plan.basket))] : [])];
      if (newUi()) shrinkToText(toast);
      const r = placeBySlot(toast, f, boxes, 'toast');
      if (import.meta.env.DEV) checkGuideCover(`toast "${toast.textContent}"`, r);
      const w = toast.offsetWidth;
      toastRect = { left: f.width / 2 - w / 2, top: r.y, right: f.width / 2 + w / 2, bottom: r.y + toast.offsetHeight };
    }
    for (const p of [coachEl, helpOpen ? helpBubble.el : null]) {
      if (!p) continue;
      const r = placeBySlot(p, f, [...roomBoxes(), ...(toastRect ? [toastRect] : [])], 'panel', chip, p === helpBubble.el, p === coachEl ? demoClear.map(toScreen) : []);
      // V8: another size (a turned phone, the browser's bars, a late font): the example may no longer be in view
      if (p === coachEl && demoEl && demoClear.length && !r.ok && chooseExample().it !== demoThing) return showExample();
      if (import.meta.env.DEV) checkGuideCover(p === coachEl ? 'coach' : 'help bubble', r);
    }
  }
  // fonts change the panels' and toast's sizes: place them again once they are in
  void document.fonts?.ready.then(() => {
    if (!signal.aborted) relayoutGuide();
  });

  /** Everything the guide shows goes at once (restart, destroy). */
  function resetGuide() {
    guide.reset();
    coachTracker.reset();
    window.clearTimeout(coachTimer);
    coachTimer = 0;
    if (coachEl) coachEl.remove();
    coachEl = null;
    if (helpOpen) {
      helpOpen = false;
      helpBubble.el.remove();
      chip.setAttribute('aria-expanded', 'false');
    }
    pendingMusic = null;
    removeRings(true);
    clearTipMarks(false);
    tipText = null;
    hideBasketRing();
    said.clear();
    chip.classList.remove('is-nudge', 'is-tip');
  }

  // ---------- drag ----------
  let drag: Drag | null = null;
  /** The finished present can be tapped (from the bubble's pop-in on, 680 ms after the drop). */
  let openable = false;
  /** The reveal has been opened once: the present is drawn open. */
  let opened = false;

  /** True only when the current press started on the already placed present (so the click after a drop is ignored). */
  let pressOnOpenable = false;

  function toRoom(clientX: number, clientY: number) {
    return { x: (clientX - rootLeft - offX) / scale, y: (clientY - rootTop - offY) / scale };
  }

  /**
   * F12: which item a press picks (difficulty.md section 6): hit boxes are the axis-aligned box of the
   * rotated art, padded to 44 CSS px; overlaps go to the art under the finger (not under the furniture),
   * else the nearest art. Bottom to top: back layer, then the item layer, each in items[] order.
   */
  function itemAt(clientX: number, clientY: number): Item | null {
    const cands = items.filter((i) => i.state === 'loose' || i.state === 'locked' || i.state === 'moving');
    const ordered = [...cands.filter((i) => i.inBack), ...cands.filter((i) => !i.inBack)];
    const list: HitCandidate[] = ordered.map((i) => {
      // an item gliding back is drawn mid-animation: its x/y/rot already hold where it will land
      const at = i.state === 'moving' ? drawnAt(i) : { x: i.x, y: i.y, rot: i.rot };
      return { id: i.def.id, cx: at.x, cy: at.y, width: i.def.width, height: i.def.height, rotation: at.rot, back: i.inBack };
    });
    const id = pickAt(toRoom(clientX, clientY), list, TAP_MIN / scale, OCCLUDERS);
    return id ? (items.find((i) => i.def.id === id) ?? null) : null;
  }

  /** Where an item is drawn right now (mid-animation too), room units; falls back to its model values. */
  function drawnAt(it: Item) {
    const cs = getComputedStyle(it.el);
    const [tx, ty = 0] = cs.translate.split(' ').map((v) => parseFloat(v));
    const r = parseFloat(cs.rotate);
    return {
      x: Number.isFinite(tx) ? tx : it.x,
      y: Number.isFinite(ty) ? ty : it.y,
      rot: cs.rotate === 'none' ? 0 : Number.isFinite(r) ? r : it.rot,
    };
  }

  /** Every press in the room goes through here (capture on the root), so overlapping items follow section 6. */
  function onRoomPointerDown(ev: PointerEvent) {
    const target = ev.target as Element | null;
    pressOnOpenable = !!present && openable && target?.closest?.('.item') === present.el;
    if (!target || !(target === root || stage.contains(target) || backStage.contains(target))) return;
    if (pressOnOpenable) return; // the opened present handles click
    const it = itemAt(ev.clientX, ev.clientY);
    if (it) onPointerDown(ev, it);
  }

  function onPointerDown(ev: PointerEvent, it: Item) {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    if (it.state === 'placed') return; // placed items are fixed (the opened present handles click)
    ev.preventDefault();
    if (drag || landscape.matches) return;
    hideEventToast();
    disarmRestart();
    // F18: a press on a thing closes the coach and the bubble (and picks the thing up); rings never show while held
    playGrabbed = true;
    closeCoach();
    closeHelp({ rings: 'drop' });
    removeRings(false);
    hideBasketRing();
    if (it.state === 'locked') {
      // L1 (guide.md 3.1): wobble, the badge hops, the lock text
      wobble(it, 6, 3, 300);
      hopBadge();
      showToast(BOX_GUIDE.lock, GUIDE.lockTextMs, 'lock');
      return;
    }
    if (it.state === 'moving') {
      // a present gliding home during a restart stays locked
      if (it.def.locked && !othersDone()) return;
      freeze(it);
    } else if (it.state !== 'loose') return;
    else stopAnimations(it);
    // A back-layer start joins the item layer for good once grabbed (difficulty.md section 6).
    if (it.inBack) setLayer(it, false);
    it.el.setPointerCapture(ev.pointerId);
    const p = toRoom(ev.clientX, ev.clientY);
    const dur = ms('--dur-lift', 140);
    const instant = dur === 0;
    // while anything is held, every ring, sparkle and spot animation is paused: the drag frames paint nothing
    root.classList.add('is-holding');
    drag = {
      item: it,
      pointerId: ev.pointerId,
      px: p.x,
      py: p.y,
      ox0: it.x - p.x,
      oy0: it.y - p.y,
      touch: ev.pointerType !== 'mouse',
      e: 0,
      land: { spot: null, mark: null },
      t0: performance.now(),
      dur,
      raf: 0,
      gx: p.x,
      gy: p.y,
    };
    setState(it, 'dragging');
    // Easy: the ghosts that take this item light up. Normal: no ghost, nothing lights up on grab.
    for (const s of spots) s.ghost?.classList.toggle('is-active', isFree(s) && accepts(plan.matching, { key: it.play.key, group: it.def.group }, s));
    // F18 (4.1): a grab of another thing ends the tip; a grab of the tip's thing fades its gold ring and hole
    guide.grab(it.def.id);
    if (guide.tip?.thing === it.def.id) setTipHeld(true);

    const from = frame(it);
    it.rot = 0;
    it.scale = num('--lift-scale', 1.12);
    write(it);
    if (!instant) {
      it.el.animate([{ rotate: from.rotate, scale: from.scale }, { rotate: '0deg', scale: String(it.scale) }], {
        duration: dur,
        easing: ease('--ease-out', 'ease-out'),
      });
      drag.raf = requestAnimationFrame(liftStep);
    } else {
      drag.e = 1;
      follow();
    }
  }

  function liftStep(now: number) {
    if (!drag) return;
    const t = Math.min(1, Math.max(0, (now - drag.t0) / drag.dur));
    drag.e = 1 - Math.pow(1 - t, 3);
    follow();
    drag.raf = t < 1 ? requestAnimationFrame(liftStep) : 0;
  }

  function follow() {
    if (!drag) return;
    const { item: it, px, py, ox0, oy0, e } = drag;
    it.x = px + ox0;
    it.y = py + oy0;
    if (drag.touch) {
      // centred above the finger, its bottom edge clear of it
      const half = (it.def.height * it.scale * scale) / 2;
      const y = (liftedY(offY + py * scale, half, offY + LOWEST * scale, rootH - safe.bottom - LIFT_EDGE, offY + HIGHEST * scale, safe.top + HEADER) - offY) / scale;
      it.x += (px - it.x) * e;
      it.y += (y - it.y) * e;
    }
    it.el.style.translate = `${it.x}px ${it.y}px`;
    if (it === present) kickTag();
    drag.land = landing(plan.matching, dropRef(it), it, spots, touchDrop(drag));
    showMark(drag.land.mark);
  }

  /** The highest and lowest spots' centres (room y): the lift near the edges of the screen must still reach them. */
  const HIGHEST = Math.min(...spots.map((s) => centre(s.box).y));
  const LOWEST = Math.max(...spots.map((s) => centre(s.box).y));
  const dropRef = (it: Item) => ({ key: it.play.key, group: it.def.group, snapRadius: it.play.snapRadius });
  const touchDrop = (d: Drag): TouchDrop | null => (d.touch ? { finger: { x: d.px, y: d.py }, min: DRAG.dropMin / scale } : null);

  // F24 (#99): the landing marker. One element; written only when another spot is marked, so a move paints nothing.
  const dropMark = el('div', 'drop-mark');
  dropMark.setAttribute('aria-hidden', 'true');
  fxLayer.append(dropMark);
  let marked: Spot | null = null;
  function showMark(s: Spot | null) {
    if (s === marked) return;
    marked = s;
    if (s) {
      const b = s.slots ? basketBody(s.box) : s.box;
      // past the held thing's own edge when it hangs right over the spot
      const px = 6 + b.width * 0.06;
      const py = 6 + b.height * 0.06;
      Object.assign(dropMark.style, { left: `${b.x - px}px`, top: `${b.y - py}px`, width: `${b.width + 2 * px}px`, height: `${b.height + 2 * py}px` });
    }
    dropMark.style.opacity = s ? `${DRAG.markStrength}` : '0';
  }

  function onPointerMove(ev: PointerEvent) {
    if (!drag || ev.pointerId !== drag.pointerId) return;
    ev.preventDefault();
    // coalesced events would only matter for drawing; the last position is all we need
    const p = toRoom(ev.clientX, ev.clientY);
    drag.px = p.x;
    drag.py = p.y;
    follow();
  }

  function onPointerUp(ev: PointerEvent) {
    if (!drag || ev.pointerId !== drag.pointerId) return;
    const p = toRoom(ev.clientX, ev.clientY);
    drag.px = p.x;
    drag.py = p.y;
    follow();
    endDrag(true);
  }

  function onPointerCancel(ev: PointerEvent) {
    if (!drag || ev.pointerId !== drag.pointerId) return;
    endDrag(false);
  }

  function cancelDrag() {
    if (drag) endDrag(false);
  }

  const inBox = (b: Box, x: number, y: number) => x > b.x - 6 && x < b.x + b.width + 6 && y > b.y - 6 && y < b.y + b.height + 6;
  /** V8 (#74): what the room has already said about a wrong drop in this play. */
  const said = new Set<string>();
  /** V8: words that fit the drop: into the basket, near a tip's place, or (once) anywhere else. */
  function sayWrongDrop(it: Item, inBasket: boolean, x: number, y: number) {
    const tip = guide.tip;
    if (tip?.thing === it.def.id) {
      // "Almost" only in the light, or a finger's width outside it; further away the light says enough
      const a = areaOf(it.def.id, placeOf(it));
      if (tip.level === 1 && Math.hypot(x - a.cx, y - a.cy) <= a.r * 0.86 + 36) setTipText([GUIDE_TEXT.almost]);
      return;
    }
    const text = inBasket && !it.def.decoy ? GUIDE_TEXT.hasOwnSpot : plan.basket ? GUIDE_TEXT.notItsSpot(basketWord) : null;
    if (!text || said.has(text)) return;
    said.add(text);
    hideBasketRing();
    if (!inBasket && plan.basket) {
      basketRing = spotRingG(wholeBasket(plan.basket));
      ringFx.append(basketRing);
      basketTimer = window.setTimeout(hideBasketRing, GUIDE.basketTextMs);
    }
    showToast(text, GUIDE.basketTextMs + 500, 'basket');
  }

  function endDrag(allowSnap: boolean) {
    if (!drag) return;
    const { item: it, pointerId, raf, gx, gy, px, py, land } = drag;
    const ref = dropRef(it);
    const reach = dropReach(ref, touchDrop(drag));
    drag = null;
    showMark(null);
    root.classList.remove('is-holding');
    cancelAnimationFrame(raf);
    if (it.el.hasPointerCapture(pointerId)) it.el.releasePointerCapture(pointerId);
    for (const s of spots) s.ghost?.classList.remove('is-active');
    const spot = allowSnap ? land.spot : null;
    if (spot) {
      snapTo(it, spot);
      guide.correctDrop(it.def.id);
      coachTracker.progress();
      return;
    }
    if (allowSnap && isWrongDrop({ x: gx, y: gy }, { x: px, y: py }, false)) {
      if (isWrongSpot({ x: gx, y: gy }, { x: px, y: py }, land, it, spots)) opts.race?.onWrongSpot({ x: rootLeft + offX + px * scale, y: rootTop + offY + py * scale });
      const near = wrongSpotNear(plan.matching, ref, it, spots, reach);
      if (near) shakeSpot(near.box);
      // N2 and B1 (guide.md 3.1): the first wrong drop of any thing (normal) rings the basket with its text
      const first = guide.wrongDrop(it.def.id).first;
      // in the basket: the marker lay on it, or the thing or the finger is over it
      const body = plan.basket && wholeBasket(plan.basket);
      const inBasket = !!body && (!!land.mark?.slots || inBox(body, it.x, it.y) || inBox(body, px, py));
      if (newUi() && MODE === 'normal') sayWrongDrop(it, inBasket, it.x, it.y);
      else if (newUi() && MODE === 'easy' && !guide.tip && !said.has('outline')) {
        said.add('outline');
        showToast(GUIDE_TEXT.notItsOutline, GUIDE.basketTextMs, 'basket');
      } else if (first && MODE === 'normal' && plan.basket) {
        hideBasketRing();
        basketRing = spotRingG(plan.basket);
        ringFx.append(basketRing);
        basketTimer = window.setTimeout(hideBasketRing, GUIDE.basketTextMs);
        showToast(GUIDE_TEXT.basket(basketWord), GUIDE.basketTextMs, 'basket');
      }
    }
    glideBack(it);
    // the tip's thing put down anywhere but its spot: its gold ring and hole come back where it lies
    if (guide.tip?.thing === it.def.id) {
      setTipHeld(false);
      relayoutGuide();
    }
  }

  function snapTo(it: Item, spot: Spot) {
    stopAnimations(it);
    const from = frame(it);
    const lift = it.scale;
    const at = placeBox(spot); // a basket slot (first free, in slots[] order) or the spot itself
    spot.filled++;
    it.spot = spot;
    if (!isFree(spot)) spot.ghost?.classList.add('is-filled');
    // Placed in the basket: behind its front half. Every other placed item is above the front layer.
    setLayer(it, it.def.target.layer === 'back');
    const c = centre(at);
    it.x = c.x;
    it.y = c.y;
    it.rot = 0;
    it.scale = 1;
    write(it);
    setState(it, 'placed');
    it.el.setAttribute('aria-label', `${nameOf(it.def.id)}, ${it.def.decoy ? `in ${basketWord}` : 'op de juiste plek'}`);
    syncLit();

    const glide = ms('--dur-snap', 200);
    const settle = ms('--dur-settle', 280);
    const total = glide + settle;
    const to = frame(it);
    const easeOut = ease('--ease-out', 'ease-out');
    const keys: Keyframe[] =
      settle > 0
        ? [
            { ...from, scale: String(lift), easing: easeOut },
            { ...to, scale: String(lift), offset: glide / total, easing: 'ease-in-out' },
            { ...to, scale: '0.94', offset: (glide + settle * 0.35) / total, easing: 'ease-in-out' },
            { ...to, scale: '1.04', offset: (glide + settle * 0.7) / total, easing: 'ease-in-out' },
            { ...to, scale: '1' },
          ]
        : [{ ...from, easing: easeOut }, to];
    it.el.animate(keys, { duration: total });

    // style guide 13.1: commit and brighten now; counter, bump and sparkles once the item is in (glide);
    // the unlock (or, for the present, the finale) after the settle.
    updateProgress();
    later(glide, () => {
      updateCounter(true);
      sparkles(at);
    });
    if (it.def.locked) {
      finish(glide, total);
    } else if (othersDone()) {
      if (opts.race) finishRace();
      else later(total, unlockPresent);
    }
  }

  function finishRace() {
    opts.race?.onDone();
    guide.done();
    closeHelp({ rings: 'drop' });
    removeRings(false);
    hideBasketRing();
  }

  function glideBack(it: Item) {
    stopAnimations(it);
    const from = frame(it);
    const c = startCentre(it.play);
    it.x = c.x;
    it.y = c.y;
    it.rot = it.play.start.rotation;
    it.scale = 1;
    write(it);
    setState(it, 'moving');
    const dur = ms('--dur-return', 360);
    const to = frame(it);
    const keys: Keyframe[] = [{ ...from, easing: ease('--ease-in-out', 'ease-in-out') }, { ...to }];
    let total = dur;
    if (!reducedMotion.matches) {
      // small wobble at the end: ±4°, two swings
      const w = 240;
      total = dur + w;
      const r = it.rot;
      keys[1] = { ...to, offset: dur / total };
      keys.push(
        { ...to, rotate: `${r + 4}deg`, offset: (dur + w * 0.25) / total },
        { ...to, rotate: `${r - 4}deg`, offset: (dur + w * 0.5) / total },
        { ...to, rotate: `${r + 2}deg`, offset: (dur + w * 0.75) / total },
        { ...to },
      );
    }
    const a = it.el.animate(keys, { duration: total });
    const seq = it.seq;
    const back = () => {
      if (it.seq !== seq || it.state !== 'moving') return;
      setState(it, it.def.locked && !othersDone() ? 'locked' : 'loose');
    };
    a.onfinish = back;
    a.oncancel = back;
  }

  function wobble(it: Item, deg: number, swings: number, dur: number) {
    if (reducedMotion.matches) return;
    const r = it.rot;
    const keys: Keyframe[] = [{ rotate: `${r}deg` }];
    for (let i = 0; i < swings; i++) {
      const amp = deg * (1 - i / (swings + 1));
      keys.push({ rotate: `${r + amp}deg` }, { rotate: `${r - amp}deg` });
    }
    keys.push({ rotate: `${r}deg` });
    it.el.animate(keys, { duration: dur, easing: 'ease-in-out' });
    if (it === present) kickTag();
  }

  function unlockPresent() {
    for (const it of items) {
      if (it.def.locked && it.state === 'locked') {
        setState(it, 'loose');
        it.el.classList.remove('is-locked');
        it.el.setAttribute('aria-label', `${nameOf(it.def.id)} mag nu ${scene.config.presentPlace}`);
        if (!reducedMotion.matches) {
          const b = it.play.start;
          sparkles({ x: b.x, y: b.y, width: it.def.width, height: it.def.height });
        }
        ownSpot(it)?.ghost?.classList.add('is-calling');
      }
    }
    showToast(BOX.mayNow(scene.config.presentPlace), 3000, 'event');
  }

  /**
   * The present landed (style guide 13.3): counter "All tidy!" and the finale glow at `glide`
   * (200 ms), the tag swing at `settled` (480 ms), the bubble and the sway 200 ms later (680 ms).
   */
  function finish(glide: number, settled: number) {
    // F18: all tidy: the chip goes, the nudge stops, any tip ends (a restart starts it again)
    guide.done();
    closeCoach();
    closeHelp({ rings: 'drop' });
    removeRings(false);
    hideBasketRing();
    for (const s of spots) s.ghost?.classList.remove('is-calling');
    later(glide, () => {
      const peak = reducedMotion.matches ? 0.35 : 0.6;
      finaleGlow.animate([{ opacity: 0 }, { opacity: peak, offset: reducedMotion.matches ? 0.5 : 0.35 }, { opacity: 0 }], {
        duration: ms('--dur-finale', 900),
        easing: ease('--ease-in-out', 'ease-in-out'),
      });
    });
    later(settled, swingTag);
    later(settled + 200, offerPresent);
  }

  function offerPresent() {
    openable = true;
    root.classList.add('is-done');
    if (present) {
      present.el.classList.add('is-openable');
      present.el.setAttribute('role', 'button');
      present.el.setAttribute('tabindex', '0');
      present.el.setAttribute('aria-label', BOX.open);
    }
    showBubble('Tik om te openen');
  }

  /** F26: a new room that is as the player left it: all tidy and the present open. Nothing moves. */
  function showTidied() {
    for (const it of [...items.filter((i) => i !== present), ...(present ? [present] : [])]) {
      const spot = spots.find((s) => isFree(s) && accepts(plan.matching, { key: it.play.key, group: it.def.group }, s));
      if (!spot) continue;
      it.el.classList.remove('is-locked');
      snapTo(it, spot);
      stopAnimations(it);
    }
    clearTimers();
    updateCounter();
    offerPresent();
    showOpened();
  }

  function showBubble(text: string) {
    bubble.textContent = text;
    bubble.hidden = true; // re-showing restarts its pop-in animation
    void bubble.offsetWidth;
    bubble.hidden = false;
    placeBubble();
  }

  /** The present's art, closed or open (rendered: both images are there, the class picks one). */
  function drawPresent(path: string) {
    if (pics) {
      present?.el.classList.toggle('is-open', opened);
      return;
    }
    const box = present?.el.querySelector('.art');
    box?.querySelector('.art-svg')?.remove();
    box?.insertAdjacentHTML('afterbegin', svg(itemArt(path), 'class="art-svg"'));
  }

  /** The room after the reveal (reveal.md section 5): open present, tag swings, "Bekijk je cadeautje". */
  function showOpened() {
    if (present && !opened) {
      opened = true;
      drawPresent(scene.config.openArt);
      present.el.setAttribute('aria-label', BOX.see);
    }
    showBubble(BOX.see);
    swingTag();
    bubble.focus({ preventScroll: true });
  }

  function closePresentArt() {
    if (!present || !opened) return;
    opened = false;
    drawPresent(present.def.art);
  }

  function reveal() {
    if (!openable) return;
    root.dispatchEvent(new CustomEvent('reveal', { bubbles: true }));
    opts.onReveal?.();
  }

  // ---------- restart (two taps) ----------
  let armTimer = 0;
  let armedAt = 0;
  function disarmRestart() {
    window.clearTimeout(armTimer);
    restartBtn.classList.remove('is-armed');
    restartBtn.setAttribute('aria-label', opts.race ? 'Opnieuw beginnen of stoppen' : 'Opnieuw beginnen');
  }
  // V8 (#74): a press on anything else takes the question back, so the red knob and its toast always go together
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (!newUi() || !restartBtn.classList.contains('is-armed') || restartBtn.contains(ev.target as Node | null)) return;
      disarmRestart();
      if (toastKind === 'restart') hideToast();
    },
    { capture: true, signal },
  );
  restartBtn.addEventListener('click', () => {
    if (opts.race) return opts.race.onStop();
    if (restartBtn.classList.contains('is-armed')) {
      if (performance.now() - armedAt < ARM_GUARD) return; // a double tap is one tap: the question must be read first
      disarmRestart();
      hideToast();
      restart();
      return;
    }
    armedAt = performance.now();
    restartBtn.classList.add('is-armed');
    restartBtn.setAttribute('aria-label', 'Tik nog eens om te herbeginnen');
    showToast('Tik nog eens om te herbeginnen', 3000, 'restart');
    armTimer = window.setTimeout(disarmRestart, 3000);
  }, { signal });

  function restart() {
    cancelDrag();
    clearTimers();
    openable = false;
    closePresentArt();
    tagShape.classList.remove('is-swing');
    for (const a of finaleGlow.getAnimations()) a.cancel();
    root.classList.remove('is-done');
    bubble.hidden = true;
    bubble.textContent = 'Tik om te openen';
    resetGuide();
    hideToast();
    for (const s of spots) {
      s.filled = 0;
      s.ghost?.classList.remove('is-filled', 'is-active', 'is-calling');
    }
    for (const it of items) {
      it.spot = null;
      // back-layer starts go behind the furniture again; decoys leave the basket layer
      setLayer(it, it.play.back);
      it.el.classList.remove('is-openable');
      it.el.setAttribute('role', 'img');
      it.el.removeAttribute('tabindex');
      it.el.setAttribute('aria-label', it.def.locked ? BOX.locked : nameOf(it.def.id));
      if (it.def.locked) it.el.classList.add('is-locked');
      const moved = it.state === 'placed' || it.state === 'moving';
      if (moved) glideBack(it);
      else {
        stopAnimations(it);
        const c = startCentre(it.play);
        Object.assign(it, { x: c.x, y: c.y, rot: it.play.start.rotation, scale: 1 });
        write(it);
      }
      // glideBack leaves the item 'moving' until it lands; then it becomes loose/locked
      if (!moved) setState(it, it.def.locked ? 'locked' : 'loose');
    }
    updateHud();
    syncLit();
    kickTag();
    begun = false;
    if (!opts.intro) begin(); // else the start card comes back; its button calls begin() again
    opts.onRestart?.();
  }

  // ---------- events ----------
  for (const it of items) {
    it.el.addEventListener('pointermove', onPointerMove, { signal });
    it.el.addEventListener('pointerup', onPointerUp, { signal });
    it.el.addEventListener('pointercancel', onPointerCancel, { signal });
    it.el.addEventListener(
      'lostpointercapture',
      (ev) => {
        if (drag && ev.pointerId === drag.pointerId) endDrag(false);
      },
      { signal },
    );
    if (it.def.last) {
      // A mouse drop fires click right after pointerup; only a press that began on the opened present counts.
      it.el.addEventListener(
        'click',
        () => {
          if (pressOnOpenable) reveal();
          pressOnOpenable = false;
        },
        { signal },
      );
      it.el.addEventListener(
        'keydown',
        (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            reveal();
          }
        },
        { signal },
      );
    }
  }
  bubble.addEventListener('click', reveal, { signal });
  // F12: every press in the room picks its item here (section 6), and sets or clears pressOnOpenable.
  root.addEventListener('pointerdown', onGuidePointerDown, { capture: true, signal });
  root.addEventListener('pointerdown', onRoomPointerDown, { capture: true, signal });

  // iOS / Android: no scroll, pinch, callout or selection while playing.
  const noDefault = (ev: Event) => {
    if (ev.cancelable) ev.preventDefault();
  };
  // Only the reveal card scrolls by touch: its message, or on a small screen the whole card.
  const noScroll = (ev: Event) => {
    if ((ev.target as Element | null)?.closest?.('.message-scroll, .reveal-layer.is-tall')) return;
    noDefault(ev);
  };
  root.addEventListener('touchmove', noScroll, { passive: false, signal });
  root.addEventListener('contextmenu', noDefault, { signal });
  root.addEventListener('selectstart', noDefault, { signal });
  root.addEventListener('dragstart', noDefault, { signal });
  document.addEventListener('gesturestart', noDefault, { passive: false, signal });
  document.addEventListener('gesturechange', noDefault, { passive: false, signal });
  window.addEventListener('blur', cancelDrag, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) cancelDrag();
      // F18: the idle clock restarts when the page becomes visible again
      syncGuidePause();
    },
    { signal },
  );

  // ---------- start ----------
  for (const it of items) {
    if (it.def.locked) {
      it.el.classList.add('is-locked');
      it.el.setAttribute('aria-label', BOX.locked);
      setState(it, 'locked');
    } else setState(it, 'loose');
    write(it);
  }
  layout();
  updateHud();
  syncLit();
  // fonts change the tag's width: place it again once they are in
  void document.fonts?.ready.then(() => {
    if (!signal.aborted) syncTag();
  });
  let begun = false;
  /** A thing was pressed in this play: the start rings (still pending) never show then. */
  let playGrabbed = false;
  /**
   * After "Start tidying" (guide.md 3.1): the rings pop on every thing to tidy (+200 ms). First play on this
   * device in this mode: the coach panel follows (+300 ms) and the idle clock starts when it closes. Later
   * plays: no coach, the rings fade after 4 s (or at the first grab), the idle clock starts now.
   */
  function begin() {
    if (begun) return;
    begun = true;
    playGrabbed = false;
    const first = coachMemory.shouldShow(COACH_KEY);
    later(GUIDE.ringsInMs, () => {
      if (playGrabbed || drag || (first && newUi())) return; // the new UI's coach shows one example instead (showExample)
      showRings();
      if (!first) releaseRings(GUIDE.startRingsMs);
    });
    if (first) coachTimer = window.setTimeout(() => showCoach(true), GUIDE.coachInMs);
    else guide.begin();
    syncGuidePause();
  }
  if (!opts.intro) begin();

  function destroy() {
    cancelDrag();
    resetGuide();
    guide.destroy();
    coachTracker.destroy();
    window.clearTimeout(ringsTimer);
    ac.abort();
    ro.disconnect();
    window.clearTimeout(toastTimer);
    window.clearTimeout(armTimer);
    clearTimers();
    cancelAnimationFrame(tagRaf);
    cancelAnimationFrame(relayoutRaf);
    for (const it of items) stopAnimations(it);
    root.innerHTML = '';
    root.classList.remove('game', 'is-done', 'is-rendered');
    root.style.background = '';
  }

  function presentBox(): ScreenBox {
    const t = present?.def.target ?? { x: 0, y: 0, width: 0, height: 0 };
    return { x: offX + t.x * scale, y: offY + t.y * scale, width: t.width * scale, height: t.height * scale };
  }

  function setInert(on: boolean) {
    for (const e of [backStage, stage, hud, bubble]) e.inert = on;
  }

  return {
    restart,
    begin,
    destroy,
    total: TOTAL,
    presentBox,
    parts: { hud, bubble, present: present?.el ?? bubble, tag },
    setInert,
    showOpened,
    showTidied,
    focusBubble: () => bubble.focus({ preventScroll: true }),
    toast: (text, holdMs) => showToast(text, holdMs, 'music'),
  };
}
