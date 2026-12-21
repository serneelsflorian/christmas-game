import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-ext-400.css';
import '@fontsource/fredoka/latin-ext-500.css';
import '@fontsource/fredoka/latin-ext-600.css';
import './style.css';
import { getToken } from './token.ts';
import { createGame } from './game.ts';
import { art, svg } from './assets.ts';

// The token is parsed (for F6) but never shown.
const token = getToken();
document.documentElement.dataset.hasToken = token ? 'true' : 'false';

const root = document.getElementById('app');
if (root) {
  createGame(root, { onReveal: showRevealPlaceholder });
}

// F7 replaces this with the real reveal card (it can also listen for the 'reveal' event on #app).
function showRevealPlaceholder() {
  if (document.querySelector('.reveal-layer')) return;
  const layer = document.createElement('div');
  layer.className = 'reveal-layer';
  layer.innerHTML = `<section class="reveal-card" role="dialog" aria-modal="true" aria-labelledby="reveal-title">
      ${svg(art.cardBow, 'class="card-bow" width="120" height="64"')}
      <p class="eyebrow">You tidied it all</p>
      <h2 id="reveal-title">Your present</h2>
      <p class="body">It is still being wrapped. Check back soon.</p>
      <button class="btn-secondary" type="button">Back to the room</button>
    </section>`;
  const btn = layer.querySelector('button')!;
  btn.addEventListener('click', () => layer.remove());
  document.body.append(layer);
  btn.focus();
}
