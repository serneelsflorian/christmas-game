// F14: the jigsaw on screen. One SVG in the 390 x 844 design space (contain-fit, like the room);
// each piece is a path filled with the photo through one shared pattern, so it carries its part of
// the picture wherever it is moved. Pointer Events drag whole groups; no page scroll or zoom.
//
// Plain default visuals: every colour, stroke, shadow and motion is a ".jigsaw..." rule in
// src/style.css, and every size and count is in ./config.ts.
import { JIGSAW_LAYOUT, JIGSAW_PLAY, JIGSAW_TEXT } from './config.ts';
import { chooseGrid, layoutFor, makeCut, makeRng, piecePath, scatter } from './geometry.ts';
import { createPuzzle, type Puzzle } from './puzzle.ts';

export interface JigsawImage {
  /** A blob: URL (the page CSP allows img-src blob:). */
  url: string;
  width: number;
  height: number;
}

export interface JigsawViewOptions {
  image: JigsawImage;
  /** About how many pieces (JIGSAW_PIECES of the difficulty). */
  pieces: number;
  /** Seed of this play's cut and scatter. */
  seed: number;
  /** All pieces in place (called once, after JIGSAW_PLAY.solvedHoldMs). */
  onSolved: () => void;
  /** "Skip the puzzle". */
  onSkip: () => void;
}

export interface JigsawView {
  readonly element: HTMLElement;
  readonly puzzle: Puzzle;
  destroy(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
let instances = 0;

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

export function createJigsawView(root: HTMLElement, opts: JigsawViewOptions): JigsawView {
  const L = JIGSAW_LAYOUT;
  const { board, tray } = layoutFor(opts.image.width / opts.image.height);
  const grid = chooseGrid(opts.pieces, board.w / board.h);
  const cellW = board.w / grid.cols;
  const cellH = board.h / grid.rows;
  const rng = makeRng(opts.seed);
  const cut = makeCut(grid, rng);
  const starts = scatter(grid.cols * grid.rows, cellW, cellH, tray, rng);
  const puzzle = createPuzzle({
    ...grid,
    cellW,
    cellH,
    board: { x: board.x, y: board.y },
    snap: JIGSAW_PLAY.snap * Math.min(cellW, cellH),
    starts,
  });
  const ac = new AbortController();
  const { signal } = ac;
  const id = `jigsaw-${++instances}`;

  // ---------- DOM ----------
  const wrap = document.createElement('div');
  wrap.className = 'jigsaw';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.setAttribute('aria-label', JIGSAW_TEXT.dialog);
  wrap.tabIndex = -1;
  wrap.dataset.cols = String(grid.cols);
  wrap.dataset.rows = String(grid.rows);
  const scrim = document.createElement('div');
  scrim.className = 'jigsaw-scrim';
  const title = document.createElement('p');
  title.className = 'jigsaw-title';
  title.textContent = JIGSAW_TEXT.title;
  const status = document.createElement('p');
  status.className = 'sr-only';
  status.setAttribute('role', 'status');
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'btn-text jigsaw-skip';
  skip.textContent = JIGSAW_TEXT.skip;

  const svg = svgEl('svg', { class: 'jigsaw-svg', viewBox: `0 0 ${L.width} ${L.height}`, preserveAspectRatio: 'xMidYMid meet' });
  svg.setAttribute('aria-hidden', 'true'); // the pieces are not keyboard-operable yet; the status line tells the progress
  const defs = svgEl('defs', {});
  // The pattern tile is the board: a piece at its home position shows exactly its part of the photo,
  // and since the piece moves by transform, the fill moves with it.
  const pattern = svgEl('pattern', { id: `${id}-photo`, patternUnits: 'userSpaceOnUse', x: board.x, y: board.y, width: board.w, height: board.h });
  const photo = (cls: string) =>
    svgEl('image', { class: cls, href: opts.image.url, width: board.w, height: board.h, preserveAspectRatio: 'xMidYMid slice' });
  pattern.append(photo('jigsaw-pattern-image'));
  defs.append(pattern);
  const boardRect = svgEl('rect', { class: 'jigsaw-board', x: board.x, y: board.y, width: board.w, height: board.h });
  const hint = photo('jigsaw-hint');
  hint.setAttribute('x', String(board.x));
  hint.setAttribute('y', String(board.y));
  const placedLayer = svgEl('g', { class: 'jigsaw-placed' });
  const looseLayer = svgEl('g', { class: 'jigsaw-loose' });
  svg.append(defs, boardRect, hint, placedLayer, looseLayer);

  const pieces: SVGPathElement[] = [];
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const path = svgEl('path', { class: 'jigsaw-piece', d: piecePath(cut, r, c, cellW, cellH, [board.x, board.y]), fill: `url(#${id}-photo)` });
      path.dataset.piece = String(r * grid.cols + c);
      pieces.push(path);
    }
  }
  // the scatter order is the stacking order: no row-by-row pattern on top
  for (const p of [...pieces].sort((a, b) => starts[Number(a.dataset.piece)].y - starts[Number(b.dataset.piece)].y)) looseLayer.append(p);

  wrap.append(scrim, title, svg, status, skip);

  // ---------- state to screen ----------
  /** Writes the group's position to its pieces: each path is drawn at home, moved by (group - board). */
  function place(groupId: number) {
    const g = puzzle.groups().find((x) => x.id === groupId);
    if (!g) return;
    for (const p of g.pieces) {
      const el = pieces[p];
      el.style.transform = `translate(${g.x - board.x}px, ${g.y - board.y}px)`;
      el.classList.toggle('is-placed', g.locked);
      if (g.locked && el.parentNode !== placedLayer) placedLayer.append(el);
    }
  }
  function placeAll() {
    for (const g of puzzle.groups()) place(g.id);
    status.textContent = JIGSAW_TEXT.progress(puzzle.placed, puzzle.count);
    wrap.dataset.placed = String(puzzle.placed);
  }
  placeAll();

  // ---------- drag ----------
  let drag: { groupId: number; pointerId: number; x: number; y: number } | null = null;

  /** Pointer position in design units (inside the space, so a group can never be dragged out of reach). */
  function toSpace(ev: PointerEvent): { x: number; y: number } {
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse());
    return { x: Math.min(Math.max(p.x, 0), L.width), y: Math.min(Math.max(p.y, 0), L.height) };
  }

  function groupEls(groupId: number): SVGPathElement[] {
    return (puzzle.groups().find((g) => g.id === groupId)?.pieces ?? []).map((p) => pieces[p]);
  }

  svg.addEventListener(
    'pointerdown',
    (ev) => {
      if (drag || done) return;
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      const target = (ev.target as Element).closest?.('.jigsaw-piece') as SVGPathElement | null;
      if (!target) return;
      const g = puzzle.groupOf(Number(target.dataset.piece));
      if (g.locked) return;
      ev.preventDefault();
      const p = toSpace(ev);
      drag = { groupId: g.id, pointerId: ev.pointerId, x: p.x, y: p.y };
      svg.setPointerCapture(ev.pointerId);
      for (const el of groupEls(g.id)) {
        el.classList.add('is-dragging');
        looseLayer.append(el); // on top
      }
    },
    { signal },
  );
  svg.addEventListener(
    'pointermove',
    (ev) => {
      if (!drag || ev.pointerId !== drag.pointerId) return;
      ev.preventDefault();
      const p = toSpace(ev);
      puzzle.moveBy(drag.groupId, p.x - drag.x, p.y - drag.y);
      drag.x = p.x;
      drag.y = p.y;
      place(drag.groupId);
    },
    { signal },
  );
  const end = (ev: PointerEvent) => {
    if (!drag || ev.pointerId !== drag.pointerId) return;
    const { groupId } = drag;
    drag = null;
    if (svg.hasPointerCapture(ev.pointerId)) svg.releasePointerCapture(ev.pointerId);
    for (const el of groupEls(groupId)) el.classList.remove('is-dragging');
    // a snap glides there (CSS transition on transform); the dropped group keeps its id when others join it
    const result = puzzle.drop(groupId);
    placeAll();
    if (result.complete) solved();
  };
  svg.addEventListener('pointerup', end, { signal });
  svg.addEventListener('pointercancel', end, { signal });
  svg.addEventListener('lostpointercapture', end, { signal });

  // ---------- done ----------
  let done = false;
  let holdTimer = 0;
  function solved() {
    if (done) return;
    done = true;
    wrap.classList.add('is-solved');
    title.textContent = JIGSAW_TEXT.solved;
    skip.hidden = true;
    holdTimer = window.setTimeout(() => opts.onSolved(), JIGSAW_PLAY.solvedHoldMs);
  }
  skip.addEventListener(
    'click',
    () => {
      if (!done) opts.onSkip();
    },
    { signal },
  );

  root.append(wrap);
  wrap.focus({ preventScroll: true });

  return {
    element: wrap,
    puzzle,
    destroy() {
      ac.abort();
      window.clearTimeout(holdTimer);
      wrap.remove();
    },
  };
}
