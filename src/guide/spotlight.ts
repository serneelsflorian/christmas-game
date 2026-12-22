// F18 lag fix 2: the tip spotlight's layers (docs/design/guide.md 2.3), shared by the tidy-up game and the jigsaw.
// The dim and its soft holes are painted once per tip into <canvas> elements of one canvas pixel per CSS pixel (the
// dim is soft, the GPU scales it up). No SVG mask anywhere: WebKit renders those on the CPU, at full screen
// resolution, every frame anything inside them moves. Everything that animates afterwards (dim in, narrowing, the
// held thing's hole, the fade at the tip's end) is a transform or an opacity on a layer already painted.
import { DIM_ALPHA, DIM_RGB, SOFT_FROM, circleBox, coverRect, narrowStart, patchStops } from './dim.ts';
import type { Circle, Rect } from './geometry.ts';

function canvasAt(cls: string, r: Rect): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.className = cls;
  c.width = Math.max(1, Math.round(r.right - r.left));
  c.height = Math.max(1, Math.round(r.bottom - r.top));
  Object.assign(c.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${c.width}px`, height: `${c.height}px` });
  return c;
}

/** Paints the dim over the whole canvas minus the soft holes and an optional clear rect (all in its parent's px). */
export function paintDim(c: HTMLCanvasElement, holes: Circle[], clear?: Rect): void {
  const g = c.getContext('2d');
  if (!g) return;
  const ox = parseFloat(c.style.left) || 0;
  const oy = parseFloat(c.style.top) || 0;
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = `rgba(${DIM_RGB}, ${DIM_ALPHA})`;
  g.fillRect(0, 0, c.width, c.height);
  // destination-out with a soft disc: the dim left is D x mask; two holes multiply where they meet
  g.globalCompositeOperation = 'destination-out';
  for (const h of holes) {
    const x = h.cx - ox;
    const y = h.cy - oy;
    if (h.r <= 0) continue;
    const grad = g.createRadialGradient(x, y, 0, x, y, h.r);
    grad.addColorStop(0, '#000');
    grad.addColorStop(SOFT_FROM, '#000');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, h.r, 0, 2 * Math.PI);
    g.fill();
  }
  if (clear) g.clearRect(clear.left - ox, clear.top - oy, clear.right - clear.left, clear.bottom - clear.top);
  g.globalCompositeOperation = 'source-over';
}

/** A canvas over `r` with the dim, its holes and an optional clear rect, painted now. */
export function dimLayer(cls: string, r: Rect, holes: Circle[], clear?: Rect): HTMLCanvasElement {
  const c = canvasAt(cls, r);
  paintDim(c, holes, clear);
  return c;
}

/** The patch that fills `hole` again (dim.ts patchAlpha): fading it in is the hole fading out. */
export function patchLayer(cls: string, hole: Circle): HTMLCanvasElement {
  const b = circleBox(hole);
  const r = { left: Math.floor(b.left) - 1, top: Math.floor(b.top) - 1, right: Math.ceil(b.right) + 1, bottom: Math.ceil(b.bottom) + 1 };
  const c = canvasAt(cls, r);
  const g = c.getContext('2d');
  if (!g) return c;
  const x = hole.cx - r.left;
  const y = hole.cy - r.top;
  const grad = g.createRadialGradient(x, y, 0, x, y, hole.r);
  for (const s of patchStops()) grad.addColorStop(s.offset, `rgba(${DIM_RGB}, ${s.alpha})`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, hole.r, 0, 2 * Math.PI);
  g.fill();
  return c;
}

/**
 * The narrowing (the light moves and shrinks from `from` onto `to`): a box clipping to `win`, holding one canvas
 * painted with the end hole only, scaled and moved by a composited transform from `from` to rest. Returns the box
 * and its animation (null when `dur` is 0: the box is at rest at once).
 */
export function narrowLayer(win: Rect, from: Circle, to: Circle, dur: number, easing: string): { el: HTMLElement; anim: Animation | null } {
  const box = document.createElement('div');
  box.className = 'g-dim-window';
  Object.assign(box.style, { left: `${win.left}px`, top: `${win.top}px`, width: `${win.right - win.left}px`, height: `${win.bottom - win.top}px` });
  const local = (c: Circle): Circle => ({ cx: c.cx - win.left, cy: c.cy - win.top, r: c.r });
  const f = local(from);
  const t = local(to);
  const cover = coverRect({ left: 0, top: 0, right: win.right - win.left, bottom: win.bottom - win.top }, f, t);
  const c = dimLayer('g-dim-moving', cover, [t]);
  box.append(c);
  if (dur <= 0) return { el: box, anim: null };
  const s = narrowStart(f, t);
  // scale about the end hole's centre, in the canvas's own px
  c.style.transformOrigin = `${t.cx - cover.left}px ${t.cy - cover.top}px`;
  const anim = c.animate([{ transform: `translate(${s.dx}px, ${s.dy}px) scale(${s.k})` }, { transform: 'none' }], { duration: dur, easing });
  return { el: box, anim };
}
