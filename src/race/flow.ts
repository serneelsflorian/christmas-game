// F26 (#101): the course of a race (docs/design/race.md): rules, countdown, the room against the clock, the time to the
// server, the scoreboard, again. It plays the ordinary game (src/game.ts) in the race's room through GameOptions.race, and
// shows the screens of src/race/ui.ts. main.ts fetches this file only for a card that races.
import { createGame, type Game } from '../game.ts';
import { imagesFor } from '../render/manifest.ts';
import { loadImages } from '../render/loader.ts';
import { wantsRendered } from '../render/look.ts';
import { createPictures, type Pictures } from '../render/pictures.ts';
import { planFor, renderedSceneFor, sceneFor, type Scene } from '../scenes.ts';
import type { KeyValueStore } from '../storage.ts';
import { RACE_SCENE } from './config.ts';
import { RACE_DIFFICULTY, raceScene } from './scene.ts';
import { createScores, type Post, type Saved } from './scores.ts';
import type { BoardRow } from './time.ts';
import { countdown, createClock, keepRacePictures, RACE, raceButton, raceLink, showBoard, showPause, showRaceIntro, WAIT_TEXT, type CardHandle, type RaceClock } from './ui.ts';

export interface RaceHost {
  root: HTMLElement;
  token: string;
  /** The player's name, for a board that does not have the player yet. */
  name: string;
  post: Post;
  store: KeyValueStore | null;
  musicButton(): HTMLElement;
  /** Inside a tap: music that is on starts. */
  startMusic(): void;
  /** Takes the card's own room away: from here on there is only the race's. */
  clearCard(): void;
}

export interface Race {
  readonly link: typeof raceLink;
  readonly button: typeof raceButton;
  /** Shows the rules. `back` comes when the player leaves; `cleared`: the card's room is gone (clearCard). */
  open(back: (cleared: boolean) => void): void;
  /** A toast in the race's room; false when it is not there. */
  toast(text: string, ms: number): boolean;
  destroy(): void;
}

interface Room {
  scene: Scene;
  pictures: Pictures | null;
}

/** The last thing glides in and the plate shows the final time, before the scoreboard comes (ms). */
const LOOK_MS = 1100;

export function createRace(h: RaceHost): Race {
  const life = new AbortController();
  const scores = createScores({ post: h.post, token: h.token, store: h.store, signal: life.signal });
  let back: (cleared: boolean) => void = () => {};
  /** The board as last seen; null: never. */
  let known: BoardRow[] | null = null;
  let cards: CardHandle[] = [];
  let loading: AbortController | null = null;
  let room: Room | null = null;
  let game: Game | null = null;
  let clock: RaceClock | null = null;
  let counting: AbortController | null = null;
  let racing = false;
  /** Goes up with every start and leave: what still runs for an older one does nothing. */
  let turn = 0;

  keepRacePictures();
  void scores.flush().then(seen);

  function seen(rows: BoardRow[] | null) {
    known = rows ?? known;
    return rows;
  }
  function closeCards() {
    for (const c of cards.splice(0).reverse()) c.remove();
  }
  function show(card: CardHandle) {
    cards.push(card);
    return () => {
      card.remove();
      cards = cards.filter((c) => c !== card);
    };
  }

  /** The room's pictures, fetched while the rules are read. Without them it is the flat room, as for a card. */
  async function loadRoom(signal: AbortSignal): Promise<void> {
    const flat = raceScene(sceneFor(RACE_SCENE));
    const found = wantsRendered(RACE_SCENE, window.location.search) ? renderedSceneFor(RACE_SCENE) : null;
    let next: Room = { scene: flat, pictures: null };
    if (found?.render) {
      const { render } = found;
      const scene = raceScene(found);
      try {
        const images = await loadImages(imagesFor(render.manifest, planFor(scene, RACE_DIFFICULTY)).map((src) => render.url(src)), { signal });
        if (images) next = { scene, pictures: createPictures(render, images) };
      } catch (e) {
        console.warn('The race has the flat room.', e);
      }
    }
    if (!signal.aborted) room = next;
  }

  function buildRoom({ scene, pictures }: Room): Game {
    return createGame(h.root, {
      scene,
      pictures,
      plan: planFor(scene, RACE_DIFFICULTY),
      intro: true,
      hudEnd: h.musicButton(),
      coach: { shouldShow: () => false, markSeen: () => {} },
      race: {
        onTip: (from) => clock?.add(RACE.tip, h.root, from),
        onWrongSpot: (from) => clock?.add(RACE.wrong, h.root, from),
        onStop: pause,
        onDone: () => void finish(),
      },
    });
  }

  function intro() {
    show(showRaceIntro({
      rows: scores.board().then(seen),
      ready: room ? null : loadRoom((loading = new AbortController()).signal),
      onStart: start,
      onBoard: () => {
        const close = show(showBoard({
          rows: known,
          onRace: () => {
            close();
            start(); // still loading: the rules are back, their button says so
          },
          onBack: () => close(),
        }));
      },
      onBack: leave,
    }));
  }

  function start() {
    if (!room || game) return;
    h.startMusic();
    h.clearCard();
    const built = room;
    room = null;
    try {
      game = buildRoom(built);
    } catch (e) {
      console.warn('The race has the flat room.', e);
      h.root.replaceChildren();
      game = buildRoom({ scene: raceScene(sceneFor(RACE_SCENE)), pictures: null });
    }
    clock = createClock();
    const plate = game.parts.hud.querySelector('.counter-group');
    plate?.classList.add('is-race');
    plate?.querySelector('.counter-row')?.prepend(clock.el);
    closeCards();
    void count();
  }

  async function count() {
    const mine = ++turn;
    counting?.abort();
    counting = new AbortController();
    clock?.reset();
    void scores.flush().then(seen);
    if (!(await countdown(h.root, counting.signal)) || mine !== turn) return;
    clock?.start();
    racing = true;
    game?.begin();
  }

  function again() {
    racing = false;
    closeCards();
    game?.restart(); // the things glide back behind the countdown
    void count();
  }

  function pause() {
    if (!racing || cards.length) return;
    const close = show(showPause({ onOn: () => close(), onAgain: again, onLeave: leave }));
  }

  async function finish() {
    if (!racing || !clock) return;
    const ms = clock.stop();
    const { added } = clock;
    racing = false;
    closeCards();
    const mine = turn;
    const before = known?.find((r) => r.me)?.ms ?? null;
    const slow = window.setTimeout(() => mine === turn && game?.toast(WAIT_TEXT, 6000), LOOK_MS + 400);
    const [answer] = await Promise.all([scores.save(ms), new Promise((r) => window.setTimeout(r, LOOK_MS))]);
    window.clearTimeout(slow);
    if (mine === turn) result(answer, ms, added, before);
  }

  function result(answer: Saved, ms: number, added: number, before: number | null) {
    const saved = answer.kind === 'saved' ? answer : null;
    const later = answer.kind === 'later';
    if (saved) known = saved.rows;
    // the server's best counts; an old one that is worse than this race is still what it was
    const old = saved && saved.best < ms ? saved.best : before !== null && before >= ms ? before : saved ? null : before;
    const mine = turn;
    const close = show(showBoard({
      // refused: this card does not race any more, so there is only the time to show
      rows: saved ? saved.rows : later ? known : [],
      result: { ms, added, before: old, name: h.name },
      saved: !later,
      onRace: again,
      onBack: leave,
      onRetry: later
        ? async () => {
            const next = await scores.save(ms);
            if (mine !== turn || next.kind === 'later') return;
            close();
            result(next, ms, added, before);
          }
        : undefined,
    }));
  }

  function clear() {
    turn++;
    racing = false;
    counting?.abort();
    loading?.abort();
    loading = null;
    room = null;
    clock?.destroy();
    clock = null;
    game?.destroy();
    game = null;
    closeCards();
  }

  function leave() {
    const cleared = game !== null;
    clear();
    back(cleared);
  }

  return {
    link: raceLink,
    button: raceButton,
    open(goBack) {
      if (cards.length || game) return;
      back = goBack;
      intro();
    },
    toast(text, ms) {
      game?.toast(text, ms);
      return game !== null;
    },
    destroy() {
      life.abort();
      clear();
    },
  };
}
