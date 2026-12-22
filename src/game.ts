// F4: room scene and drag-and-snap.
// The scene lives in a fixed design space (room units, from the scene's targets.json; 390 x 844
// for the living room). One "stage" element is scaled to contain-fit the viewport, so every
// position, target and snap radius stays in room units at any phone size. HUD, toast and bubble
// are in CSS px. F11: the room, its items and their texts come from the scene (src/scenes.ts).
//
// F12 (docs/design/difficulty.md): the level's rules come from src/rules.ts (levelPlan): normal matches by
// key (one spot per item) with no ghosts, a stuck-help hint ring and decoys that go in a basket; easy is
// v1 (group matching, ghosts) with the other items drawn as fixed decor. Layers, bottom to top: room, dim,
// lit, ghosts, back items, front furniture, easy decor, hint ring, items, name tags, sparkles, HUD.
import { art, svg } from './assets.ts';
import { artFor, planFor, sceneFor, type Box, type ItemDef, type Scene } from './scenes.ts';
import {
  accepts,
  centre,
  createStuckHelp,
  createWrongDrops,
  findSpot,
  frontOccluders,
  isFree,
  isWrongDrop,
  pickAt,
  placeBox,
  spotsFor,
  wrongSpotNear,
  type HitCandidate,
  type LevelPlan,
  type PlayDef,
  type SpotState,
} from './rules.ts';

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
  /** Item centre minus pointer, in room units; eases from the grab point to the float offset. */
  ox: number;
  oy: number;
  ox0: number;
  oy0: number;
  ox1: number;
  oy1: number;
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
  /** Called when the finished present (or its bubble) is tapped: F7 opens the reveal. */
  onReveal?: () => void;
  /** F5: text of the name tag on the big present (first name, see roomTagText). Default "For you". */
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
  /** After the reveal closes: the present is drawn open, its tag swings, the bubble says "See your present" and gets focus. */
  showOpened(): void;
  /** After an error card closes: the present stays closed, the "Tap to open" bubble gets focus. */
  focusBubble(): void;
  /** F15: a toast in the room ("♪ Now playing"). */
  toast(text: string, holdMs: number): void;
}

/** F5 room tag: the first name only (split on the first space), at most 10 characters, else 9 and "…". */
export function roomTagText(name: string): string {
  const first = name.trim().split(/\s+/u)[0] ?? '';
  if (!first) return 'For you';
  const chars = [...first];
  return chars.length > 10 ? `${chars.slice(0, 9).join('')}…` : first;
}

const TAP_MIN = 44; // CSS px, minimum hit box
const FINGER_LIFT = 24; // CSS px, item centre floats above the finger
/** Room tag eyelet on the present, in item units (under the left bow loop), and its inset from the tag's right end (CSS px). */
const TAG_AT = { x: 12, y: 18 };
const TAG_EYE = 9;
const LOCKED_LABEL = 'Big present, locked until everything else is tidied';

const startCentre = (p: PlayDef) => ({ x: p.start.x + p.def.width / 2, y: p.start.y + p.def.height / 2 });
/** Hint ring (difficulty.md section 3): 3 pulses over 2.4 s, then a 200 ms fade. */
const RING_PULSE_MS = 800;
const RING_PULSES = 3;
const RING_FADE_MS = 200;
// One line (designer, PR 36). Game toasts show at the top, under the HUD (.toast--top).
const TOAST_START_KEY = 'Every thing has its own spot.';
const TOAST_START_GROUP = 'Put everything back where it belongs';
const TOAST_DECOY = 'Things without a spot go in the basket';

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
  const css = () => getComputedStyle(document.documentElement);
  const ms = (name: string, fallback: number) => {
    const v = css().getPropertyValue(name).trim();
    const n = parseFloat(v);
    if (Number.isNaN(n)) return fallback;
    return v.endsWith('ms') ? n : v.endsWith('s') ? n * 1000 : n;
  };
  const ease = (name: string, fallback: string) => css().getPropertyValue(name).trim() || fallback;
  const num = (name: string, fallback: number) => {
    const n = parseFloat(css().getPropertyValue(name));
    return Number.isNaN(n) ? fallback : n;
  };

  // ---------- scene (F11) ----------
  const scene = opts.scene ?? sceneFor(undefined);
  const ROOM_W = scene.layout.viewBox[2];
  const ROOM_H = scene.layout.viewBox[3];
  const ALL_DEFS = scene.layout.items;
  const LABELS = scene.config.labels;
  /** Finale glow centre, in room units. */
  const GLOW = scene.config.glow;
  const itemArt = (path: string) => artFor(scene, path);

  const plan = opts.plan ?? planFor(scene, 'normal');
  const PLAYS = plan.items;
  const DEFS = PLAYS.map((p) => p.def);
  const TOTAL = DEFS.length;
  const startToast = plan.matching === 'key' ? TOAST_START_KEY : TOAST_START_GROUP;
  const OCCLUDERS = frontOccluders(scene.layout);

  const ac = new AbortController();
  const signal = ac.signal;

  // ---------- DOM ----------
  root.classList.add('game');
  root.innerHTML = '';

  // Two stages share the same transform: the room below, everything else above. The dusk
  // overlay sits between them as a viewport-sized layer (not a huge layer inside the scaled stage).
  const backStage = el('div', 'stage');
  const stage = el('div', 'stage');
  const roomLayer = el('div', 'room', svg(scene.room, 'class="room-svg" preserveAspectRatio="xMidYMid meet"'));
  roomLayer.setAttribute('role', 'img');
  roomLayer.setAttribute('aria-label', scene.config.roomLabel);
  const dim = el('div', 'dim');
  const lit = el('div', 'lit', svg(scene.roomLit, 'class="room-svg"'));
  const ghostLayer = el('div', 'ghosts');
  // F12: back items, the front furniture (dimmed by a black copy of itself on top, see style.css), easy decor and the
  // hint ring (both above the furniture, as in design/difficulty-preview.html, so the teddy on the armchair
  // and a ring around the armchair seat stay visible), then the items.
  const backLayer = el('div', 'items items--back');
  // F16: the shade is the same art again, drawn black (style.css); no CSS filter on the furniture.
  const frontLayer = el(
    'div',
    'front',
    scene.roomFront ? svg(scene.roomFront, 'class="room-svg"') + svg(scene.roomFront, 'class="room-svg front-shade"') : '',
  );
  const decorLayer = el('div', 'decor');
  const ringLayer = el('div', 'rings');
  const itemLayer = el('div', 'items');
  const fxLayer = el('div', 'fx');
  // F5: name tags live above every item (the dragged item goes above them), in CSS px (counter-scaled).
  const tagLayer = el('div', 'tags');
  const tag = el('div', 'room-tag');
  tag.setAttribute('aria-hidden', 'true');
  const tagText = el('span', 'name-tag-text');
  tagText.textContent = opts.tagName ?? 'For you';
  const tagBody = el('span', 'name-tag-body');
  tagBody.append(tagText);
  const tagShape = el('span', 'name-tag name-tag--room');
  tagShape.append(tagBody);
  tag.append(tagShape);
  tagLayer.append(tag);
  backStage.append(roomLayer);
  stage.append(lit, ghostLayer, backLayer, frontLayer, decorLayer, ringLayer, itemLayer, tagLayer, fxLayer);
  // F5 finale: one warm glow pulse over the tree when the present lands (above the room, under the HUD).
  const finaleGlow = el('div', 'finale-glow');
  finaleGlow.setAttribute('aria-hidden', 'true');

  const hud = el('header', 'hud');
  const restartBtn = el('button', 'icon-btn restart', svg(art.iconRestart, 'width="24" height="24"'));
  restartBtn.type = 'button';
  restartBtn.setAttribute('aria-label', 'Start over');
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

  // every game toast at the top, under the HUD (room y 0 to 112 is decor only in every scene)
  const toast = el('p', 'toast toast--top');
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  const bubble = el('button', 'bubble', 'Tap to open');
  bubble.type = 'button';
  bubble.hidden = true;

  const turnNote = el(
    'div',
    'turn-layer',
    `<div class="turn-note">${svg(art.iconPhone, 'width="32" height="32"')}<span>Turn your phone upright</span></div>`,
  );

  root.append(backStage, dim, stage, finaleGlow, hud, bubble, toast, turnNote);

  // ---------- spots, decor and items ----------
  const spots: Spot[] = spotsFor(plan).map((s) => {
    const d = PLAYS.find((p) => !p.def.decoy && p.def.target.spot === s.id)?.def;
    let ghost: HTMLElement | null = null;
    if (plan.ghosts && d?.ghost) {
      ghost = el('div', 'ghost', svg(itemArt(d.ghost), 'preserveAspectRatio="none"'));
      ghost.dataset.spot = s.id;
      Object.assign(ghost.style, {
        left: `${s.box.x}px`,
        top: `${s.box.y}px`,
        width: `${s.box.width}px`,
        height: `${s.box.height}px`,
      });
      ghostLayer.append(ghost);
    }
    return { ...s, ghost };
  });
  /** The spot that takes an item under this level's matching (key: its own spot; group: the first of its group). */
  const ownSpot = (it: Item) => spots.find((s) => accepts(plan.matching, { key: it.play.key, group: it.def.group }, s)) ?? null;
  const freeSpotFor = (it: Item) => spots.find((s) => isFree(s) && accepts(plan.matching, { key: it.play.key, group: it.def.group }, s)) ?? null;

  // Easy: the items the mode leaves out are drawn placed, as fixed decor (not counted, no pointer events).
  for (const d of plan.decor) {
    const e = el('div', 'decor-item', svg(itemArt(d.art), 'class="art-svg"'));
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
    e.setAttribute('aria-label', LABELS[d.id] ?? d.id);
    const box = el('div', 'art');
    box.style.width = `${d.width}px`;
    box.style.height = `${d.height}px`;
    box.innerHTML = svg(itemArt(d.art), 'class="art-svg"');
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
  function syncLit() {
    for (const it of items) {
      const id = it.def.target.lit;
      if (id) lit.querySelector<SVGElement>(`[id="${id}"]`)?.setAttribute('display', it.state === 'placed' ? 'inline' : 'none');
    }
    for (const d of plan.decor) {
      if (d.target.lit) lit.querySelector<SVGElement>(`[id="${d.target.lit}"]`)?.setAttribute('display', 'inline');
    }
  }
  // Groups of items that are neither in this level nor decor stay hidden.
  for (const d of ALL_DEFS) {
    if (d.target.lit && !DEFS.includes(d) && !plan.decor.includes(d)) lit.querySelector<SVGElement>(`[id="${d.target.lit}"]`)?.setAttribute('display', 'none');
  }

  // ---------- layout: contain-fit the 390 x 844 stage ----------
  let scale = 1;
  let offX = 0;
  let offY = 0;
  let rootLeft = 0;
  let rootTop = 0;

  function layout() {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (!w || !h) return;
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
    root.style.setProperty('--progress', String(n / TOTAL));
    (counterBar.firstElementChild as HTMLElement).style.width = `${(n / TOTAL) * 100}%`;
    restartBtn.disabled = n === 0;
    if (n === 0) disarmRestart();
  }

  /** Counter text and its label: after the item has glided in (13.1, t = 200 ms). */
  function updateCounter(bump = false) {
    const n = placedCount();
    const all = n === TOTAL;
    counter.classList.toggle('is-done', all);
    counterIcon.innerHTML = svg(all ? art.iconCheck : art.iconGift, 'width="24" height="24"');
    counterText.innerHTML = all ? 'All tidy!' : `<b>${n}</b>&thinsp;/&thinsp;${TOTAL}`;
    counterSr.textContent = all ? 'All tidy! Tap the present to open it.' : `${n} of ${TOTAL} tidied`;
    if (all && bump && !reducedMotion.matches) {
      counterRow.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: ease('--ease-out', 'ease-out') });
    }
    if (bump && !reducedMotion.matches) {
      counter.animate([{ scale: 1 }, { scale: 1.12, offset: 0.4 }, { scale: 1 }], {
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

  // ---------- toast ----------
  let toastTimer = 0;
  function showToast(text: string, holdMs: number) {
    window.clearTimeout(toastTimer);
    toast.textContent = text;
    toast.classList.add('is-shown');
    toastTimer = window.setTimeout(hideToast, holdMs);
  }
  function hideToast() {
    window.clearTimeout(toastTimer);
    toast.classList.remove('is-shown');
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

  // ---------- F12: hint ring (difficulty.md sections 3 and 7) ----------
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
  let ring: HTMLElement | null = null;
  function hideRing() {
    ring?.remove();
    ring = null;
  }
  /** Shows the ring around a box: 3 pulses then a fade ("pulse"), or pulsing until hideRing ("hold"). */
  function showRing(b: Box, how: 'pulse' | 'hold') {
    hideRing();
    const r = ringEl(b, 'hint-ring');
    ring = r;
    ringLayer.append(r);
    const pulses = how === 'hold' ? Infinity : RING_PULSES;
    if (reducedMotion.matches) {
      // static ring for the pulses' length, no fade
      if (how === 'pulse') later(RING_PULSE_MS * RING_PULSES, () => ring === r && hideRing());
      return;
    }
    r.animate([{ scale: 0.94 }, { scale: 1.04 }, { scale: 0.94 }], { duration: RING_PULSE_MS, iterations: pulses, easing: 'ease-in-out' });
    if (how === 'pulse') {
      const fade = r.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: RING_FADE_MS,
        delay: RING_PULSE_MS * RING_PULSES,
        fill: 'forwards',
      });
      fade.onfinish = () => ring === r && hideRing();
    }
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

  // ---------- F12: stuck help and wrong drops (normal) ----------
  const wrongDrops = createWrongDrops(plan.help?.wrongDropsForRing ?? 0);
  /** The basket toast shows once per play. */
  let decoyToastShown = false;
  const help = plan.help
    ? createStuckHelp(plan.help, {
        scheduler: { set: (fn, delay) => window.setTimeout(fn, delay), clear: (t) => window.clearTimeout(t as number) },
        dragging: () => drag !== null,
        eligible: (id) => {
          const it = items.find((i) => i.def.id === id);
          return !!it && it.state === 'loose' && !it.def.locked && !!freeSpotFor(it);
        },
        show: (id) => {
          const it = items.find((i) => i.def.id === id);
          if (!it) return;
          wobble(it, 6, 3, 300);
          showRing(it.def.target, 'pulse');
        },
      })
    : null;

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
    hideToast();
    disarmRestart();
    if (it.state === 'locked') {
      wobble(it, 6, 3, 300);
      showToast('Save the big present for last', 2500);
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
    const lift = ev.pointerType === 'mouse' ? 0 : FINGER_LIFT / scale;
    const dur = ms('--dur-lift', 140);
    const instant = dur === 0;
    drag = {
      item: it,
      pointerId: ev.pointerId,
      px: p.x,
      py: p.y,
      ox: it.x - p.x,
      oy: it.y - p.y,
      ox0: it.x - p.x,
      oy0: it.y - p.y,
      // mouse keeps its grab point; a finger gets the item centred 24 px above it
      ox1: ev.pointerType === 'mouse' ? it.x - p.x : 0,
      oy1: ev.pointerType === 'mouse' ? it.y - p.y : -lift,
      t0: performance.now(),
      dur,
      raf: 0,
      gx: p.x,
      gy: p.y,
    };
    setState(it, 'dragging');
    // Easy: the ghosts that take this item light up. Normal: no ghost; the ring only after repeated wrong drops.
    for (const s of spots) s.ghost?.classList.toggle('is-active', isFree(s) && accepts(plan.matching, { key: it.play.key, group: it.def.group }, s));
    hideRing();
    if (help && wrongDrops.ringOnLift(it.def.id)) showRing(it.def.target, 'hold');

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
      drag.ox = drag.ox1;
      drag.oy = drag.oy1;
      follow();
    }
  }

  function liftStep(now: number) {
    if (!drag) return;
    const t = Math.min(1, Math.max(0, (now - drag.t0) / drag.dur));
    const e = 1 - Math.pow(1 - t, 3);
    drag.ox = drag.ox0 + (drag.ox1 - drag.ox0) * e;
    drag.oy = drag.oy0 + (drag.oy1 - drag.oy0) * e;
    follow();
    drag.raf = t < 1 ? requestAnimationFrame(liftStep) : 0;
  }

  function follow() {
    if (!drag) return;
    const it = drag.item;
    it.x = drag.px + drag.ox;
    it.y = drag.py + drag.oy;
    it.el.style.translate = `${it.x}px ${it.y}px`;
    if (it === present) kickTag();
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

  function endDrag(allowSnap: boolean) {
    if (!drag) return;
    const { item: it, pointerId, raf, gx, gy, px, py } = drag;
    drag = null;
    cancelAnimationFrame(raf);
    if (it.el.hasPointerCapture(pointerId)) it.el.releasePointerCapture(pointerId);
    for (const s of spots) s.ghost?.classList.remove('is-active');
    hideRing();
    const ref = { key: it.play.key, group: it.def.group, snapRadius: it.play.snapRadius };
    const spot = allowSnap ? (findSpot(plan.matching, ref, it, spots) as Spot | null) : null;
    if (spot) {
      snapTo(it, spot);
      help?.correctDrop();
      return;
    }
    if (allowSnap && isWrongDrop({ x: gx, y: gy }, { x: px, y: py }, false)) {
      wrongDrops.record(it.def.id);
      const near = wrongSpotNear(plan.matching, ref, it, spots);
      if (near) shakeSpot(near.box);
      if (it.def.decoy && !decoyToastShown) {
        decoyToastShown = true;
        showToast(TOAST_DECOY, 3000);
      }
    }
    glideBack(it);
    help?.dragEnded();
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
    it.el.setAttribute('aria-label', `${LABELS[it.def.id] ?? it.def.id}, ${it.def.decoy ? 'in the basket' : 'in place'}`);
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
      later(total, unlockPresent);
    }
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
        it.el.setAttribute('aria-label', `${LABELS[it.def.id] ?? it.def.id}, ready to go ${scene.config.presentPlace}`);
        if (!reducedMotion.matches) {
          const b = it.play.start;
          sparkles({ x: b.x, y: b.y, width: it.def.width, height: it.def.height });
        }
        ownSpot(it)?.ghost?.classList.add('is-calling');
      }
    }
    showToast(`The big present goes ${scene.config.presentPlace}`, 3000);
  }

  /**
   * The present landed (style guide 13.3): counter "All tidy!" and the finale glow at `glide`
   * (200 ms), the tag swing at `settled` (480 ms), the bubble and the sway 200 ms later (680 ms).
   */
  function finish(glide: number, settled: number) {
    help?.stop(); // all tidy: nothing left to hint (a restart starts it again)
    for (const s of spots) s.ghost?.classList.remove('is-calling');
    later(glide, () => {
      const peak = reducedMotion.matches ? 0.35 : 0.6;
      finaleGlow.animate([{ opacity: 0 }, { opacity: peak, offset: reducedMotion.matches ? 0.5 : 0.35 }, { opacity: 0 }], {
        duration: ms('--dur-finale', 900),
        easing: ease('--ease-in-out', 'ease-in-out'),
      });
    });
    later(settled, swingTag);
    later(settled + 200, () => {
      openable = true;
      root.classList.add('is-done');
      if (present) {
        present.el.classList.add('is-openable');
        present.el.setAttribute('role', 'button');
        present.el.setAttribute('tabindex', '0');
        present.el.setAttribute('aria-label', 'Open your present');
      }
      showBubble('Tap to open');
    });
  }

  function showBubble(text: string) {
    bubble.textContent = text;
    bubble.hidden = true; // re-showing restarts its pop-in animation
    void bubble.offsetWidth;
    bubble.hidden = false;
    placeBubble();
  }

  /** The room after the reveal (reveal.md section 5): open present, tag swings, "See your present". */
  function showOpened() {
    if (present && !opened) {
      opened = true;
      const box = present.el.querySelector('.art');
      box?.querySelector('.art-svg')?.remove();
      box?.insertAdjacentHTML('afterbegin', svg(itemArt(scene.config.openArt), 'class="art-svg"'));
      present.el.setAttribute('aria-label', 'See your present');
    }
    showBubble('See your present');
    swingTag();
    bubble.focus({ preventScroll: true });
  }

  function closePresentArt() {
    if (!present || !opened) return;
    opened = false;
    const box = present.el.querySelector('.art');
    box?.querySelector('.art-svg')?.remove();
    box?.insertAdjacentHTML('afterbegin', svg(itemArt(present.def.art), 'class="art-svg"'));
  }

  function reveal() {
    if (!openable) return;
    root.dispatchEvent(new CustomEvent('reveal', { bubbles: true }));
    opts.onReveal?.();
  }

  // ---------- restart (two taps) ----------
  let armTimer = 0;
  function disarmRestart() {
    window.clearTimeout(armTimer);
    restartBtn.classList.remove('is-armed');
    restartBtn.setAttribute('aria-label', 'Start over');
  }
  restartBtn.addEventListener('click', () => {
    if (restartBtn.classList.contains('is-armed')) {
      disarmRestart();
      hideToast();
      restart();
      return;
    }
    restartBtn.classList.add('is-armed');
    restartBtn.setAttribute('aria-label', 'Tap again to start over');
    showToast('Tap again to start over', 3000);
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
    bubble.textContent = 'Tap to open';
    help?.stop();
    hideRing();
    wrongDrops.reset();
    decoyToastShown = false;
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
      it.el.setAttribute('aria-label', it.def.locked ? LOCKED_LABEL : (LABELS[it.def.id] ?? it.def.id));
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
    if (opts.intro) begun = false; // the start card comes back; its button calls begin() again
    else {
      showToast(startToast, 4000);
      help?.start();
    }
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
  root.addEventListener('pointerdown', onRoomPointerDown, { capture: true, signal });

  // iOS / Android: no scroll, pinch, callout or selection while playing.
  const noDefault = (ev: Event) => {
    if (ev.cancelable) ev.preventDefault();
  };
  // The reveal card's message scrolls by touch (it is the only scroller inside the game root).
  const noScroll = (ev: Event) => {
    if ((ev.target as Element | null)?.closest?.('.message-scroll')) return;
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
    },
    { signal },
  );

  // ---------- start ----------
  for (const it of items) {
    if (it.def.locked) {
      it.el.classList.add('is-locked');
      it.el.setAttribute('aria-label', LOCKED_LABEL);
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
  function begin() {
    if (begun) return;
    begun = true;
    showToast(startToast, 4000);
    help?.start();
  }
  if (!opts.intro) begin();

  function destroy() {
    cancelDrag();
    help?.stop();
    ac.abort();
    ro.disconnect();
    window.clearTimeout(toastTimer);
    window.clearTimeout(armTimer);
    clearTimers();
    cancelAnimationFrame(tagRaf);
    for (const it of items) stopAnimations(it);
    root.innerHTML = '';
    root.classList.remove('game', 'is-done');
    root.style.removeProperty('--progress');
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
    focusBubble: () => bubble.focus({ preventScroll: true }),
    toast: showToast,
  };
}
