// F18: the first-play coach, shown once per device per mode (docs/design/guide.md 2.6 and 5; decided by
// Florian). Pure apart from the store it is given, so the node tests pass a fake one.
//
// "Seen" is written once the coach has been visible for 4 s, or at the first correct drop / placed piece
// of the play it showed in, whichever comes first; never when it is merely shown or closed. Blocked
// storage (Safari private): the page remembers it for the session, so "Play again" does not show it twice.
//
// The coach flag: /play/?coach#<token> shows the coach again on this page as on a fresh device, for
// Florian and the tester. It is a query parameter, so it never touches the #fragment the token lives in
// (getToken in src/token.ts reads location.hash only): printed QR codes and old links are unaffected.
import { readKey, writeKey, type KeyValueStore } from '../storage.ts';
import type { Scheduler } from './guide.ts';

export const COACH_FLAG = 'coach';
export const SEEN = 'seen';

/** Is the coach flag on in this query string ("?coach", "?coach=1"; "?coach=0" is off)? */
export function coachForced(search: string): boolean {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return false;
  }
  if (!params.has(COACH_FLAG)) return false;
  const v = (params.get(COACH_FLAG) ?? '').trim().toLowerCase();
  return !['0', 'false', 'no', 'off'].includes(v);
}

export interface CoachMemory {
  /** Should the coach show for this key (cg-guide:<step>-<mode>) on this play? */
  shouldShow(key: string): boolean;
  markSeen(key: string): void;
}

/**
 * One per page. With `forced` (the coach flag) the stored "seen" values are ignored for this page, so
 * the first play of each mode shows the coach again; the page's own session memory still applies.
 */
export function createCoachMemory(store: KeyValueStore | null, forced = false): CoachMemory {
  const session = new Set<string>();
  return {
    shouldShow(key) {
      if (session.has(key)) return false;
      return forced || readKey(store, key) !== SEEN;
    },
    markSeen(key) {
      session.add(key);
      writeKey(store, key, SEEN);
    },
  };
}

export interface CoachTracker {
  /** The automatic (first-play) coach became visible. */
  shown(): void;
  /** It closed (before 4 s this writes nothing). */
  hidden(): void;
  /** The first correct drop / placed piece of the play. */
  progress(): void;
  /** A new play: forget this play's state. */
  reset(): void;
  destroy(): void;
}

/** Writes "seen" for one key by the rule above. */
export function createCoachTracker(o: { scheduler: Scheduler; seenMs: number; memory: CoachMemory; key: string }): CoachTracker {
  let shownThisPlay = false;
  let seen = false;
  let timer: unknown = null;
  const stop = () => {
    if (timer !== null) o.scheduler.clear(timer);
    timer = null;
  };
  const mark = () => {
    stop();
    if (seen) return;
    seen = true;
    o.memory.markSeen(o.key);
  };
  return {
    shown() {
      shownThisPlay = true;
      if (seen || timer !== null) return;
      timer = o.scheduler.set(() => {
        timer = null;
        mark();
      }, o.seenMs);
    },
    hidden: stop,
    progress() {
      if (shownThisPlay) mark();
    },
    reset() {
      stop();
      shownThisPlay = false;
      seen = false;
    },
    destroy: stop,
  };
}
