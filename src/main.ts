import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-ext-400.css';
import '@fontsource/fredoka/latin-ext-500.css';
import '@fontsource/fredoka/latin-ext-600.css';
import './style.css';
import { getToken } from './token.ts';
import { createGame, roomTagText, type Game } from './game.ts';
import { loadLevel, type Loaded } from './level.ts';
import { planFor, sceneFor } from './scenes.ts';
import { showStartCard } from './cards.ts';
import { createPresent, type PresentSource } from './present.ts';
import { createReveal, type Reveal } from './reveal.ts';
import { createJigsawSource, createJigsawStep, type JigsawSource, type JigsawStep } from './jigsaw/step.ts';
import { createMusic } from './music/music.ts';
import { deviceStore } from './storage.ts';
import { coachForced, createCoachMemory } from './guide/coach.ts';
import { art, svg } from './assets.ts';

const root = document.getElementById('app');

let game: Game | null = null;
let current: AbortController | null = null;
let currentToken: string | null | undefined;
let present: PresentSource | null = null;
let reveal: Reveal | null = null;
let jigsawSource: JigsawSource | null = null;
let jigsaw: JigsawStep | null = null;
let restartToIntro: (() => void) | null = null;

// F15: one music setting for the whole page; it survives "Play again" and a new link in the tab.
// Its toast goes to the jigsaw while that shows, otherwise to the room.
const music = createMusic({
  store: deviceStore(),
  icons: { on: svg(art.iconMusicOn, 'width="24" height="24"'), off: svg(art.iconMusicOff, 'width="24" height="24"') },
  toast: (text, ms) => {
    if (!jigsaw?.toast(text, ms)) game?.toast(text, ms);
  },
});

// F18: the first-play coach shows once per device per mode, for the room and the jigsaw alike; the page's
// ?coach flag (/play/?coach#<token>) shows it again as on a fresh device. One memory for the whole page, so
// "Play again" and a new link in the tab remember it even when storage is blocked (src/guide/coach.ts).
const coach = createCoachMemory(deviceStore(), coachForced(window.location.search));

function teardown() {
  current?.abort();
  jigsaw?.destroy();
  jigsaw = null;
  jigsawSource?.dispose(); // revokes the jigsaw photo's blob: URLs
  jigsawSource = null;
  reveal?.destroy();
  reveal = null;
  game?.destroy();
  game = null;
  for (const layer of document.querySelectorAll('.start-layer')) layer.remove();
  present?.dispose(); // revokes the photo's blob: URL
  present = null;
  restartToIntro = null;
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
  const demo = loaded.kind === 'demo';
  // Start loading the present (photo fetched and decoded) now, with the level: never on the tap.
  present = createPresent(level, loaded.kind === 'recipient' ? loaded.fetchPhoto : null, demo);
  // F14: the jigsaw photo too, only when the level has one (otherwise the flow is exactly as before).
  const fetchJigsaw = loaded.kind === 'recipient' ? loaded.fetchJigsaw : null;
  jigsawSource = fetchJigsaw ? createJigsawSource(fetchJigsaw) : null;
  // F11: the recipient's room (an unknown or missing scene id is the living room).
  const scene = sceneFor(level.scene);
  // F12: the level's rules for the recipient's difficulty (items, matching, help, decor; difficulty.md).
  const plan = planFor(scene, level.difficulty);
  game = createGame(root, {
    scene,
    plan,
    intro: true,
    tagName: demo ? 'For you' : roomTagText(level.name),
    hudEnd: music.button('hud'),
    coach,
    onReveal: () => reveal?.open(),
    onRestart: () => {
      reveal?.reset();
      jigsaw?.reset();
      restartToIntro?.();
    },
  });
  const g = game;
  // F14: with a jigsaw photo, F7's gate hands over to the jigsaw; solving it opens the present.
  if (jigsawSource) jigsaw = createJigsawStep(jigsawSource, {
      difficulty: level.difficulty,
      token,
      musicButton: () => music.button('hud'),
      icons: {
        peek: svg(art.iconPeek, 'width="24" height="24"'),
        piece: svg(art.iconPiece, 'width="24" height="24"'),
        check: svg(art.iconCheck, 'width="24" height="24"'),
        sparkle: svg(art.sparkle, 'width="100%" height="100%"'),
        lock: svg(art.badgeLock, 'width="20" height="20"'),
        hint: svg(art.iconHint, 'width="24" height="24"'),
        hintLit: svg(art.iconHintLit, 'width="24" height="24"'),
        how: svg(art.iconHow, 'width="24" height="24"'),
        edge: svg(art.iconEdge, 'width="24" height="24"'),
      },
      coach,
    });
  const step = jigsaw;
  reveal = createReveal(root, g, present, step ? { interlude: (ctx) => step.interlude(ctx) } : {});
  // The start card shows on the first visit and again after every restart (same level, same
  // preloaded present: no new API call).
  const intro = () => {
    root.classList.add('is-intro');
    showStartCard(
      level,
      scene,
      loaded.kind === 'demo' ? loaded.reason : null,
      plan.timeTargetSec,
      () => {
        music.startIfOn(); // inside the tap: music that is on (the default, F21) starts now, never on load
        root.classList.remove('is-intro');
        g.begin();
      },
      { jigsaw: fetchJigsaw !== null, musicButton: music.button('card') },
    );
  };
  restartToIntro = intro;
  intro();
}

void start();
// A new link opened in the same tab (only the #fragment changed): load that level instead.
window.addEventListener('hashchange', () => void start());
