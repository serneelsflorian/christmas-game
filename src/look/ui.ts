// V8 (#74): the new UI (docs/design/ui.md). main.ts sets data-ui="new" on <html> (src/render/look.ts wantsNewUi);
// the look is src/look/ui.css. Here: the few places where the new UI needs other markup.
import presentUrl from '../../design/ui/present.webp?url';
import handUrl from '../../design/ui/hand.webp?url';
import plaqueUrl from '../../design/ui/plaque.webp?url';
import knobRedUrl from '../../design/ui/knob-red.webp?url';
import restartCreamUrl from '../../design/ui/g-restart-cream.webp?url';
import starUrl from '../../design/ui/star.webp?url';
import bulbLitUrl from '../../design/ui/bulb-lit.webp?url';
import noteUrl from '../../design/ui/g-note.webp?url';
import barGreenUrl from '../../design/ui/bar-green.webp?url';
import barCreamUrl from '../../design/ui/bar-cream.webp?url';
import lockUrl from '../../design/ui/lock.webp?url';

export const newUi = (): boolean => document.documentElement.dataset.ui === 'new';

const kept = new Map<string, HTMLImageElement>();
/** Fetches pictures before they are needed and holds on to them; each once per page. */
export function keepPictures(urls: readonly string[]): void {
  for (const src of urls) {
    if (kept.has(src)) continue;
    const i = new Image();
    kept.set(src, i);
    i.onerror = () => kept.delete(src); // asked for again the next time
    i.src = src;
    i.decode().catch(() => {});
  }
}
/** The header's and the guide's other states (armed, all tidy, bulb lit, tip buttons): nothing vanishes at the first tap. */
export const keepControls = (): void =>
  keepPictures([knobRedUrl, restartCreamUrl, plaqueUrl, starUrl, bulbLitUrl, noteUrl, barGreenUrl, barCreamUrl, handUrl, lockUrl]);

function pic(cls: string, src: string): HTMLImageElement {
  const i = document.createElement('img');
  i.className = cls;
  i.alt = '';
  i.src = src;
  i.draggable = false;
  return i;
}

/** The green top half of the folded christmas card, with the big present standing on the fold. */
export function cardFront(): HTMLElement {
  const front = document.createElement('div');
  front.className = 'card-front';
  front.setAttribute('aria-hidden', 'true');
  const shade = document.createElement('i');
  shade.className = 'card-present-shade';
  front.append(shade, pic('card-present', presentUrl));
  return front;
}

export interface DemoPath {
  /** Room units: where the thing lies, the way to its place, and the size of its box. */
  x: number;
  y: number;
  dx: number;
  dy: number;
  width: number;
  height: number;
  /** The clue beside the place (centre and half size), and the light in the thing's shape at the place. */
  cue: { x: number; y: number; r: number } | null;
  spot: HTMLElement | null;
}

function div(cls: string, style: Partial<CSSStyleDeclaration> = {}): HTMLElement {
  const d = document.createElement('div');
  d.className = cls;
  Object.assign(d.style, style);
  return d;
}

/**
 * The coach's example: a felt hand drags a copy of one thing from where it lies onto its place and lets go; the place
 * and the clue beside it light up. Reduced motion (src/look/ui.css): the hand rests on the thing, a dashed line leads
 * to the lit place.
 */
export function dragDemo(art: Element | null, p: DemoPath): HTMLElement {
  const demo = div('g-demo', { left: `${p.x}px`, top: `${p.y}px` });
  demo.setAttribute('aria-hidden', 'true');
  demo.style.setProperty('--dx', `${p.dx}px`);
  demo.style.setProperty('--dy', `${p.dy}px`);
  const d = Math.hypot(p.dx, p.dy);
  const path = div('g-demo-path', { width: `${Math.max(0, d - p.height)}px`, transform: `rotate(${Math.atan2(p.dy, p.dx)}rad) translateX(${p.height * 0.55}px)` });
  demo.append(path);
  if (p.cue) demo.append(div('g-demo-cue', { left: `${p.cue.x - p.x}px`, top: `${p.cue.y - p.y}px`, width: `${2 * p.cue.r}px`, height: `${2 * p.cue.r}px`, margin: `${-p.cue.r}px 0 0 ${-p.cue.r}px` }));
  const spot = div('g-demo-spot', { left: `${p.dx}px`, top: `${p.dy}px` });
  if (p.spot) spot.append(p.spot);
  else spot.append(div('g-demo-ring', { width: `${p.width + 12}px`, height: `${p.height + 12}px`, margin: `${-p.height / 2 - 6}px 0 0 ${-p.width / 2 - 6}px` }));
  demo.append(spot);
  if (art) {
    const move = div('g-demo-move');
    const copy = div('g-demo-thing', { width: `${p.width}px`, height: `${p.height}px`, margin: `${-p.height / 2}px 0 0 ${-p.width / 2}px` });
    copy.append(art.cloneNode(true));
    move.append(copy);
    demo.append(move);
  }
  const hand = div('g-demo-move is-hand');
  hand.append(pic('g-demo-hand', handUrl));
  demo.append(hand);
  return demo;
}

const GLOW_PX = 3; // canvas px per room unit
const GLOW_PAD = 14; // room units around the picture
const glows = { thing: new WeakMap<HTMLImageElement, HTMLCanvasElement>(), spot: new WeakMap<HTMLImageElement, HTMLCanvasElement>() };

/**
 * Light around a rendered thing, in the thing's own shape. A bright rim, a warm glow and a brown shade outside it, so it
 * shows on dark boards and on the cream rug, in greyscale too. Painted once per picture.
 * 'thing': around the thing itself ("What's left"). 'spot': at its empty place (tip 2, the coach): the shape is seen
 * through a thin light. `img` has its size and place as inline styles (src/render/pictures.ts); the canvas gets the
 * same, plus the pad.
 */
export function shapeGlow(img: HTMLImageElement, kind: 'thing' | 'spot'): HTMLCanvasElement | null {
  let c = glows[kind].get(img);
  const at = (k: 'left' | 'top' | 'width' | 'height') => parseFloat(img.style[k]);
  const w = at('width');
  const h = at('height');
  if (!c) {
    const size = (v: number) => Math.round((v + 2 * GLOW_PAD) * GLOW_PX);
    c = Object.assign(document.createElement('canvas'), { width: size(w), height: size(h) });
    const shape = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height });
    const s = shape.getContext('2d', { willReadFrequently: true });
    const g = c.getContext('2d');
    if (!s || !g || !img.complete || !img.naturalWidth) return null;
    s.drawImage(img, GLOW_PAD * GLOW_PX, GLOW_PAD * GLOW_PX, w * GLOW_PX, h * GLOW_PX);
    // the solid thing only: the floor shadow baked into a loose picture is half transparent
    const px = s.getImageData(0, 0, shape.width, shape.height);
    for (let i = 0; i < px.data.length; i += 4) {
      px.data[i] = 255;
      px.data[i + 1] = 244;
      px.data[i + 2] = 208;
      px.data[i + 3] = Math.max(0, Math.min(255, (px.data[i + 3] - 200) * 6));
    }
    s.putImageData(px, 0, 0);
    for (const [colour, blur, times] of [
      ['rgba(58, 26, 6, 0.62)', 33, 2],
      ['rgba(255, 190, 84, 1)', 20, 2],
      ['rgba(255, 238, 184, 1)', 7, 4],
    ] as const) {
      g.shadowColor = colour;
      g.shadowBlur = blur;
      for (let i = 0; i < times; i++) g.drawImage(shape, 0, 0);
    }
    if (kind === 'spot') {
      g.shadowColor = 'transparent';
      g.globalCompositeOperation = 'destination-out';
      g.globalAlpha = 0.72;
      g.drawImage(shape, 0, 0);
    }
    glows[kind].set(img, c);
  }
  c.className = 'g-shape';
  Object.assign(c.style, {
    left: `${at('left') - GLOW_PAD}px`,
    top: `${at('top') - GLOW_PAD}px`,
    width: `${w + 2 * GLOW_PAD}px`,
    height: `${h + 2 * GLOW_PAD}px`,
  });
  return c;
}
