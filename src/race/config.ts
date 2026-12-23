// F26 (#101): what the page needs of the race before anybody races: the switch, the room, and "the present was opened on
// this device". Small on purpose: this is all of the race in the first load, the rest is src/race/flow.ts, fetched later.
import { deviceKey } from '../jigsaw/solved.ts';
import type { SceneId } from '../sceneList.ts';
import { readKey, writeKey, type KeyValueStore } from '../storage.ts';

/** Is the race there for every card that takes part? false: only with ?race in the page's URL (/play/?race#<token>). */
export const RACE_LIVE: boolean = false;

/** The room of the race. A stand-in until Santa's workshop is in src/sceneList.ts: then 'workshop'. */
export const RACE_SCENE: SceneId = 'attic';

export const RACE_FLAG = 'race';

export const raceOn = (search: string, live: boolean = RACE_LIVE): boolean => live || new URLSearchParams(search).has(RACE_FLAG);

/** A way into the race on a card: its button, and what happens once that card is gone. */
export interface RaceWay {
  button(onOpen: () => void): HTMLElement;
  open(): void;
}

export const PRESENT_PREFIX = 'cg-present:';

export interface PresentMemory {
  opened(): Promise<boolean>;
  markOpened(): void;
}

/**
 * "This card's present was opened on this device." Kept under a hash of the token, never the token itself
 * (src/jigsaw/solved.ts). Without storage only this page remembers it.
 */
export function createPresentMemory(store: KeyValueStore | null, token: string): PresentMemory {
  let now = false;
  const key = deviceKey(PRESENT_PREFIX, token);
  return {
    async opened() {
      const k = await key;
      return now || (k !== null && readKey(store, k) === '1');
    },
    markOpened() {
      now = true;
      void key.then((k) => k !== null && writeKey(store, k, '1'));
    },
  };
}
