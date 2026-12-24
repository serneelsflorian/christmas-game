// F14: the jigsaw on screen (docs/design/jigsaw.md sections 4, 6, 10; a port of the designer's
// design/jigsaw/jigsaw.js onto this engine's cut). Laid out in CSS px per phone: the HUD row (Peek,
// counter, music), the board in its frame, and a bottom tray of fixed cells that scrolls sideways.
//
// Gestures (section 6.1): pieces are touch-action: none, so the browser never takes a drag away and
// the page never scrolls. A press on a tray piece becomes, after 8 px, a lift (more than 25° from
// horizontal, or 8 px up) or a tray scroll that this script runs itself (scrollLeft follows the
// finger, then a light fling). A 350 ms hold also lifts. A swipe on the tray background is the
// browser's own pan-x. A dropped piece snaps into its own slot or glides back to its cell.
//
// Every colour, stroke, shadow and motion is a ".jig..." rule in src/style.css; sizes in ./config.ts.
//
// F18 (docs/design/guide.md 3.2): the help chip joins the counter; the first jigsaw per device and mode
// shows a three-row coach over the board's middle rows (normal: the edge slots glow) instead of the hint
// toast; the bulb opens "{n} pieces left" with a tip (tray scrolls to the piece, its cell rings, the board
// dims outside an area; then the slot) and "How to play". "Solve it for me" keeps winning its pill slot.
import { JIGSAW_LAYOUT, JIGSAW_PLAY, JIGSAW_TEXT, jigsawText } from './config.ts';
import { cutGrid, jigsawLayout, makeCut, makeRng, piecePath, snapRadius, snapsIn, tabReach, trayOrder, trayScaleFor, type CutGrid, type JigsawLayout, type Safe } from './geometry.ts';
import { createHelpPill } from './help.ts';
import type { Difficulty } from '../levelConfig.ts';
import { GUIDE, GUIDE_TEXT, coachKey } from '../guide/config.ts';
import { createGuide, type Tip } from '../guide/guide.ts';
import { createCoachTracker, type CoachMemory } from '../guide/coach.ts';
import { jigArea, trayScrollFor, type Circle } from '../guide/geometry.ts';
import { dimLayer, narrowLayer, releaseCanvases } from '../guide/spotlight.ts';
import { announce, buildBubble, buildCoach, counterGroup, panelText, placeBySlot, slip } from '../guide/dom.ts';

export interface JigsawImage {
  /** A blob: URL of the photo already cropped to the board's shape (the page CSP allows img-src blob:). */
  url: string;
  width: number;
  height: number;
  /** The original photo's short side (px): under 480 always gets the easy count. */
  sourceShort: number;
}

export interface JigsawViewOptions {
  image: JigsawImage;
  mode: Difficulty;
  /** Seed of this play's cut and tray order. */
  seed: number;
  /** Solved before on this device: "Solve it for me" shows at once. */
  solvedBefore: boolean;
  /** The music toggle for the HUD's right slot (F15), or null for a spacer. */
  musicButton: HTMLElement | null;
  /** Inline SVG markup of the HUD icons (F18: the guide's bulb, "how to play" and edge icons too). */
  icons: { peek: string; piece: string; check: string; sparkle: string; hint?: string; hintLit?: string; how?: string; edge?: string };
  /** F18: "the coach has been seen" (once per device per mode); null or absent: no guide (tests, previews). */
  coach?: CoachMemory | null;
  /** The counter said "Solved!" and the hold is over: hand over to the present. */
  onSolved: () => void;
  /** F28: a card with only christmas wishes. */
  noPresent?: boolean;
  /** Overrides JIGSAW_PLAY.helpAfterMs (tests). */
  helpAfterMs?: number;
}

export interface JigsawView {
  readonly root: HTMLElement;
  readonly frame: HTMLElement;
  readonly hud: HTMLElement;
  readonly grid: CutGrid;
  readonly total: number;
  readonly placed: number;
  readonly solved: boolean;
  layout(): JigsawLayout;
  /** The entrance (section 3.3): frame, tray, HUD, the pieces spilling from `from` (null: no spill), then the hint. */
  enter(from: { x: number; y: number } | null): void;
  /** A toast in the tray-edge pill slot (the hint, "♪ Now playing"). */
  showToast(text: string, ms: number): void;
  setPeek(on: boolean): void;
  solveForMe(): void;
  destroy(): void;
}

interface Piece {
  i: number;
  r: number;
  c: number;
  edge: boolean;
  placed: boolean;
  el: HTMLElement;
  cell: HTMLElement;
  /** Piece box in board units: the body plus `pad` on every side. */
  box: { x0: number; y0: number; w: number; h: number };
  /** Centre of the lifted piece's body (client px). */
  pos: { x: number; y: number } | null;
  flight: Animation | null;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const EO = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EIO = 'cubic-bezier(0.65, 0, 0.35, 1)';
const SPR = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
/** Board width in board units (the pieces' own coordinates). */
const BW = 1000;
let instances = 0;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}
const f = (n: number) => String(Math.round(n * 100) / 100);

/** The safe-area insets in px (the --safe-* tokens are env() values). */
export function readSafe(host: HTMLElement): Safe {
  const probe = el('div', '');
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;inset:0;padding:var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left)';
  host.append(probe);
  const cs = getComputedStyle(probe);
  const out = { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
  probe.remove();
  return out;
}

export function createJigsawView(host: HTMLElement, opts: JigsawViewOptions): JigsawView {
  const C = JIGSAW_PLAY;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** The landscape turn note (style.css) shows: the F18 idle clock pauses. */
  const landscape = window.matchMedia('(orientation: landscape) and (max-height: 500px)');
  const LIFT = reduced ? C.liftReduced : C.lift;
  const id = ++instances;
  const { image } = opts;
  const ratio = image.width / image.height;
  const BH = BW / ratio;
  const ac = new AbortController();
  const { signal } = ac;
  const timers = new Set<number>();
  const later = (ms: number, fn: () => void) => {
    const t = window.setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };

  // ---------- DOM ----------
  const root = el('div', 'jig');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', JIGSAW_TEXT.dialog);
  root.tabIndex = -1;
  // this dialog runs its own Tab trap; the F7 overlay around it leaves Tab alone while it is here
  root.dataset.focusTrap = '';
  if (opts.mode === 'easy') root.classList.add('is-easy');
  if (reduced) root.classList.add('is-reduced');

  /** V8 (#74): the new UI (src/look/ui.css): a wooden tray on a table, pieces of paperboard with a side. */
  const fresh = document.documentElement.dataset.ui === 'new';
  const table = fresh ? el('div', 'jig-table') : null;
  if (table) root.append(table);
  const hud = el('header', 'hud jig-hud');
  const peekBtn = el('button', 'icon-btn jig-peek');
  peekBtn.type = 'button';
  peekBtn.setAttribute('aria-pressed', 'false');
  peekBtn.setAttribute('aria-label', JIGSAW_TEXT.peek);
  peekBtn.innerHTML = opts.icons.peek; // static asset markup
  const counter = el('div', 'counter jig-counter');
  counter.setAttribute('role', 'status');
  counter.tabIndex = -1;
  const counterRow = el('span', 'counter-row');
  counterRow.setAttribute('aria-hidden', 'true');
  const counterIcon = el('span', 'counter-icon');
  counterIcon.innerHTML = opts.icons.piece;
  const counterText = el('span', 'counter-text');
  counterRow.append(counterIcon, counterText);
  const counterBarWrap = el('span', 'counter-bar');
  counterBarWrap.setAttribute('aria-hidden', 'true');
  const counterBar = el('i', '');
  counterBarWrap.append(counterBar);
  const counterSr = el('span', 'sr-only');
  counter.append(counterRow, counterBarWrap, counterSr);
  hud.append(peekBtn, counter, opts.musicButton ?? el('span', 'hud-spacer'));
  // F18: the help chip on the counter pill's right end; Tab order Peek, Help, music (guide.md section 10)
  const guideOn = !!opts.coach && !!opts.icons.hint && !!opts.icons.hintLit && !!opts.icons.how;
  const guideIcons = { hint: opts.icons.hint ?? '', hintLit: opts.icons.hintLit ?? '', how: opts.icons.how ?? '' };
  const pill = guideOn ? counterGroup(counter, guideIcons) : null;

  const frame = el('div', 'jig-frame');
  const board = el('div', 'jig-board');
  board.setAttribute('role', 'img');
  board.setAttribute('aria-label', JIGSAW_TEXT.board);
  const slotsSvg = svgEl('svg', { class: 'jig-slots', viewBox: `0 0 ${BW} ${f(BH)}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const placedLayer = el('div', 'jig-placed');
  const full = el('img', 'jig-full');
  full.alt = '';
  full.setAttribute('aria-hidden', 'true');
  full.src = image.url;
  const glint = el('div', 'jig-glint');
  glint.setAttribute('aria-hidden', 'true');
  // F18: one more SVG in board units for the edge-slot glow (guide.md section 6); the tip light is its own layer (.g-board-light)
  const gBoard = svgEl('svg', { class: 'g-board', viewBox: `0 0 ${BW} ${f(BH)}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  board.append(slotsSvg, placedLayer, full, glint, gBoard);
  frame.append(board);

  const tray = el('section', 'jig-tray');
  tray.setAttribute('aria-label', JIGSAW_TEXT.tray);
  const scroller = el('div', 'jig-tray-scroll');
  const fadeL = el('i', 'jig-tray-fade is-l');
  const fadeR = el('i', 'jig-tray-fade is-r');
  fadeL.setAttribute('aria-hidden', 'true');
  fadeR.setAttribute('aria-hidden', 'true');
  tray.append(scroller, fadeL, fadeR);

  const toast = el('p', 'toast jig-toast');
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  const helpBtn = el('button', 'jig-help', JIGSAW_TEXT.help);
  helpBtn.type = 'button';
  helpBtn.classList.add('is-sr'); // a skip link until 60 s (section 14.4): focusable, shown on keyboard focus
  const dragLayer = el('div', 'jig-drag');
  dragLayer.setAttribute('aria-hidden', 'true');
  const fx = el('div', 'jig-fx');
  fx.setAttribute('aria-hidden', 'true');
  // DOM order = tab order: "Solve it for me" first as a keyboard skip link (section 14.4), then Peek, music, the tray pieces
  root.append(helpBtn, hud, frame, tray, toast, dragLayer, fx);
  host.append(root);

  // ---------- layout, grid, cut (grid, tray rows and cell are fixed for the whole play) ----------
  let safe = readSafe(root);
  let L = jigsawLayout(root.clientWidth || innerWidth, root.clientHeight || innerHeight, safe, ratio);
  const lock = { rows: L.rows, cell: L.cell };
  const grid = cutGrid(opts.mode, L.board.w, L.board.h, image.sourceShort);
  const total = grid.count;
  const cw = BW / grid.cols;
  const ch = BH / grid.rows;
  const reach = tabReach(cw, ch);
  const pad = reach + 0.03 * Math.min(cw, ch); // the tab plus the outline
  const rng = makeRng(opts.seed);
  const cut = makeCut(grid, rng);

  // slots (dashed outlines of the real shapes) and the easy ghost, in board units
  const ghost = svgEl('image', { class: 'jig-ghost', href: image.url, x: 0, y: 0, width: BW, height: f(BH), preserveAspectRatio: 'none' });
  const slotLines = svgEl('g', { class: 'jig-slot-lines' });
  slotsSvg.append(ghost, slotLines);

  const pieces: Piece[] = [];
  /** Each piece's outline path (board units), for the guide's edge glow and gold slot. */
  const paths: string[] = [];
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const i = r * grid.cols + c;
      const d = piecePath(cut, r, c, cw, ch);
      paths.push(d);
      slotLines.append(svgEl('path', { d }));
      const box = { x0: c * cw - pad, y0: r * ch - pad, w: cw + 2 * pad, h: ch + 2 * pad };
      const pe = el('div', 'piece');
      pe.tabIndex = 0;
      pe.setAttribute('role', 'button');
      pe.dataset.i = String(i);
      const s = svgEl('svg', { viewBox: `${f(box.x0)} ${f(box.y0)} ${f(box.w)} ${f(box.h)}`, 'aria-hidden': 'true', focusable: 'false' });
      const clip = svgEl('clipPath', { id: `jc${id}-${i}` });
      clip.append(svgEl('path', { d }));
      if (fresh) s.append(svgEl('path', { class: 'piece-side', d }));
      s.append(
        clip,
        svgEl('image', { href: image.url, x: 0, y: 0, width: BW, height: f(BH), preserveAspectRatio: 'none', 'clip-path': `url(#jc${id}-${i})` }),
        svgEl('path', { class: 'piece-line', d }),
      );
      pe.append(s);
      const edge = r === 0 || c === 0 || r === grid.rows - 1 || c === grid.cols - 1;
      if (edge) pe.classList.add('is-edge');
      pieces.push({ i, r, c, edge, placed: false, el: pe, cell: pe, box, pos: null, flight: null });
    }
  }
  // tray order: edge pieces first, each group shuffled (seeded); one cell per piece, column by column
  trayOrder(grid, makeRng((opts.seed ^ 0x9e3779b9) >>> 0)).forEach((i, n) => {
    const p = pieces[i];
    p.el.setAttribute('aria-label', JIGSAW_TEXT.piece(n + 1, total, p.edge));
    const cell = el('div', 'jig-cell');
    cell.append(p.el);
    p.cell = cell;
    scroller.append(cell);
  });

  // V8: a slot is a groove: its lit lower edge under the dark line
  if (fresh) {
    const lit = slotLines.cloneNode(true) as SVGGElement;
    lit.setAttribute('class', 'jig-slot-lit');
    slotLines.before(lit);
  }

  let k = 1; // CSS px per board unit
  let trayScale = 1;
  let placedCount = 0;
  let solved = false;
  let held: Piece | null = null;
  /** The held piece's slot centre, measured once at the lift (a resize cancels the drag). */
  let heldSlot = { x: 0, y: 0 };
  let origin = { x: 0, y: 0 };

  function applyLayout() {
    safe = readSafe(root);
    L = jigsawLayout(root.clientWidth || innerWidth, root.clientHeight || innerHeight, safe, ratio, lock);
    const b = L.board;
    const m = JIGSAW_LAYOUT.mat + 2;
    Object.assign(frame.style, { left: `${b.x - m}px`, top: `${b.y - m}px`, width: `${b.w + 2 * m}px`, height: `${b.h + 2 * m}px` });
    root.style.setProperty('--tray-h', `${L.trayH}px`);
    root.style.setProperty('--tray-rows', String(L.rows));
    root.style.setProperty('--jig-tray-cell', `${L.cell}px`);
    k = b.w / BW;
    root.style.setProperty('--jig-px', `${1 / k}px`); // one CSS px in board units
    trayScale = trayScaleFor(L.cell, cw * k, ch * k, reach * k);
    root.style.setProperty('--box-w', `${(cw + 2 * pad) * k}px`);
    root.style.setProperty('--box-h', `${(ch + 2 * pad) * k}px`);
    root.style.setProperty('--tray-scale', String(trayScale));
    const rr = root.getBoundingClientRect();
    origin = { x: rr.left, y: rr.top };
    for (const p of pieces) if (p.placed) placeOnBoard(p);
    paintLight(); // the tip's dim is in CSS px: paint it again for the new board size (no-op without a tip)
    updateFade();
  }
  function placeOnBoard(p: Piece) {
    Object.assign(p.el.style, { left: `${p.box.x0 * k}px`, top: `${p.box.y0 * k}px`, transform: '' });
  }
  function slotCentre(p: Piece) {
    const r = board.getBoundingClientRect();
    return { x: r.left + (p.c + 0.5) * cw * k, y: r.top + (p.r + 0.5) * ch * k };
  }
  const snapR = () => snapRadius(cw * k, ch * k);

  function updateCounter(bump: boolean) {
    counterText.replaceChildren();
    if (solved) counterText.textContent = JIGSAW_TEXT.solved;
    else {
      counterText.append(el('b', '', String(placedCount)), document.createTextNode(` / ${total}`));
    }
    counterBar.style.transform = `translateX(${(placedCount / total - 1) * 100}%)`;
    counterSr.textContent = solved ? jigsawText(opts.noPresent).solvedLive : JIGSAW_TEXT.progress(placedCount, total);
    // F18: with the help chip, the bump animates the whole pill
    if (bump && !reduced) (pill?.group ?? counter).animate([{ scale: 1 }, { scale: 1.12, offset: 0.4 }, { scale: 1 }], { duration: 300, easing: SPR });
  }
  function updateFade() {
    tray.classList.toggle('has-more', scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2);
    tray.classList.toggle('has-less', scroller.scrollLeft > 2);
  }
  scroller.addEventListener('scroll', updateFade, { passive: true, signal });

  // ---------- the tray-edge pill: toast and "Solve it for me" share one slot ----------
  const help = createHelpPill({
    afterMs: opts.helpAfterMs ?? C.helpAfterMs,
    solvedBefore: opts.solvedBefore,
    onChange: (s) => {
      helpBtn.classList.toggle('is-sr', !s.shown);
      helpBtn.classList.toggle('is-hidden', s.dimmed);
    },
    // F18: once due, "Solve it for me" wins the slot: a tip text that is showing gives way at once
    onDue: () => {
      if (toastIsTip) hideToast();
    },
  });
  let toastTimer = 0;
  /** The pill slot shows a guide tip text (it gives way to "Solve it for me"). */
  let toastIsTip = false;
  function showToast(text: string, ms: number) {
    if (solved) return;
    toastIsTip = false;
    toast.textContent = slip(text);
    toast.classList.add('is-shown');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideToast, ms);
    help.setToast(true);
  }
  function hideToast() {
    window.clearTimeout(toastTimer);
    toastIsTip = false;
    toast.classList.remove('is-shown');
    help.setToast(false);
  }
  /** A tip text for 3 s, unless "Solve it for me" is due (then the light and the gold cell carry the tip). */
  function showTipText(text: string) {
    if (help.due) return;
    showToast(text, GUIDE.jigTipTextMs);
    toastIsTip = true;
  }

  // ---------- peek ----------
  function setPeek(on: boolean) {
    peekBtn.setAttribute('aria-pressed', String(on));
    root.classList.toggle('is-peek', on);
  }
  peekBtn.addEventListener('click', () => setPeek(peekBtn.getAttribute('aria-pressed') !== 'true'), { signal });

  // ---------- tray cells: a placed piece leaves a hole; a column closes once all its cells are holes ----------
  function collapseColumns() {
    const cells = [...scroller.children] as HTMLElement[];
    const dead: HTMLElement[] = [];
    for (let i = 0; i < cells.length; i += L.rows) {
      const col = cells.slice(i, i + L.rows);
      if (col.every((c) => c.classList.contains('is-hole'))) dead.push(...col);
    }
    if (!dead.length) return updateFade();
    const keep = cells.filter((c) => !dead.includes(c));
    const before = new Map(keep.map((c) => [c, c.getBoundingClientRect().left]));
    for (const c of dead) c.remove();
    if (!reduced) {
      for (const c of keep) {
        const dx = (before.get(c) ?? 0) - c.getBoundingClientRect().left;
        if (dx) c.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 200, easing: EO });
      }
    }
    updateFade();
  }

  // ---------- the drag layer: the lifted piece and every flight, above the tray ----------
  function centreOf(e: Element) {
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  /** A cell's final centre, even while the tray is still sliding in. */
  function cellCentre(cell: HTMLElement) {
    const c = centreOf(cell);
    const tr = tray.getBoundingClientRect();
    return { x: c.x, y: c.y + (origin.y + root.clientHeight - L.trayH) - tr.top };
  }
  function setDragPos(p: Piece, x: number, y: number) {
    p.el.style.transform = `translate3d(${x - origin.x}px, ${y - origin.y}px, 0)`;
  }
  function toDrag(p: Piece, cls: 'is-lifted' | 'is-flying') {
    for (const a of p.el.getAnimations()) a.cancel();
    p.el.classList.remove('is-lifted', 'is-flying');
    p.el.classList.add(cls);
    p.el.style.left = '';
    p.el.style.top = '';
    dragLayer.append(p.el);
  }
  function land(p: Piece) {
    p.flight = null;
    p.el.classList.remove('is-flying');
    p.el.style.transform = '';
    p.cell.classList.remove('is-empty');
    p.cell.append(p.el);
  }
  /** Flies a piece into its tray cell (spill, wrong drop) in the drag layer, so the tray never clips it. */
  function flyToCell(p: Piece, keyframes: (to: { x: number; y: number }) => Keyframe[], timing: KeyframeAnimationOptions) {
    const to = cellCentre(p.cell);
    p.cell.classList.add('is-empty');
    toDrag(p, 'is-flying');
    setDragPos(p, to.x, to.y);
    const a = p.el.animate(keyframes(to), { fill: 'backwards', ...timing });
    p.flight = a;
    a.finished.then(
      () => {
        if (p.flight === a) land(p);
      },
      () => {},
    );
  }
  function flyIn(p: Piece, from: { x: number; y: number }, delay: number, rotate: number) {
    flyToCell(
      p,
      (to) => [
        { translate: `${from.x - to.x}px ${from.y - to.y}px`, rotate: `${rotate}deg`, opacity: 0 },
        { opacity: 1, offset: 0.2 },
        { translate: '0px 0px', rotate: '0deg', opacity: 1 },
      ],
      { duration: 360, delay, easing: EO },
    );
  }

  // ---------- lift, move, drop ----------
  function liftTarget(x: number, y: number) {
    return { x, y: y - (ch * k * LIFT) / 2 - C.fingerGap };
  }
  /** Takes the piece into the drag layer; false when it cannot be lifted (already placed, solved, another held). */
  function lift(p: Piece, x: number, y: number): boolean {
    if (held || solved || p.placed) return false;
    held = p;
    heldSlot = slotCentre(p);
    // F18: the first lift closes the coach (and the bubble); a lift of another piece ends the tip
    closeCoach();
    closeHelp(false);
    guide?.grab(String(p.i));
    hideToast();
    setPeek(false);
    help.setHeld(true);
    const from = centreOf(p.el);
    p.cell.classList.add('is-empty');
    toDrag(p, 'is-lifted');
    p.flight = null;
    const t = liftTarget(x, y);
    p.pos = t;
    setDragPos(p, t.x, t.y);
    if (!reduced) {
      p.el.animate(
        [
          { translate: `${from.x - t.x}px ${from.y - t.y}px`, scale: trayScale },
          { translate: '0px 0px', scale: LIFT },
        ],
        { duration: 140, easing: EO },
      );
    }
    return true;
  }
  function move(p: Piece, x: number, y: number) {
    const t = liftTarget(x, y);
    p.pos = t;
    setDragPos(p, t.x, t.y);
    if (!fresh) board.classList.toggle('is-near', Math.hypot(t.x - heldSlot.x, t.y - heldSlot.y) <= snapR() * 1.6);
  }
  function letGo() {
    held = null;
    board.classList.remove('is-near');
    help.setHeld(false);
  }
  function drop(p: Piece) {
    if (held !== p) return;
    letGo();
    if (p.placed) return;
    if (p.pos && snapsIn(p.pos, heldSlot, p, grid, cw * k, ch * k)) commit(p, p.pos, LIFT);
    else {
      guide?.wrongDrop(String(p.i)); // N2: the same piece dropped wrongly twice nudges; a tip stays
      returnToTray(p);
    }
  }
  function commit(p: Piece, from: { x: number; y: number }, fromScale: number) {
    if (p.placed) return;
    // a press on this piece that has not become a lift or a scroll yet ends here: it cannot grab a placed piece
    if (gesture && gesture.p === p) endGesture();
    if (p.flight) {
      p.flight.cancel();
      p.flight = null;
    }
    p.placed = true;
    placedCount++;
    for (const a of p.el.getAnimations()) a.cancel();
    p.el.classList.remove('is-lifted', 'is-flying');
    p.el.classList.add('is-placed');
    p.el.tabIndex = -1;
    p.el.removeAttribute('role');
    p.el.removeAttribute('aria-label');
    placedLayer.append(p.el);
    placeOnBoard(p);
    p.cell.classList.remove('is-empty');
    p.cell.classList.add('is-hole');
    collapseColumns();
    root.dataset.placed = String(placedCount);
    guide?.correctDrop(String(p.i));
    coachTracker?.progress();
    const s = slotCentre(p);
    const dur = reduced ? 120 : 200;
    p.el.animate(
      [
        { translate: `${from.x - s.x}px ${from.y - s.y}px`, scale: fromScale, offset: 0 },
        { translate: '0px 0px', scale: fromScale, offset: 0.5, easing: EO },
        { translate: '0px 0px', scale: reduced ? 1 : 0.98, offset: 0.75 },
        { translate: '0px 0px', scale: 1, offset: 1 },
      ],
      { duration: dur * 2, easing: 'linear' },
    );
    if (!reduced) p.el.animate([{ filter: 'brightness(1.25)' }, { filter: 'brightness(1)' }], { duration: 280, delay: dur });
    later(dur, () => updateCounter(true));
    if (placedCount === total) later(dur, celebrate);
  }
  function returnToTray(p: Piece) {
    const from = p.pos ?? centreOf(p.el);
    flyToCell(
      p,
      (to) => [
        { translate: `${from.x - to.x}px ${from.y - to.y}px`, scale: LIFT, rotate: '0deg' },
        { translate: '0px 0px', scale: trayScale, rotate: reduced ? '0deg' : '3deg', offset: 0.8 },
        { translate: '0px 0px', scale: trayScale, rotate: '0deg' },
      ],
      { duration: reduced ? 160 : 360, easing: EIO },
    );
  }

  // ---------- tray scrolling by script, with a light fling ----------
  let fling = 0;
  function stopFling() {
    cancelAnimationFrame(fling);
    fling = 0;
  }
  /** v: px per ms, positive = the content moves right (scrollLeft goes down). */
  function startFling(v: number) {
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      scroller.scrollLeft -= v * dt;
      v *= Math.pow(C.fling, dt / 16.7);
      fling = Math.abs(v) > 0.02 ? requestAnimationFrame(step) : 0;
    };
    if (Math.abs(v) > 0.1) fling = requestAnimationFrame(step);
  }

  interface Gesture {
    p: Piece;
    id: number;
    x: number;
    y: number;
    lx: number;
    ly: number;
    sl: number;
    mode: 'pending' | 'drag' | 'scroll';
    track: [number, number][];
    hold: number;
  }
  let gesture: Gesture | null = null;
  function onDown(ev: PointerEvent) {
    if (ev.button > 0 || solved) return;
    stopFling();
    const pe = (ev.target as Element).closest?.('.piece') as HTMLElement | null;
    // one pointer at a time (a second finger is ignored); a press on the tray background is the browser's pan-x
    if (!pe || held || gesture) return;
    const p = pieces[Number(pe.dataset.i)];
    if (p.placed) return;
    const g: Gesture = { p, id: ev.pointerId, x: ev.clientX, y: ev.clientY, lx: ev.clientX, ly: ev.clientY, sl: scroller.scrollLeft, mode: 'pending', track: [[ev.timeStamp, ev.clientX]], hold: 0 };
    g.hold = window.setTimeout(() => {
      if (gesture === g && g.mode === 'pending') {
        if (lift(p, g.lx, g.ly)) g.mode = 'drag';
        else endGesture();
      }
    }, C.holdMs);
    gesture = g;
    window.addEventListener('pointermove', onMove, { passive: false, signal });
    window.addEventListener('pointerup', onUp, { signal });
    window.addEventListener('pointercancel', onCancel, { signal });
  }
  function onMove(ev: PointerEvent) {
    const g = gesture;
    if (!g || ev.pointerId !== g.id) return;
    g.lx = ev.clientX;
    g.ly = ev.clientY;
    const dx = ev.clientX - g.x;
    const dy = ev.clientY - g.y;
    if (g.mode === 'pending' && Math.hypot(dx, dy) > C.decide) {
      window.clearTimeout(g.hold);
      if (dy < -C.liftUp || Math.abs(dy) > C.liftRatio * Math.abs(dx)) {
        if (!lift(g.p, ev.clientX, ev.clientY)) return endGesture();
        g.mode = 'drag';
      } else g.mode = 'scroll';
    }
    if (g.mode === 'drag') {
      ev.preventDefault();
      move(g.p, ev.clientX, ev.clientY);
    } else if (g.mode === 'scroll') {
      ev.preventDefault();
      scroller.scrollLeft = g.sl - dx;
      g.track.push([ev.timeStamp, ev.clientX]);
      if (g.track.length > 6) g.track.shift();
    }
  }
  function endGesture() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    if (gesture) window.clearTimeout(gesture.hold);
    gesture = null;
  }
  function onUp(ev: PointerEvent) {
    const g = gesture;
    if (!g || ev.pointerId !== g.id) return;
    endGesture();
    if (g.mode === 'drag') drop(g.p);
    else if (g.mode === 'scroll') {
      const t = g.track;
      const a = t[0];
      const b = t[t.length - 1];
      if (t.length > 1 && ev.timeStamp - b[0] < 80 && b[0] > a[0]) startFling((b[1] - a[1]) / (b[0] - a[0]));
    }
  }
  /** Cancelled by the browser, the page hidden, or a resize / rotation: a lifted piece glides back. */
  function cancelDrag() {
    const g = gesture;
    if (!g) return;
    endGesture();
    if (g.mode === 'drag' && held === g.p) {
      letGo();
      returnToTray(g.p);
    }
  }
  function onCancel(ev: PointerEvent) {
    if (gesture && ev.pointerId === gesture.id) cancelDrag();
  }
  scroller.addEventListener('pointerdown', onDown, { signal });
  scroller.addEventListener('dragstart', (e) => e.preventDefault(), { signal });
  root.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
  // belt and braces for iOS: while a gesture is ours, the page never scrolls or zooms
  root.addEventListener(
    'touchmove',
    (ev) => {
      if (gesture && gesture.mode !== 'pending') ev.preventDefault();
    },
    { passive: false, signal },
  );

  // ---------- keyboard: Enter or Space places the focused piece; Tab stays inside (focus trap) ----------
  function placeFromTray(p: Piece) {
    if (p.placed || solved || p === held) return;
    // like a pointer drop: the coach and the bubble close; commit() ends the tip and restarts the idle clock
    closeCoach();
    closeHelp(false);
    commit(p, centreOf(p.el), trayScale);
  }
  scroller.addEventListener(
    'keydown',
    (ev) => {
      const pe = (ev.target as Element).closest?.('.piece') as HTMLElement | null;
      if (!pe || (ev.key !== 'Enter' && ev.key !== ' ')) return;
      ev.preventDefault();
      if (ev.repeat) return; // holding the key places one piece, not a run
      const p = pieces[Number(pe.dataset.i)];
      const cells = [...scroller.children];
      const at = cells.indexOf(p.cell);
      const next = [...cells.slice(at + 1), ...cells.slice(0, at).reverse()].map((c) => c.querySelector<HTMLElement>('.piece')).find((x) => x && x !== pe);
      placeFromTray(p);
      if (next) next.focus({ preventScroll: false });
      else counter.focus({ preventScroll: true });
    },
    { signal },
  );
  root.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault(); // the present is reached through the puzzle; Escape only closes the guide's panels
        if (helpOpen) closeHelp(true);
        else closeCoach();
        return;
      }
      if (ev.key !== 'Tab') return;
      const list = [...root.querySelectorAll<HTMLElement>('button, [tabindex="0"]')].filter(
        (e) => !(e as HTMLButtonElement).disabled && !e.closest('[hidden]') && !e.closest('.jig-drag') && e.getClientRects().length > 0,
      );
      if (!list.length) {
        ev.preventDefault();
        return;
      }
      const i = list.indexOf(document.activeElement as HTMLElement);
      if (ev.shiftKey && i <= 0) {
        ev.preventDefault();
        list[list.length - 1].focus();
      } else if (!ev.shiftKey && (i === -1 || i === list.length - 1)) {
        ev.preventDefault();
        list[0].focus();
      }
    },
    { signal },
  );

  // ---------- "Solve it for me": every remaining piece flies to its slot, 60 ms apart ----------
  function solveForMe() {
    if (solved || helpBtn.hidden) return;
    // the button goes away: keep keyboard focus in the dialog, on the counter (it announces the progress)
    if (document.activeElement === helpBtn) counter.focus({ preventScroll: true });
    help.done();
    helpBtn.hidden = true; // used once: out of the tab order too
    const rest = ([...scroller.children] as HTMLElement[]).map((c) => pieces.find((p) => p.cell === c)).filter((p): p is Piece => !!p && !p.placed);
    if (held) {
      const h = held;
      cancelDrag();
      if (!rest.includes(h)) rest.push(h);
    }
    rest.forEach((p, n) => later(reduced ? 0 : n * C.helpStaggerMs, () => placeFromTray(p)));
  }
  // V8: it ends the game, so the new UI asks once more. As with "Start over": the second half of a double tap is no
  // answer, and a press on anything else (or 3 s) takes the question back
  let armedAt = 0;
  let armTimer = 0;
  function disarmHelp() {
    window.clearTimeout(armTimer);
    helpBtn.classList.remove('is-armed');
    helpBtn.textContent = JIGSAW_TEXT.help;
  }
  helpBtn.addEventListener(
    'click',
    (ev) => {
      if (!fresh) return solveForMe();
      if (helpBtn.classList.contains('is-armed')) {
        if (ev.timeStamp - armedAt < 600) return;
        disarmHelp();
        return solveForMe();
      }
      helpBtn.classList.add('is-armed');
      helpBtn.textContent = JIGSAW_TEXT.helpArmed;
      armedAt = ev.timeStamp;
      armTimer = window.setTimeout(disarmHelp, 3000);
    },
    { signal },
  );
  root.addEventListener(
    'pointerdown',
    (ev) => {
      if (helpBtn.classList.contains('is-armed') && ev.target !== helpBtn) disarmHelp();
    },
    { capture: true, signal },
  );

  // ---------- solved (section 3.4) ----------
  function celebrate() {
    if (solved) return;
    solved = true;
    help.done();
    // F18: solved: the chip goes (counter "Solved!"), the tip ends, the panels close
    guide?.done();
    closeCoach();
    closeHelp(false);
    pill?.group.classList.add('is-done');
    hideToast();
    setPeek(false);
    root.classList.add('is-solved');
    updateCounter(true);
    counter.classList.add('is-done');
    counterIcon.innerHTML = opts.icons.check;
    counter.focus({ preventScroll: true }); // its live text says "Puzzle solved!"
    if (!reduced) sparkles();
    later(reduced ? C.solvedHoldReducedMs : C.solvedHoldMs, opts.onSolved);
  }
  function sparkles() {
    const r = board.getBoundingClientRect();
    const spots: [number, number, number, number][] = [
      [r.left - 2, r.top + 0.18 * r.height, 22, 300],
      [r.right + 2, r.top + 0.5 * r.height, 18, 420],
      [r.left + 0.62 * r.width, r.bottom + 4, 16, 540],
      [r.left + 0.3 * r.width, r.top - 4, 14, 660],
    ];
    for (const [x, y, s, delay] of spots) {
      const sp = el('span', 'jig-sparkle');
      sp.innerHTML = opts.icons.sparkle;
      Object.assign(sp.style, { left: `${x - origin.x - s / 2}px`, top: `${y - origin.y - s / 2}px`, width: `${s}px`, height: `${s}px` });
      fx.append(sp);
      sp.animate(
        [
          { scale: 0.2, rotate: '-30deg', opacity: 0 },
          { scale: 1, rotate: '0deg', opacity: 1, offset: 0.4 },
          { scale: 0.9, opacity: 0 },
        ],
        { duration: 520, delay, fill: 'both', easing: EO },
      );
    }
  }

  // ---------- the entrance (section 3.3) ----------
  function enter(from: { x: number; y: number } | null) {
    const firstPiece = () => scroller.querySelector<HTMLElement>('.jig-cell .piece')?.focus({ preventScroll: true });
    // F18 (3.2): the first jigsaw per device and mode shows the coach instead of the hint toast; the idle clock
    // starts when it closes (later jigsaws: at the end of the spill)
    const hint = () => {
      if (coachMemory && coachMemory.shouldShow(COACH_KEY)) showCoach(true);
      else {
        showToast(JIGSAW_TEXT.hint, C.hintMs);
        guide?.begin();
        syncGuidePause();
      }
    };
    if (reduced || !from) {
      root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      hint();
      firstPiece();
      return;
    }
    root.animate([{ backgroundColor: 'rgba(43, 28, 36, 0)' }, {}], { duration: 200 });
    table?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
    frame.animate([{ opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }], { duration: 280, delay: 200, easing: EO, fill: 'backwards' });
    tray.animate([{ translate: '0 100%' }, { translate: '0 0' }], { duration: 280, delay: 300, easing: EO, fill: 'backwards' });
    hud.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 420, fill: 'backwards' });
    // each piece that is on screen flies from `from` into its cell; the others just wait in the tray
    const vw = root.clientWidth;
    let n = 0;
    for (const cell of [...scroller.children] as HTMLElement[]) {
      if (cell.getBoundingClientRect().left > origin.x + vw) continue;
      const p = pieces.find((q) => q.cell === cell);
      if (!p) continue;
      flyIn(p, from, 420 + n * 18, (n % 2 ? 1 : -1) * (20 + ((n * 37) % 60)));
      n++;
    }
    later(420 + n * 18 + 360, () => {
      hint();
      firstPiece();
    });
  }

  // ---------- F18: the guide in the jigsaw (docs/design/guide.md 3.2) ----------
  const coachMemory = guideOn ? (opts.coach ?? null) : null;
  const COACH_KEY = coachKey('jigsaw', opts.mode);
  const scheduler = { set: (fn: () => void, delay: number) => window.setTimeout(fn, delay), clear: (h: unknown) => window.clearTimeout(h as number) };
  const coachTracker = coachMemory ? createCoachTracker({ scheduler, seenMs: GUIDE.coachSeenMs, memory: coachMemory, key: COACH_KEY }) : null;
  const chip = pill?.chip ?? null;
  /** The pieces still in the tray, in tray order (4.1 rule 3: the first one gets the tip). */
  const trayPieces = () => ([...scroller.children] as HTMLElement[]).map((c) => pieces.find((p) => p.cell === c)).filter((p): p is Piece => !!p && !p.placed);
  const guide = guideOn
    ? createGuide({
        scheduler,
        nudgeMs: GUIDE.nudgeMs.jigsaw,
        stuckToast: false, // the jigsaw has none: "Solve it for me" takes that slot at 60 s
        twoLevels: true,
        order: () => trayPieces().map((p) => String(p.i)),
        loose: (t) => !pieces[Number(t)]?.placed,
        present: () => null,
        slotFree: () => false,
        onNudge: (on) => chip?.classList.toggle('is-nudge', on),
        onTip: (tip, prev) => {
          renderTip(tip, prev);
          chip?.classList.toggle('is-tip', tip !== null); // V8: the bulb stays lit during a tip
        },
        onStuck: () => {},
      })
    : null;

  const cellSide = Math.min(cw, ch);
  const slotCentreBoard = (p: Piece) => ({ x: (p.c + 0.5) * cw, y: (p.r + 0.5) * ch });
  function gNode(tag: 'g' | 'path' | 'circle' | 'rect', attrs: Record<string, string | number>) {
    return svgEl(tag, attrs);
  }

  // ---------- edge-slot glow (coach, normal) ----------
  let edgeGlow: SVGGElement[] = [];
  function showEdgeGlow() {
    hideEdgeGlow();
    if (opts.mode !== 'normal') return; // easy has the faint photo instead
    for (const cls of ['g-edge-slots-under', 'g-edge-slots']) {
      const g = gNode('g', { class: cls }) as SVGGElement;
      for (const p of pieces) if (p.edge) g.append(gNode('path', { d: paths[p.i] }));
      gBoard.append(g);
      edgeGlow.push(g);
    }
  }
  function hideEdgeGlow() {
    for (const g of edgeGlow) g.remove();
    edgeGlow = [];
  }

  // ---------- tips: gold cell, board light, gold slot ----------
  // The light is HTML over the board (src/guide/spotlight.ts): a dim painted once per tip into a canvas (no SVG
  // mask), and an SVG in board units for the area's dashed edge and the gold slot. Dim-in, the narrowing and the
  // fade at the tip's end move or fade layers already painted, so the compositor runs them (F18 lag fix).
  let tipLight: HTMLElement | null = null;
  let tipDim: HTMLElement | null = null;
  let tipSvg: SVGSVGElement | null = null;
  /** The light's hole in board units, to paint the dim again after a resize. */
  let tipHole: Circle | null = null;
  let tipCell: HTMLElement | null = null;
  const boardView = () => ({ left: 0, top: 0, right: BW * k, bottom: BH * k });
  const boardPx = (c: Circle): Circle => ({ cx: c.cx * k, cy: c.cy * k, r: c.r * k });
  function paintLight() {
    if (!tipDim || !tipHole) return;
    releaseCanvases(tipDim);
    tipDim.replaceChildren(dimLayer('g-dim-canvas', boardView(), [boardPx(tipHole)]));
  }
  function clearTip(fade: boolean) {
    tipCell?.classList.remove('is-tip');
    tipCell = null;
    const g = tipLight;
    tipLight = null;
    tipDim = null;
    tipSvg = null;
    tipHole = null;
    if (!g) return;
    const gone = () => {
      g.remove();
      releaseCanvases(g);
    };
    if (!fade || reduced) return gone();
    const a = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    a.onfinish = gone;
    a.oncancel = gone;
  }
  /** Tip 1's circle. New UI: all of it on the board, clear of the tray's rim (its line is drawn at 0.86 r). */
  function tipOneArea(i: number, x: number, y: number): Circle {
    const a = jigArea(i, x, y, cellSide);
    if (!fresh) return a;
    const pad = 5 / k;
    const line = Math.min(a.r * 0.86, 0.36 * Math.min(BW, BH));
    const inside = (v: number, size: number) => Math.min(size - line - pad, Math.max(line + pad, v));
    return { cx: inside(a.cx, BW), cy: inside(a.cy, BH), r: line / 0.86 };
  }
  function buildLight(hole: Circle, area: boolean) {
    const box = el('div', 'g-board-light');
    box.setAttribute('aria-hidden', 'true');
    tipDim = el('div', 'g-dim-box');
    tipHole = hole;
    paintLight();
    tipSvg = svgEl('svg', { class: 'g-board', viewBox: `0 0 ${BW} ${f(BH)}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }) as SVGSVGElement;
    if (area) tipSvg.append(gNode('circle', { class: 'g-area-edge', cx: f(hole.cx), cy: f(hole.cy), r: f(hole.r * 0.86), 'vector-effect': 'non-scaling-stroke' }));
    box.append(tipDim, tipSvg);
    tipLight = box;
    return box;
  }
  function renderTip(tip: Tip | null, prev: Tip | null) {
    if (!tip) {
      clearTip(true);
      if (toastIsTip) hideToast();
      return;
    }
    const p = pieces[Number(tip.thing)];
    if (!p) return;
    const sc = slotCentreBoard(p);
    if (tip.level === 2 && prev?.level === 1 && prev.thing === tip.thing && tipLight && tipDim) {
      // the light narrows onto the slot (420 ms; reduced motion: a jump), the slot is drawn gold-dashed
      const area = tipOneArea(p.i, sc.x, sc.y);
      const spot = { cx: sc.x, cy: sc.y, r: GUIDE.jigSpotCells * cellSide };
      tipHole = spot;
      tipSvg?.querySelector('.g-area-edge')?.remove();
      if (!reduced) {
        const n = narrowLayer(boardView(), boardPx(area), boardPx(spot), 420, EIO);
        releaseCanvases(tipDim);
        tipDim.replaceChildren(n.el);
        // at rest, the one board-sized canvas again (the moving one is larger than the board)
        const box = tipDim;
        n.anim?.finished.then(() => {
          if (tipDim === box && tipHole === spot) paintLight();
        }, () => {});
      } else paintLight();
    } else {
      clearTip(false);
      const hole = tip.level === 1 ? tipOneArea(p.i, sc.x, sc.y) : { cx: sc.x, cy: sc.y, r: GUIDE.jigSpotCells * cellSide };
      board.append(buildLight(hole, tip.level === 1));
    }
    if (tip.level === 2 && tipSvg && !tipSvg.querySelector('.g-slot-dash')) {
      tipSvg.append(gNode('path', { class: 'g-slot-edge', d: paths[p.i] }), gNode('path', { class: 'g-slot-dash', d: paths[p.i] }));
    }
    // the tray scrolls until the piece is fully in view (smooth; instant in reduced motion); its cell gets the gold ring
    tipCell = p.cell;
    p.cell.classList.add('is-tip');
    const sr = scroller.getBoundingClientRect();
    const cr = p.cell.getBoundingClientRect();
    const left = trayScrollFor({ left: cr.left, right: cr.right }, { left: sr.left, right: sr.right }, scroller.scrollLeft);
    if (left !== scroller.scrollLeft) scroller.scrollTo({ left, behavior: reduced ? 'auto' : 'smooth' });
    if (!reduced && !p.placed && held !== p) {
      p.el.animate([{ rotate: '0deg' }, { rotate: '3deg' }, { rotate: '-3deg' }, { rotate: '2deg' }, { rotate: '-2deg' }, { rotate: '0deg' }], { duration: 300, easing: 'ease-in-out' });
    }
    showTipText(tip.level === 1 ? GUIDE_TEXT.jigTipOne : GUIDE_TEXT.jigTipTwo);
  }

  // ---------- help bubble and coach (panels in the jigsaw root, after the toast) ----------
  const helpBubble = guideOn ? buildBubble(guideIcons) : null;
  let helpOpen = false;
  let helpByKeyboard = false;
  const live = el('p', 'sr-only');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  if (guideOn) root.append(live);
  function leavePanel(p: HTMLElement) {
    p.classList.add('is-leaving');
    window.setTimeout(() => {
      if (p.classList.contains('is-leaving')) p.remove();
    }, reduced ? 150 : 200);
  }
  function placeHelp() {
    if (!helpBubble || !helpOpen) return;
    placeBySlot(helpBubble.el, { safeTop: safe.top, safeBottom: safe.bottom, height: root.clientHeight, width: root.clientWidth }, [], 'panel', chip);
  }
  function openHelp(byKeyboard: boolean) {
    if (!helpBubble || !chip) return;
    helpOpen = true;
    helpByKeyboard = byKeyboard;
    chip.setAttribute('aria-expanded', 'true');
    helpBubble.setTitle(GUIDE_TEXT.piecesLeft(total - placedCount));
    helpBubble.el.classList.remove('is-leaving');
    root.append(helpBubble.el);
    announce(live, helpBubble.el.querySelector('.help-title')?.textContent ?? '');
    placeHelp();
    if (byKeyboard) helpBubble.tipBtn.focus({ preventScroll: true });
  }
  function closeHelp(focusChip: boolean) {
    if (!helpOpen || !helpBubble || !chip) return;
    helpOpen = false;
    chip.setAttribute('aria-expanded', 'false');
    const hadFocus = helpBubble.el.contains(document.activeElement);
    leavePanel(helpBubble.el);
    if (focusChip || (helpByKeyboard && hadFocus)) chip.focus({ preventScroll: true });
  }
  let coachEl: HTMLElement | null = null;
  let coachAuto = false;
  function showCoach(auto: boolean) {
    coachEl?.remove();
    coachAuto = auto;
    const ic = (raw: string | undefined) => (raw ?? '').replace('<svg', '<svg width="22" height="22"');
    const easy = opts.mode === 'easy';
    coachEl = buildCoach(
      [
        { icon: ic(opts.icons.piece), text: GUIDE_TEXT.jigCoachDrag },
        easy ? { icon: ic(opts.icons.peek), text: GUIDE_TEXT.jigCoachEdgeEasy } : { icon: ic(opts.icons.edge), text: GUIDE_TEXT.jigCoachEdge },
        ...(fresh && !easy ? [{ icon: ic(opts.icons.peek), text: GUIDE_TEXT.jigCoachPeek }] : []),
        { icon: ic(opts.icons.hint), text: fresh ? GUIDE_TEXT.coachStuck : GUIDE_TEXT.coachHelp, help: true },
      ],
      'jig-coach is-free',
    );
    if (fresh && !easy) coachEl.querySelector('.coach-row:nth-child(3)')?.classList.add('is-peek');
    root.append(coachEl);
    placeCoach();
    showEdgeGlow();
    announce(live, panelText(coachEl));
    syncGuidePause();
    if (auto) coachTracker?.shown();
  }
  /** No tail, vertically centred on the board (its middle rows), so the top and bottom edge rows stay in view. */
  function placeCoach() {
    if (!coachEl) return;
    coachEl.style.top = `${Math.round(L.board.y + L.board.h / 2 - coachEl.offsetHeight / 2)}px`;
  }
  function closeCoach() {
    if (!coachEl) return;
    const p = coachEl;
    coachEl = null;
    leavePanel(p);
    hideEdgeGlow();
    if (coachAuto) coachTracker?.hidden();
    if (guide && !guide.running) guide.begin();
    syncGuidePause();
  }
  /** The idle clock stops while the page is hidden, the turn note or a coach shows (like the room, game.ts). */
  function syncGuidePause() {
    if (!guide) return;
    if (document.hidden || landscape.matches || coachEl) guide.pause();
    else guide.resume();
  }
  if (guideOn && chip && helpBubble) {
    chip.addEventListener(
      'click',
      (ev) => {
        if (solved) return;
        if (helpOpen) {
          guide!.bulb(); // no tip shows while the bubble is open: this only restarts the idle clock (N1)
          return closeHelp(false);
        }
        closeCoach();
        if (!guide!.running) guide!.begin();
        if (guide!.bulb() === 'tip2') return;
        openHelp(ev.detail === 0);
      },
      { signal },
    );
    helpBubble.tipBtn.addEventListener(
      'click',
      () => {
        closeHelp(helpByKeyboard);
        guide!.giveTip();
      },
      { signal },
    );
    helpBubble.howBtn.addEventListener(
      'click',
      () => {
        closeHelp(helpByKeyboard);
        showCoach(false);
      },
      { signal },
    );
    helpBubble.el.addEventListener(
      'keydown',
      (ev) => {
        // Tab past the last button, or Shift+Tab before the first, closes it and returns focus to the chip
        const out = ev.shiftKey ? helpBubble.tipBtn : helpBubble.howBtn;
        if (ev.key === 'Tab' && document.activeElement === out) {
          ev.preventDefault();
          closeHelp(true);
        }
      },
      { signal },
    );
    // Peek and music close the coach and the bubble (a HUD button, guide.md 2.6)
    hud.addEventListener(
      'click',
      (ev) => {
        const b = (ev.target as Element | null)?.closest?.('button');
        if (!b || b === chip) return;
        closeCoach();
        closeHelp(false);
      },
      { capture: true, signal },
    );
    // a press outside the bubble closes it
    root.addEventListener(
      'pointerdown',
      (ev) => {
        const t = ev.target as Node | null;
        if (helpOpen && t && !helpBubble.el.contains(t) && !chip.contains(t)) closeHelp(false);
      },
      { capture: true, signal },
    );
  }

  // ---------- init ----------
  applyLayout();
  updateCounter(false);
  root.dataset.cols = String(grid.cols);
  root.dataset.rows = String(grid.rows);
  root.dataset.placed = '0';
  window.addEventListener(
    'resize',
    () => {
      cancelDrag();
      applyLayout();
      placeHelp();
      placeCoach();
    },
    { signal },
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) cancelDrag();
      // F18: the idle clock restarts when the page becomes visible again
      syncGuidePause();
    },
    { signal },
  );
  landscape.addEventListener('change', syncGuidePause, { signal });

  return {
    root,
    frame,
    hud,
    grid,
    total,
    get placed() {
      return placedCount;
    },
    get solved() {
      return solved;
    },
    layout: () => L,
    enter,
    showToast,
    setPeek,
    solveForMe,
    destroy() {
      ac.abort();
      endGesture();
      stopFling();
      help.destroy();
      guide?.destroy();
      coachTracker?.destroy();
      window.clearTimeout(toastTimer);
      for (const t of timers) window.clearTimeout(t);
      timers.clear();
      root.remove();
    },
  };
}
