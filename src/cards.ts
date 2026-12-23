// F6: the start card (style guide section 10). The reveal card is F7's (src/reveal.ts).
// Every recipient-provided text goes in through textContent, never innerHTML.
import { art, svg } from './assets.ts';
import type { DemoReason } from './level.ts';
import type { LevelData } from './levelConfig.ts';
import { artFor, type Scene } from './scenes.ts';
import { timeCaption } from './rules.ts';
import { cardFront, newUi } from './look/ui.ts';

const START = 'Start tidying';
const WAITING = 'Getting the room ready…';

// F11: the default greeting and the item strip come from the scene (scene.json defaultGreeting, startThumbs).
const THUMB_HEIGHT = 28;

const DEMO_NOTES: Record<DemoReason, string | null> = {
  none: null,
  invalid: 'This link does not open a personal card, so this is the demo. Check the link or scan the QR code again.',
  unknown: 'This link does not open a personal card, so this is the demo. Check the link or scan the QR code again.',
  unavailable: 'Your card could not be loaded just now, so this is the demo. Try again in a little while.',
};

function node<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function thumbs(scene: Scene): HTMLElement {
  const strip = node('div', 'thumbs');
  strip.setAttribute('aria-hidden', 'true');
  for (const id of scene.config.startThumbs) {
    const d = scene.layout.items.find((i) => i.id === id);
    if (!d) continue;
    const w = (THUMB_HEIGHT * d.width) / d.height;
    if (scene.render) {
      // V1: the rendered item; its image sticks out of the item's box, the strip is spaced by the box as below
      const { src, rect } = scene.render.manifest.items[id].upright;
      const s = THUMB_HEIGHT / d.height;
      const [x, y, iw, ih] = rect.map((v) => v * s);
      const img = node('img', 'thumb-pic');
      img.alt = '';
      img.src = scene.render.url(src);
      Object.assign(img.style, { width: `${iw}px`, height: `${ih}px`, margin: `${y}px ${w - x - iw}px ${THUMB_HEIGHT - y - ih}px ${x}px` });
      strip.append(img);
      continue;
    }
    strip.insertAdjacentHTML('beforeend', svg(artFor(scene, d.art), `width="${w.toFixed(1)}" height="${THUMB_HEIGHT}"`));
  }
  return strip;
}

/**
 * Shows the start card over the room. `demo` is null for a recipient's own level.
 * onStart runs when "Start tidying" is tapped, after the card is gone.
 */
/**
 * The caption says how long the card takes: the mode's time target (F12, difficulty.md section 1:
 * normal about 3 minutes, easy about a minute), or about 5 minutes when the recipient has a jigsaw
 * after the tidy-up (F14, style guide 14.3).
 */
export function startCaption(timeTargetSec: number, jigsaw: boolean): string {
  return jigsaw ? 'Takes about 5 minutes.' : timeCaption(timeTargetSec);
}

export interface StartCardExtras {
  /** F14: this recipient has a jigsaw photo. */
  jigsaw?: boolean;
  /** F15: the card's own music toggle (top-right corner), after the caption in the DOM. */
  musicButton?: HTMLElement;
  /**
   * V1: the room is still loading (a rendered scene's images). The button waits until this resolves with what will be
   * played: this scene, or its flat version when the images did not come. It never rejects.
   */
  ready?: Promise<Played> | null;
}

export interface Played {
  scene: Scene;
  timeTargetSec: number;
}

export function showStartCard(
  lv: LevelData,
  scene: Scene,
  demo: DemoReason | null,
  timeTargetSec: number,
  onStart: () => void,
  extras: StartCardExtras = {},
): void {
  const layer = node('div', 'card-layer start-layer');
  const card = node('section', 'card start-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'start-title');
  // V8 (#74): the new UI is a folded card: the green half with the present, and the paper half that carries the text
  const fresh = newUi();
  const page = fresh ? node('div', 'card-sheet') : card;
  if (fresh) card.append(cardFront(), page);
  else card.insertAdjacentHTML('beforeend', svg(art.cardBow, 'class="card-bow" width="120" height="64"'));
  const personal = demo === null && lv.name !== '';
  page.append(node('p', 'eyebrow', personal ? (fresh ? 'A christmas card for you' : 'A christmas card for') : 'A christmas card'));
  const title = node('h1', 'card-title', personal ? `Merry Christmas, ${lv.name}!` : 'Merry Christmas!');
  title.id = 'start-title';
  if (fresh && personal) {
    // the greeting stays in one piece, the name on the line below it
    title.replaceChildren(node('span', 'title-line', 'Merry Christmas,'), ' ', node('span', 'title-line', `${lv.name}!`));
  }
  page.append(title);
  const greeting = (sc: Scene) => lv.greeting.trim() || sc.config.defaultGreeting;
  const body = node('p', 'card-body', greeting(scene));
  page.append(body);
  const strip = thumbs(scene);
  if (!fresh) page.append(strip);
  const note = demo ? DEMO_NOTES[demo] : null;
  if (note) page.append(node('p', 'card-note', note));
  const btn = node('button', 'btn btn-primary', START);
  btn.type = 'button';
  page.append(btn);
  const caption = node('p', 'caption', startCaption(timeTargetSec, extras.jigsaw === true));
  let waiting = false;
  const { ready } = extras;
  if (ready) {
    // aria-disabled, not disabled: the button keeps its place in the tab order (and the focus) while it waits
    waiting = true;
    btn.textContent = WAITING;
    btn.classList.add('is-waiting');
    btn.setAttribute('aria-disabled', 'true');
    const live = node('p', 'sr-only');
    live.setAttribute('role', 'status');
    page.append(live);
    // a status is read out when its text changes, not when it arrives with text in it
    window.setTimeout(() => {
      if (waiting) live.textContent = WAITING;
    }, 100);
    void ready.then((played) => {
      waiting = false;
      btn.textContent = START;
      btn.classList.remove('is-waiting');
      btn.removeAttribute('aria-disabled');
      live.textContent = 'The room is ready.';
      if (played.scene !== scene) {
        body.textContent = greeting(played.scene);
        strip.replaceWith(thumbs(played.scene));
        caption.textContent = startCaption(played.timeTargetSec, extras.jigsaw === true);
      }
    });
  }
  page.append(caption);
  if (extras.musicButton) card.append(extras.musicButton);
  layer.append(card);
  btn.addEventListener('click', () => {
    if (waiting) return;
    layer.remove();
    onStart();
  });
  document.body.append(layer);
  // Move focus into the dialog without lighting up the button's focus ring on a phone.
  card.tabIndex = -1;
  card.focus({ preventScroll: true });
}
