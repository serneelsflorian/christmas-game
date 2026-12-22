// F18: the guide's rules as a pure, DOM-free state machine (docs/design/guide.md sections 4 and 4.1),
// driven by fake timers in the node tests like src/jigsaw/help.ts. It owns the idle clock, the bulb
// nudge (N1, N2), the stuck toast (N3, once per play), the tip machine (which thing, which level, when a
// tip ends) and the "first wrong drop" once-flag (B1). The game and the jigsaw draw what it decides.
//
// Things are ids: item ids in the room, piece indices (as strings) in the jigsaw.
import { pickHelpItem } from '../rules.ts';
import { GUIDE } from './config.ts';

export interface Scheduler {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

export interface Tip {
  thing: string;
  level: 1 | 2;
  /** How the tip came: "ask" (Give me a tip) or "bulb" (the bulb during tip 1 made it tip 2). */
  via: 'ask' | 'bulb';
}

export interface GuideOptions {
  scheduler: Scheduler;
  /** N1: idle time before the nudge (GUIDE.nudgeMs per mode). */
  nudgeMs: number;
  /** N3: the tidy-up has a stuck toast; the jigsaw has none (its "Solve it for me" takes that slot). */
  stuckToast: boolean;
  /** Tip 1 then tip 2 (normal tidy-up, jigsaw); false: every tip shows the spot at once (easy tidy-up). */
  twoLevels: boolean;
  /** 4.1 rule 3: the order tips go through (help.order, or the tray order). Read when a tip is asked for. */
  order: () => readonly string[];
  /** Still to be tidied (not placed) and not locked. */
  loose: (thing: string) => boolean;
  /** 4.1 rule 4: the present's id once it is unlocked and still loose, else null. */
  present: () => string | null;
  /** N3: the stuck toast may show now (no coach, help bubble or other toast). */
  slotFree: () => boolean;
  onNudge: (on: boolean) => void;
  onTip: (tip: Tip | null, prev: Tip | null) => void;
  onStuck: () => void;
  stuckToastMs?: number;
  stuckRetryMs?: number;
  wrongDropsForNudge?: number;
}

export interface Guide {
  /** The step starts (coach closed, or no coach): the idle clock runs from now. */
  begin(): void;
  /** Restart, "Play again": everything off, once-flags cleared; begin() starts it again. */
  reset(): void;
  /** All tidy / solved: the tip ends, the nudge stops, no timer fires any more. */
  done(): void;
  destroy(): void;
  /** The bulb: "tip2" when tip 1 turned into tip 2, else "bubble" (any tip ends; show the rings and the bubble). */
  bulb(): 'bubble' | 'tip2';
  /** "Give me a tip": the tip it started, or null when nothing is left to tip. */
  giveTip(): Tip | null;
  /** A thing is picked up: a tip on another thing ends. */
  grab(thing: string): void;
  correctDrop(thing: string): void;
  /** A real move that did not snap. Returns whether it is the play's first wrong drop (B1). */
  wrongDrop(thing: string): { first: boolean };
  /** The page is hidden or the turn note shows (pause), or it is back (resume restarts the idle clock). */
  pause(): void;
  resume(): void;
  readonly tip: Tip | null;
  readonly nudging: boolean;
  readonly running: boolean;
}

export function createGuide(o: GuideOptions): Guide {
  const S = o.scheduler;
  const stuckMs = o.stuckToastMs ?? GUIDE.stuckToastMs;
  const retryMs = o.stuckRetryMs ?? GUIDE.stuckRetryMs;
  const wrongMax = o.wrongDropsForNudge ?? GUIDE.wrongDropsForNudge;

  let running = false;
  let paused = false;
  let destroyed = false;
  let tip: Tip | null = null;
  let nudging = false;
  let stuckDone = false;
  let firstWrongDone = false;
  /** 4.1 ladder memory: things that had a tip 1 since the last correct drop. */
  const asked = new Set<string>();
  /** The last thing dropped in a wrong place, and the thing of the latest tip, since the last correct drop. */
  let lastWrong: string | null = null;
  let lastTip: string | null = null;
  const wrongCounts = new Map<string, number>();
  let idleTimer: unknown = null;
  let stuckTimer: unknown = null;

  const clear = (h: unknown) => {
    if (h !== null) S.clear(h);
    return null;
  };
  function clearTimers() {
    idleTimer = clear(idleTimer);
    stuckTimer = clear(stuckTimer);
  }

  /** The idle clock starts again (step start, correct drop, bulb, a tip shown, page visible again). */
  function touch() {
    idleTimer = clear(idleTimer);
    if (!running || paused || destroyed) return;
    idleTimer = S.set(() => {
      idleTimer = null;
      nudgeOn();
    }, o.nudgeMs);
  }

  function armStuck(ms: number) {
    stuckTimer = clear(stuckTimer);
    if (!o.stuckToast || stuckDone || !nudging || !running || paused || destroyed) return;
    stuckTimer = S.set(fireStuck, ms);
  }
  function fireStuck() {
    stuckTimer = null;
    if (!nudging || stuckDone || !running) return;
    // lowest in the slot (guide.md 2.7): never while a tip shows, never over a toast, the coach or the bubble
    if (tip || !o.slotFree()) return armStuck(retryMs);
    stuckDone = true;
    o.onStuck();
  }

  function nudgeOn() {
    if (nudging || !running) return;
    nudging = true;
    o.onNudge(true);
    armStuck(stuckMs);
  }
  function nudgeOff() {
    stuckTimer = clear(stuckTimer);
    if (!nudging) return;
    nudging = false;
    o.onNudge(false);
  }

  function setTip(next: Tip | null) {
    const prev = tip;
    tip = next;
    if (next) lastTip = next.thing;
    o.onTip(next, prev);
  }
  function endTip() {
    if (tip) setTip(null);
  }

  function pick(): string | null {
    if (lastWrong && o.loose(lastWrong)) return lastWrong;
    if (lastTip && o.loose(lastTip)) return lastTip;
    const first = pickHelpItem(o.order(), o.loose, -1);
    if (first) return first.id;
    return o.present();
  }

  return {
    begin() {
      if (destroyed) return;
      running = true;
      touch();
    },
    reset() {
      clearTimers();
      running = false;
      paused = false;
      endTip();
      nudgeOff();
      stuckDone = false;
      firstWrongDone = false;
      asked.clear();
      lastWrong = null;
      lastTip = null;
      wrongCounts.clear();
    },
    done() {
      endTip();
      nudgeOff();
      clearTimers();
      running = false;
    },
    destroy() {
      destroyed = true;
      running = false;
      clearTimers();
    },
    bulb() {
      nudgeOff();
      touch();
      if (tip && tip.level === 1 && o.twoLevels) {
        setTip({ thing: tip.thing, level: 2, via: 'bulb' });
        return 'tip2';
      }
      endTip();
      return 'bubble';
    },
    giveTip() {
      if (!running) return null;
      const thing = pick();
      if (!thing) return null;
      const level: 1 | 2 = !o.twoLevels || thing === o.present() || asked.has(thing) ? 2 : 1;
      if (level === 1) asked.add(thing);
      setTip({ thing, level, via: 'ask' });
      touch();
      return tip;
    },
    grab(thing) {
      if (tip && tip.thing !== thing) endTip();
    },
    correctDrop(thing) {
      if (tip) endTip();
      asked.clear();
      lastWrong = null;
      lastTip = null;
      wrongCounts.clear();
      nudgeOff();
      touch();
      void thing;
    },
    wrongDrop(thing) {
      lastWrong = thing;
      const n = (wrongCounts.get(thing) ?? 0) + 1;
      wrongCounts.set(thing, n);
      if (n >= wrongMax) nudgeOn();
      const first = !firstWrongDone;
      firstWrongDone = true;
      return { first };
    },
    pause() {
      if (paused) return;
      paused = true;
      clearTimers();
    },
    resume() {
      if (!paused) return;
      paused = false;
      touch();
      if (nudging) armStuck(stuckMs);
    },
    get tip() {
      return tip;
    },
    get nudging() {
      return nudging;
    },
    get running() {
      return running;
    },
  };
}
