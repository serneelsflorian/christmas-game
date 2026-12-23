// V8 (#74): the new UI (docs/design/ui.md). main.ts sets data-ui="new" on <html> (src/render/look.ts wantsNewUi);
// the look is src/look/ui.css. Here: the few places where the new UI needs other markup.
import presentUrl from '../../design/ui/present.webp?url';
import handUrl from '../../design/ui/hand.webp?url';

export const newUi = (): boolean => document.documentElement.dataset.ui === 'new';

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
  /** Room units: where the thing lies, how far the hand drags it, and the size of its box. */
  x: number;
  y: number;
  dx: number;
  dy: number;
  width: number;
  height: number;
}

/** The coach's example: a felt hand drags a copy of one thing from where it lies towards its place. */
export function dragDemo(art: Element | null, p: DemoPath): HTMLElement {
  const demo = document.createElement('div');
  demo.className = 'g-demo';
  demo.setAttribute('aria-hidden', 'true');
  Object.assign(demo.style, { left: `${p.x}px`, top: `${p.y}px` });
  demo.style.setProperty('--dx', `${p.dx}px`);
  demo.style.setProperty('--dy', `${p.dy}px`);
  const move = document.createElement('div');
  move.className = 'g-demo-move';
  if (art) {
    const copy = document.createElement('div');
    copy.className = 'g-demo-thing';
    Object.assign(copy.style, { width: `${p.width}px`, height: `${p.height}px`, margin: `${-p.height / 2}px 0 0 ${-p.width / 2}px` });
    copy.append(art.cloneNode(true));
    move.append(copy);
  }
  move.append(pic('g-demo-hand', handUrl));
  demo.append(move);
  return demo;
}

const GLOW_PX = 3; // canvas px per room unit
const GLOW_PAD = 14; // room units around the picture
const glows = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

/**
 * "What's left": light around a rendered thing, in the thing's own shape. A bright rim, a warm glow and a brown shade
 * outside it, so it shows on dark boards and on the cream rug, in greyscale too. Painted once per picture.
 * `hollow`: only the light around it, for a thing that lies behind the furniture (the light is drawn over it).
 * `img` has its size and place as inline styles (src/render/pictures.ts); the canvas gets the same, plus the pad.
 */
export function shapeGlow(img: HTMLImageElement, hollow: boolean): HTMLCanvasElement | null {
  let c = glows.get(img);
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
    if (hollow) {
      g.shadowColor = 'transparent';
      g.globalCompositeOperation = 'destination-out';
      g.drawImage(shape, 0, 0);
    }
    glows.set(img, c);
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
