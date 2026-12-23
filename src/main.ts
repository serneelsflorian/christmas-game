import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-ext-400.css';
import '@fontsource/fredoka/latin-ext-500.css';
import '@fontsource/fredoka/latin-ext-600.css';
import './style.css';
// V8 (#74): the new UI. Its fonts (src/look/fonts.css) are only fetched once text uses them, so the old UI never loads them.
import './look/fonts.css';
import './look/ui.css';
import { getToken } from './token.ts';
import { createGame, roomTagText, type Game } from './game.ts';
import { loadLevel, type Loaded } from './level.ts';
import { planFor, renderedSceneFor, sceneFor } from './scenes.ts';
import { wantsNewUi, wantsRendered } from './render/look.ts';
import { loadImages } from './render/loader.ts';
import { imagesFor } from './render/manifest.ts';
import { createPictures, type Pictures } from './render/pictures.ts';
import type { RenderedArt } from './render/registry.ts';
import { customTitle } from './levelConfig.ts';
import { showStartCard, type Played } from './cards.ts';
import { createPresent, type PresentSource } from './present.ts';
import { createReveal, type Reveal } from './reveal.ts';
import { createJigsawSource, createJigsawStep, type JigsawSource, type JigsawStep } from './jigsaw/step.ts';
import { createMusic } from './music/music.ts';
import { deviceStore } from './storage.ts';
import { coachForced, createCoachMemory } from './guide/coach.ts';
import { art, svg } from './assets.ts';

const root = document.getElementById('app');
const PAGE_TITLE = document.title; // index.html's
// V8 (#74): the new UI, live or previewed with ?look=new. Without it the page has no data-ui and looks as before.
if (wantsNewUi(window.location.search)) document.documentElement.dataset.ui = 'new';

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

/** Takes away the room with its reveal and jigsaw step, also a half-built one. */
function clearRoom() {
  jigsaw?.destroy();
  jigsaw = null;
  reveal?.destroy();
  reveal = null;
  game?.destroy();
  game = null;
  if (!root) return;
  root.replaceChildren();
  root.classList.remove('is-rendered');
  root.style.background = '';
}

function teardown() {
  current?.abort();
  clearRoom();
  jigsawSource?.dispose(); // revokes the jigsaw photo's blob: URLs
  jigsawSource = null;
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
  note.textContent = 'Je kaartje wordt geladen…';
  document.body.append(note);
  const loaded: Loaded = await loadLevel(token, ac.signal);
  note.remove();
  if (ac.signal.aborted) return; // a newer link took over
  root.classList.remove('is-loading');
  document.documentElement.dataset.level = loaded.kind === 'recipient' ? 'recipient' : `demo-${loaded.reason}`;

  const level = loaded.level;
  document.title = customTitle(level) || PAGE_TITLE; // F22; a new link in the same tab sets it back
  const demo = loaded.kind === 'demo';
  // Start loading the present (photo fetched and decoded) now, with the level: never on the tap.
  const source = createPresent(level, loaded.kind === 'recipient' ? loaded.fetchPhoto : null, demo);
  present = source;
  // F14: the jigsaw photo too, only when the level has one (otherwise the flow is exactly as before).
  const fetchJigsaw = loaded.kind === 'recipient' ? loaded.fetchJigsaw : null;
  jigsawSource = fetchJigsaw ? createJigsawSource(fetchJigsaw) : null;
  // F11: the recipient's room (an unknown or missing scene id is the living room).
  const flat = sceneFor(level.scene);
  // V1 (#72): its rendered version, when that is live or previewed with ?look=new; null: the flat one, as ever.
  const rendered = wantsRendered(flat.id, window.location.search) ? renderedSceneFor(flat.id) : null;
  let scene = rendered ?? flat;
  // F12: the level's rules for the recipient's difficulty (items, matching, help, decor; difficulty.md).
  let plan = planFor(scene, level.difficulty);

  /** Builds the room, and with it the reveal and the jigsaw step. */
  const build = (pictures: Pictures | null) => {
    game = createGame(root, {
      scene,
      plan,
      pictures,
      intro: true,
      tagName: demo ? 'Voor jou' : roomTagText(level.name),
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
    reveal = createReveal(root, g, source, step ? { interlude: (ctx) => step.interlude(ctx) } : {});
  };

  // A rendered room is built once its images are in. When they do not come, or anything goes wrong on the way, the
  // flat room is built instead (layout and art together). The start card is up meanwhile, its button waits.
  const buildFlat = () => {
    clearRoom();
    scene = flat;
    plan = planFor(flat, level.difficulty);
    build(null);
  };
  const playRendered = async (render: RenderedArt): Promise<Played | null> => {
    let shown = false;
    try {
      if (root) root.style.background = render.manifest.edge;
      const urls = imagesFor(render.manifest, plan).map((src) => render.url(src));
      const images = await loadImages(urls, { signal: ac.signal });
      if (ac.signal.aborted) return null; // a newer link took over
      if (images) {
        build(createPictures(render, images));
        shown = true;
      }
    } catch (e) {
      console.warn('The rendered room could not be built, so this is the flat one.', e);
    }
    if (!shown) buildFlat();
    document.documentElement.dataset.look = shown ? 'rendered' : 'flat';
    return { scene, timeTargetSec: plan.timeTargetSec };
  };
  let ready: Promise<Played> | null = null;
  if (rendered?.render) {
    const { render } = rendered;
    ready = new Promise((resolve) => {
      void playRendered(render).then((played) => {
        if (!played) return;
        ready = null;
        resolve(played);
      });
    });
  } else {
    delete document.documentElement.dataset.look;
    build(null);
  }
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
        game?.begin();
      },
      { jigsaw: fetchJigsaw !== null, musicButton: music.button('card'), ready },
    );
  };
  restartToIntro = intro;
  intro();
}

void start();
// A new link opened in the same tab (only the #fragment changed): load that level instead.
window.addEventListener('hashchange', () => void start());
