// F6: the start card (style guide section 10). The reveal card is F7's (src/reveal.ts).
// Every recipient-provided text goes in through textContent, never innerHTML.
import level from '../design/targets.json';
import { art, artFor, svg } from './assets.ts';
import type { DemoReason } from './level.ts';
import type { LevelData } from './levelConfig.ts';

export const DEFAULT_GREETING =
  'The party was lovely, but the living room is a mess. Put everything back in its place and your present will be waiting under the tree.';

const THUMB_IDS = ['bauble-red', 'book-green', 'mug-cocoa', 'stocking-red', 'gift-small'];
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

function thumbs(): HTMLElement {
  const strip = node('div', 'thumbs');
  strip.setAttribute('aria-hidden', 'true');
  for (const id of THUMB_IDS) {
    const d = level.items.find((i) => i.id === id);
    if (!d) continue;
    const w = (THUMB_HEIGHT * d.width) / d.height;
    strip.insertAdjacentHTML('beforeend', svg(artFor(d.art), `width="${w.toFixed(1)}" height="${THUMB_HEIGHT}"`));
  }
  return strip;
}

/**
 * Shows the start card over the room. `demo` is null for a recipient's own level.
 * onStart runs when "Start tidying" is tapped, after the card is gone.
 */
export function showStartCard(lv: LevelData, demo: DemoReason | null, itemCount: number, onStart: () => void): void {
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
  card.append(node('p', 'card-body', lv.greeting.trim() || DEFAULT_GREETING));
  card.append(thumbs());
  const note = demo ? DEMO_NOTES[demo] : null;
  if (note) card.append(node('p', 'card-note', note));
  const btn = node('button', 'btn btn-primary', 'Start tidying');
  btn.type = 'button';
  card.append(btn);
  card.append(node('p', 'caption', itemCount < level.items.length ? 'Takes about a minute.' : 'Takes about 2 minutes.'));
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
