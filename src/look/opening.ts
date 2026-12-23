// V8 (#74): opening the big present in the new UI (docs/design/ui.md, "Reveal"). The lid flies off, tissue springs up in
// warm light, the card slides up out of the box (the box's front stands before it) and comes to you. src/reveal.ts keeps
// the gate, the loading and error states and the timers; it calls popOpen() instead of its own pop.
// Transform and opacity only. The one clip is a still rectangle: the card's lower part is hidden behind the box.
import bodyUrl from '../../design/ui/present-box.webp?url';
import lidUrl from '../../design/ui/present-lid.webp?url';
import tissueUrl from '../../design/ui/present-tissue.webp?url';
import frontUrl from '../../design/ui/present-front.webp?url';
import bowUrl from '../../design/ui/bow.webp?url';
import burstUrl from '../../design/ui/burst.webp?url';
import confettiUrl from '../../design/ui/confetti.webp?url';
import cornersUrl from '../../design/ui/corners.webp?url';
import tableUrl from '../../design/ui/table.webp?url';
import trayUrl from '../../design/ui/tray.webp?url';
import feltUrl from '../../design/ui/tray-felt.webp?url';
import pieceUrl from '../../design/ui/piece.webp?url';
import peekUrl from '../../design/ui/g-peek.webp?url';
import closeUrl from '../../design/ui/g-close.webp?url';
import { keepPictures } from './ui.ts';

const EO = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EIO = 'cubic-bezier(0.65, 0, 0.35, 1)';
const EIN = 'cubic-bezier(0.55, 0, 1, 0.45)';

/** From the lid's jump: input stays blocked this long. */
export const OPEN_MS = 1500;
/** Lower middle of the pictures in the stage box: the present rocks on its bottom edge. */
export const PIVOT = '40.5px 71.5px';

const img = (cls: string, src: string) => `<img class="${cls}" src="${src}" alt="" draggable="false">`;
export const stageMarkup = (): string => img('stage-body', bodyUrl) + img('stage-tissue', tissueUrl) + img('stage-lid', lidUrl);
export const bowMarkup = (): string => img('card-bow', bowUrl);

/** Fetched and decoded while the room is tidied, so nothing of the present is missing at the tap. */
export function preloadOpening(jigsaw: boolean): void {
  keepPictures([bodyUrl, lidUrl, tissueUrl, frontUrl, bowUrl, burstUrl, confettiUrl, cornersUrl, closeUrl]);
  if (jigsaw) keepPictures([tableUrl, trayUrl, feltUrl, pieceUrl, peekUrl]);
}

export interface OpenContext {
  an(el: Element | null | undefined, keys: Keyframe[], o: KeyframeAnimationOptions): Animation | null;
  stage: HTMLElement;
  layer: HTMLElement;
  card: HTMLElement;
  rays: HTMLElement;
  confetti: HTMLElement;
  /** The stage present's centre, its transform, its scale; P: the lid's jump on the opening's timeline (ms). */
  c: { x: number; y: number };
  at: string;
  scale: number;
  P: number;
}

export function popOpen({ an, stage, layer, card, rays, confetti, c, at, scale, P }: OpenContext): void {
  const rim = c.y + 6 * scale; // the front wall's top edge
  const floor = c.y + 28 * scale;
  // the front of the box, in front of the card
  const front = document.createElement('div');
  front.className = 'stage-gift stage-front';
  front.style.transform = at;
  front.innerHTML = img('stage-body', frontUrl);
  stage.after(front);
  an(front, [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: P });

  an(
    stage.querySelector('.stage-lid'),
    [
      { transform: 'none', opacity: 1, easing: EO },
      { transform: 'translate(-20px, -58px) rotate(-24deg)', opacity: 1, offset: 0.45, easing: EIN },
      { transform: 'translate(-66px, 44px) rotate(-82deg)', opacity: 0 },
    ],
    { duration: 860, delay: P },
  );
  an(stage.querySelector('.stage-tissue'), [{ opacity: 0, transform: 'scaleY(.35)' }, { opacity: 1, transform: 'scaleY(1.12)', offset: 0.55 }, { opacity: 1, transform: 'none' }], { duration: 380, delay: P + 40, easing: EO });

  // the light starts inside the box (behind its front, before the back wall and the tissue) and goes up and out only;
  // it sinks with the box and is gone once the card has landed
  const RISE = 640;
  const COME = 540;
  const from = P + 160;
  const out = from + RISE; // the card is clear of the box
  rays.style.top = `${rim + 10}px`;
  an(
    rays,
    [
      { opacity: 0, transform: 'scale(.8, .2)', easing: EO },
      { opacity: 1, transform: 'none', offset: 0.24 },
      { opacity: 0.8, transform: 'scale(1.02, 1.05)', offset: 0.62, easing: 'ease-in' },
      { opacity: 0, transform: 'translateY(90px) scale(1, .9)' },
    ],
    { duration: RISE + COME + 160, delay: P },
  );

  // the card: straight up out of the opening while it is narrower than the box, its lower end behind the front wall;
  // only when all of it is out does it grow and come to you
  const s0 = Math.min(116 / card.offsetWidth, (rim - 34) / card.offsetHeight); // a long card stays on screen
  const h = card.offsetHeight * s0;
  const mid = layer.offsetTop + card.offsetTop + card.offsetHeight / 2;
  const y = (centre: number) => `0 ${centre - mid}px`;
  const D = RISE + COME;
  const clip = `inset(0 0 ${Math.max(0, layer.offsetHeight - floor)}px 0)`;
  an(layer, [{ clipPath: clip }, { clipPath: clip }], { duration: out, fill: 'backwards' });
  an(card, [{ opacity: 0 }, { opacity: 1, offset: 0.01 }, { opacity: 1 }], { duration: D, delay: from });
  an(
    card,
    [
      { translate: y(rim + h / 2 + 8), scale: `${s0}`, rotate: '-0.6deg', easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)' },
      { translate: y(rim - h / 2 - 5), scale: `${s0}`, rotate: '0.8deg', offset: RISE / D, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' },
      { translate: '0 0', scale: '1.025', rotate: '0deg', offset: 0.9, easing: EIO },
      { translate: '0 0', scale: '1', rotate: '0deg' },
    ],
    { duration: D, delay: from },
  );
  // the box has done its work: from here on it lies behind the card (still before the light) and sinks away
  an(front, [{ zIndex: 9 }, { zIndex: 8 }], { duration: 1, delay: out - 1 });
  for (const e of [stage, front]) an(e, [{ translate: '0 0', opacity: 1 }, { translate: '0 60px', opacity: 1, offset: 0.45 }, { translate: '0 210px', opacity: 0 }], { duration: 400, delay: out, easing: 'ease-in', fill: 'forwards' });
  // the paper confetti flies before everything, and falls behind the card once that comes
  an(confetti, [{ zIndex: 10 }, { zIndex: 10, offset: 0.98 }, { zIndex: 7 }], { duration: out + 180 });
  an(card.querySelector('.reveal-actions'), [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: from + D - 80 });

  const tag = card.querySelector('.reveal-tag .name-tag');
  an(
    tag,
    [9, -6, 3.5, -1.5, 0].map((deg, i) => ({ transform: `rotate(${deg}deg)`, easing: EIO, offset: [0, 0.3, 0.56, 0.8, 1][i] })),
    { duration: 1300, delay: out + 120 },
  );
}

/** Bits of cut paper (one picture, eight kinds): thrown out of the box, then they flutter down, turning over. */
export function paperConfetti(host: HTMLElement, cx: number, cy: number, n: number): { el: HTMLElement; keys: Keyframe[]; delay: number; ms: number }[] {
  const out: { el: HTMLElement; keys: Keyframe[]; delay: number; ms: number }[] = [];
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i');
    el.className = 'paper-bit';
    el.style.backgroundPosition = `${-(i % 8) * 26}px 0`;
    host.append(el);
    const rnd = (k: number) => ((i * k) % 97) / 97;
    const side = i % 2 ? 1 : -1;
    const x1 = cx + side * (18 + rnd(53) * 165);
    const y1 = cy - 90 - rnd(37) * 215;
    const fall = 300 + rnd(41) * 260;
    const sway = 16 + rnd(29) * 26;
    const axis = `${(rnd(17) - 0.5).toFixed(2)}, 1, ${(rnd(23) * 0.7).toFixed(2)}`;
    const spin = side * (200 + rnd(71) * 420);
    const size = 0.72 + rnd(61) * 0.5;
    const at = (x: number, y: number, t: number, s = size) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate3d(${axis}, ${(spin * t).toFixed(0)}deg) scale(${s.toFixed(2)})`;
    out.push({
      el,
      delay: (i % 5) * 22,
      ms: 2300 + rnd(43) * 900,
      keys: [
        { transform: at(cx, cy, 0, 0.4), opacity: 0, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' },
        { transform: at(x1, y1, 0.35), opacity: 1, offset: 0.24, easing: 'ease-in-out' },
        { transform: at(x1 + side * sway, y1 + fall * 0.24, 0.55), opacity: 1, offset: 0.48, easing: 'ease-in-out' },
        { transform: at(x1 - side * sway * 0.6, y1 + fall * 0.6, 0.8), opacity: 1, offset: 0.76, easing: 'ease-in-out' },
        { transform: at(x1 + side * sway * 0.5, y1 + fall, 1), opacity: 0 },
      ],
    });
  }
  return out;
}
