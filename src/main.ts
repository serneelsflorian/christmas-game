import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-ext-400.css';
import '@fontsource/fredoka/latin-ext-500.css';
import '@fontsource/fredoka/latin-ext-600.css';
import './style.css';
import { getToken } from './token.ts';
import { createGame, type Game } from './game.ts';
import { itemsFor, loadLevel, type Loaded } from './level.ts';
import { showRevealPlaceholder, showStartCard } from './cards.ts';

const root = document.getElementById('app');

let game: Game | null = null;
let current: AbortController | null = null;
let currentToken: string | null | undefined;
let photoUrl: Promise<string | null> | null = null;

function teardown() {
  current?.abort();
  game?.destroy();
  game = null;
  for (const layer of document.querySelectorAll('.start-layer, .reveal-layer')) layer.remove();
  void photoUrl?.then((u) => u && URL.revokeObjectURL(u));
  photoUrl = null;
}

async function start() {
  if (!root) return;
  const token = getToken();
  if (token === currentToken) return;
  currentToken = token;
  teardown();
  const ac = new AbortController();
  current = ac;
  root.classList.add('is-loading');
  // A small note while the level loads (it fades in after 300 ms, so a fast answer shows nothing).
  const note = document.createElement('p');
  note.className = 'loading-note';
  note.setAttribute('role', 'status');
  note.textContent = 'Loading your card…';
  document.body.append(note);
  const loaded: Loaded = await loadLevel(token, ac.signal);
  note.remove();
  if (ac.signal.aborted) return; // a newer link took over
  root.classList.remove('is-loading');
  document.documentElement.dataset.level = loaded.kind === 'recipient' ? 'recipient' : `demo-${loaded.reason}`;

  const level = loaded.level;
  // Start loading the photo now, so the reveal does not wait for it.
  photoUrl = loaded.kind === 'recipient' ? loaded.photo() : Promise.resolve(null);
  const photo = photoUrl;
  const items = itemsFor(level.difficulty);
  root.classList.add('is-intro');
  game = createGame(root, {
    items,
    intro: true,
    onReveal: () => showRevealPlaceholder(level, photo),
  });
  const g = game;
  showStartCard(level, loaded.kind === 'demo' ? loaded.reason : null, items.length, () => {
    root.classList.remove('is-intro');
    g.begin();
  });
}

void start();
// A new link opened in the same tab (only the #fragment changed): load that level instead.
window.addEventListener('hashchange', () => void start());
