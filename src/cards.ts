// F6: the start card (style guide section 10). The reveal card is F7's (src/reveal.ts).
// Every recipient-provided text goes in through textContent, never innerHTML.
import { art, svg } from './assets.ts';
import type { DemoReason } from './level.ts';
import type { LevelData } from './levelConfig.ts';
import { artFor, type Scene } from './scenes.ts';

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
    strip.insertAdjacentHTML('beforeend', svg(artFor(scene, d.art), `width="${w.toFixed(1)}" height="${THUMB_HEIGHT}"`));
  }
  return strip;
}

/**
 * Shows the start card over the room. `demo` is null for a recipient's own level.
 * onStart runs when "Start tidying" is tapped, after the card is gone.
 */
/**
 * The caption says how long the card takes: a short level about a minute, the full tidy-up about
 * 2 minutes (F12 updates this to 3 with its longer tidy-up), and about 5 when the recipient has a
 * jigsaw after it (F14, style guide 14.3).
 */
export function startCaption(short: boolean, jigsaw: boolean): string {
  if (jigsaw) return 'Takes about 5 minutes.';
  return short ? 'Takes about a minute.' : 'Takes about 2 minutes.';
}

export interface StartCardExtras {
  /** F14: this recipient has a jigsaw photo. */
  jigsaw?: boolean;
  /** F15: the card's own music toggle (top-right corner), after the caption in the DOM. */
  musicButton?: HTMLElement;
}

export function showStartCard(
  lv: LevelData,
  scene: Scene,
  demo: DemoReason | null,
  itemCount: number,
  onStart: () => void,
  extras: StartCardExtras = {},
): void {
  const layer = node('div', 'card-layer start-layer');
  const card = node('section', 'card start-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'start-title');
  card.insertAdjacentHTML('beforeend', svg(art.cardBow, 'class="card-bow" width="120" height="64"'));
  const personal = demo === null && lv.name !== '';
  card.append(node('p', 'eyebrow', personal ? 'A christmas card for' : 'A christmas card'));
  const title = node('h1', 'card-title', personal ? `Merry Christmas, ${lv.name}!` : 'Merry Christmas!');
  title.id = 'start-title';
  card.append(title);
  card.append(node('p', 'card-body', lv.greeting.trim() || scene.config.defaultGreeting));
  card.append(thumbs(scene));
  const note = demo ? DEMO_NOTES[demo] : null;
  if (note) card.append(node('p', 'card-note', note));
  const btn = node('button', 'btn btn-primary', 'Start tidying');
  btn.type = 'button';
  card.append(btn);
  card.append(node('p', 'caption', startCaption(itemCount < scene.layout.items.length, extras.jigsaw === true)));
  if (extras.musicButton) card.append(extras.musicButton);
  layer.append(card);
  btn.addEventListener('click', () => {
    layer.remove();
    onStart();
  });
  document.body.append(layer);
  // Move focus into the dialog without lighting up the button's focus ring on a phone.
  card.tabIndex = -1;
  card.focus({ preventScroll: true });
}
