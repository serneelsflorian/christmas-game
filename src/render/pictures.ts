// V1 (#72): the DOM of a rendered scene, from its manifest and its decoded images. The game (src/game.ts) decides what
// stands where and in which state; the look per state is CSS (src/style.css, "rendered scenes"). The decoded <img>
// elements themselves go into the page, so an image is never fetched or decoded again.
import type { ItemDef, PlayDef } from '../rules.ts';
import type { Images } from './loader.ts';
import { flameOrigin, flameScale, looseImage, shadowImage, type Img, type Pair, type Rect } from './manifest.ts';
import type { RenderedArt } from './registry.ts';

export interface Pictures {
  /** Colour behind the room, seen on wide screens. */
  edge: string;
  room(): HTMLElement[];
  front(): HTMLElement[];
  /** The flames, above the room; `at` sets their size for a progress of 0 to 1. */
  flames(): { els: HTMLElement[]; at(progress: number): void };
  /** The light of a target.lit id, off until it gets .is-on. */
  lit(id: string): HTMLElement;
  /** `under`: shadows (not part of the item's own sway); `art`: the poses, bottom to top. */
  item(play: PlayDef): { under: HTMLElement; art: HTMLElement[]; hasLoose: boolean };
  decor(def: ItemDef): HTMLElement[];
  ghost(def: ItemDef): HTMLElement[];
}

const PX = 3; // canvas px per room unit (ghosts, the lock veil)
const LOCK_VEIL = 'rgba(112, 98, 106, 0.34)';
const GHOST = { pad: 4, line: 2, edge: 1, dash: 5 };

function place<E extends HTMLElement>(e: E, [x, y, w, h]: Rect, cls: string): E {
  e.className = `pic ${cls}`;
  Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  return e;
}

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = Math.round(w * PX);
  c.height = Math.round(h * PX);
  const g = c.getContext('2d');
  g?.scale(PX, PX);
  return [c, g];
}

/** The image's silhouette in one colour. */
function silhouette(img: HTMLImageElement, w: number, h: number, colour: string): HTMLCanvasElement {
  const [c, g] = canvasOf(w, h);
  if (g) {
    g.drawImage(img, 0, 0, w, h);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = colour;
    g.fillRect(0, 0, w, h);
  }
  return c;
}

/** The solid part of an image in one colour: the thing itself, without the soft floor shadow baked in with it. */
function solidSilhouette(img: HTMLImageElement, w: number, h: number, colour: string): HTMLCanvasElement {
  const c = silhouette(img, w, h, '#000');
  const g = c.getContext('2d');
  if (!g) return c;
  const px = g.getImageData(0, 0, c.width, c.height);
  // alpha 200 to 250 becomes 0 to 255, so the edge stays smooth
  for (let i = 3; i < px.data.length; i += 4) px.data[i] = (px.data[i] - 200) * 5.1;
  g.putImageData(px, 0, 0);
  g.fillStyle = colour;
  g.fillRect(0, 0, w, h); // still source-in
  return c;
}

/**
 * A ghost from the alpha of an image: a fill, a rim just outside it (dashed at rest) and a thin dark edge around the
 * rim. Light rim and dark edge together show on the tree, on wood and on a light wall alike.
 */
function ghostCanvas(img: HTMLImageElement, w: number, h: number, look: { fill: string; rim: string; edge: string; dashed: boolean }): HTMLCanvasElement {
  const { pad, line, edge, dash } = GHOST;
  const W = w + 2 * pad;
  const H = h + 2 * pad;
  const [c, g] = canvasOf(W, H);
  if (!g) return c;
  /** The silhouette in one colour, drawn around itself: `r` units bigger on all sides. */
  const grown = (r: number, colour: string) => {
    const shape = silhouette(img, w, h, colour);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 2 * Math.PI;
      g.drawImage(shape, pad + r * Math.cos(a), pad + r * Math.sin(a), w, h);
    }
  };
  grown(line + edge, look.edge);
  grown(line, look.rim);
  g.globalCompositeOperation = 'destination-out';
  g.drawImage(silhouette(img, w, h, '#000'), pad, pad, w, h);
  if (look.dashed) {
    const n = Math.max(6, Math.round((w + h) / (2 * dash)));
    const step = Math.PI / n;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      g.moveTo(W / 2, H / 2);
      g.arc(W / 2, H / 2, W + H, 2 * i * step, (2 * i + 1) * step);
    }
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  g.drawImage(silhouette(img, w, h, look.fill), pad, pad, w, h);
  return c;
}

export function createPictures(art: RenderedArt, images: Images): Pictures {
  const m = art.manifest;
  const used = new Set<HTMLImageElement>();
  const decoded = (src: string): HTMLImageElement => {
    const img = images.get(art.url(src));
    if (!img) throw new Error(`Image not loaded: ${src}`);
    return img;
  };
  /** The decoded element itself, or a copy when an image is shown in two places. */
  const take = (src: string): HTMLImageElement => {
    const img = decoded(src);
    if (used.has(img)) return img.cloneNode() as HTMLImageElement;
    used.add(img);
    return img;
  };
  const pic = (i: Img, cls: string) => place(take(i.src), i.rect, cls);
  const pair = (p: Pair) => [place(take(p.off), p.rect, 'pic-off'), place(take(p.on), p.rect, 'pic-on')];

  return {
    edge: m.edge,
    room: () => pair(m.room),
    front: () => pair(m.front),
    flames() {
      const list = m.flames ?? [];
      const els = list.map((f) => {
        const e = pic(f, 'pic-flame');
        const [x, y] = flameOrigin(f);
        e.style.transformOrigin = `${x}px ${y}px`;
        return e;
      });
      return { els, at: (progress) => els.forEach((e, i) => (e.style.transform = `scale(${flameScale(list[i], progress)})`)) };
    },
    lit: (id) => pic(m.lit[id], 'pic-lit'),
    item(play) {
      const { def, start } = play;
      const a = m.items[def.id];
      const under = document.createElement('div');
      under.className = 'pic-under';
      Object.assign(under.style, { width: `${def.width}px`, height: `${def.height}px`, margin: `${-def.height / 2}px 0 0 ${-def.width / 2}px` });
      const lift = document.createElement('div');
      lift.className = 'pic-lift';
      under.append(lift);
      const shadow = shadowImage(a, def);
      if (shadow) under.append(pic(shadow, 'pic-shadow'));

      const out: HTMLElement[] = [pic(a.upright, 'pic-up')];
      const loose = looseImage(a, play);
      /** Turned back by the start's rotation around the item's centre: at rest it lies exactly as rendered. */
      const unturn = (e: HTMLElement, [x, y]: Rect) =>
        Object.assign(e.style, { rotate: `${-start.rotation}deg`, transformOrigin: `${def.width / 2 - x}px ${def.height / 2 - y}px` });
      if (loose) {
        const e = pic(loose, 'pic-loose');
        unturn(e, loose.rect);
        out.push(e);
      }
      if (def.locked) {
        const at = loose ?? a.upright;
        const veil = place(solidSilhouette(decoded(at.src), at.rect[2], at.rect[3], LOCK_VEIL), at.rect, 'pic-veil');
        if (loose) unturn(veil, loose.rect);
        out.push(veil);
      }
      if (def.last && a.open) out.push(pic(a.open, 'pic-open'));
      return { under, art: out, hasLoose: loose !== null };
    },
    decor(def) {
      const a = m.items[def.id];
      const shadow = shadowImage(a, def);
      return [...(shadow ? [pic(shadow, 'pic-decor-shadow')] : []), pic(a.upright, 'pic-decor')];
    },
    ghost(def) {
      const { src, rect } = m.items[def.id].ghost ?? m.items[def.id].upright;
      const [x, y, w, h] = rect;
      const p = GHOST.pad;
      const at: Rect = [x - p, y - p, w + 2 * p, h + 2 * p];
      const img = decoded(src);
      return [
        place(ghostCanvas(img, w, h, { fill: 'rgba(255, 248, 238, 0.55)', rim: '#FFF8EE', edge: '#3B2A2F', dashed: true }), at, 'ghost-rest'),
        place(ghostCanvas(img, w, h, { fill: 'rgba(246, 205, 96, 0.8)', rim: '#F2B632', edge: '#7A4E0E', dashed: false }), at, 'ghost-on'),
      ];
    },
  };
}
