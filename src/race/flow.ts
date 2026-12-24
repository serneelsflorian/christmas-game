// F26 (#101): the course of a race (docs/design/race.md): rules, countdown, the room against the clock, the time to the
// server, the scoreboard, again. It plays the ordinary game (src/game.ts) in the race's room through GameOptions.race, and
// shows the screens of src/race/ui.ts. main.ts fetches this file only for a card that races.
import { createGame, type Game } from '../game.ts';
import { imagesFor } from '../render/manifest.ts';
import { loadImages } from '../render/loader.ts';
import { createPictures, type Pictures } from '../render/pictures.ts';
import { planFor, type Scene } from '../scenes.ts';
import type { KeyValueStore } from '../storage.ts';
import { RACE_SCENE } from './config.ts';
import { sceneTextsFor } from '../wishes.ts';
import { raceRoom } from './room.ts';
import { RACE_DIFFICULTY, raceScene } from './scene.ts';
import { afterRace, bestBefore, createScores, type Post, type Saved } from './scores.ts';
import type { BoardRow, RaceResult } from './time.ts';
import { countdown, createClock, keepRacePictures, RACE, raceButton, raceLink, showBoard, showPause, showRaceIntro, WAIT_TEXT, type CardHandle, type RaceClock } from './ui.ts';

export interface RaceHost {
  root: HTMLElement;
  token: string;
  /** The player's name, for a board that does not have the player yet. */
  name: string;
  /** F28: a card with only christmas wishes: the workshop's things have their names without "cadeau". */
  noPresent?: boolean;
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
  pictures: Pictures;
}

/**
 * Between the last thing and the scoreboard (ms): it glides in, the plate shows the final time, and what the room keeps for
 * the end (flames with `from: 1` in render.json) shows itself. With reduced motion too: it is time to look, not a motion.
 */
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
  /** The card's own room is gone. */
  let cleared = false;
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

  /** The room's pictures, fetched while the rules are read. False: they did not come, and without them there is no race: a
   * flat room is another mess, so another race. */
  async function loadRoom(): Promise<boolean> {
    loading?.abort();
    const { signal } = (loading = new AbortController());
    try {
      const found = raceRoom(RACE_SCENE);
      if (!found?.render) throw new Error(`No rendered room: ${RACE_SCENE}`);
      const { render } = found;
      const scene = sceneTextsFor(raceScene(found), h.noPresent);
      const images = await loadImages(imagesFor(render.manifest, planFor(scene, RACE_DIFFICULTY)).map((src) => render.url(src)), { signal });
      if (images && !signal.aborted) room = { scene, pictures: createPictures(render, images) };
    } catch (e) {
      console.warn("The race's room could not be loaded.", e);
    }
    return room !== null;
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

  function intro(ready: Promise<boolean> | null = room ? null : loadRoom()) {
    const closeIntro = show(showRaceIntro({
      rows: scores.board().then(seen),
      ready,
      onStart: start,
      onRetry: () => {
        closeIntro();
        intro();
      },
      onBoard: () => {
        const close = show(showBoard({
          rows: known,
          onRace: () => {
            close();
            start(); // still loading, or failed: the rules are back, and say so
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
    cleared = true;
    const built = room;
    room = null;
    try {
      game = buildRoom(built);
    } catch (e) {
      console.warn("The race's room could not be built.", e);
      h.root.replaceChildren();
      closeCards();
      return intro(Promise.resolve(false));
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
    const before = bestBefore(known, scores.waiting);
    const slow = window.setTimeout(() => mine === turn && game?.toast(WAIT_TEXT, 6000), LOOK_MS + 400);
    const [answer] = await Promise.all([scores.save(ms), new Promise((r) => window.setTimeout(r, LOOK_MS))]);
    window.clearTimeout(slow);
    if (mine === turn) result(answer, { ms, added, before, name: h.name });
  }

  function result(answer: Saved, race: RaceResult) {
    if (answer.kind === 'saved') known = answer.rows;
    const mine = turn;
    const close = show(showBoard({
      ...afterRace(answer, known, race),
      onRace: again,
      onBack: leave,
      onRetry: answer.kind === 'later'
        ? async () => {
            const next = await scores.save(race.ms);
            if (mine !== turn || next.kind === 'later') return;
            close();
            result(next, race);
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
    const gone = cleared;
    cleared = false;
    clear();
    back(gone);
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
