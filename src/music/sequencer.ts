// F15: which notes to schedule when, pure (the node tests drive it with a fake clock). A lookahead
// window of the audio clock is filled with the playlist's notes; tunes loop with a gap between them.
// Returning from a pause (page hidden) does not touch the cursor: notes already scheduled ahead
// still play against the frozen clock, so the next tick simply continues after them (no overlap).
import { MELODIES, compile, type Melody } from './melodies.ts';

export const GAP_S = 1.6;
export const LOOKAHEAD_S = 0.35;

export interface Sequencer {
  /** Schedules every note that starts before now + lookahead; play(midi, at, seconds). */
  tick(now: number, play: (midi: number, at: number, dur: number) => void): void;
  /**
   * (Re)start at `now` + 0.1 s. `keep`: turned on again while the fade-out still plays (the clock
   * ran on, notes are scheduled ahead), so never earlier than those notes. After a suspend the
   * stale cursor can be seconds ahead of the frozen clock, so it starts afresh.
   */
  startAt(now: number, keep?: boolean): void;
  readonly nextAt: number;
  readonly title: string;
}

export function createSequencer(melodies: readonly Melody[] = MELODIES): Sequencer {
  let tune = 0;
  let index = 0;
  let nextAt = 0;
  let compiled = compile(melodies[0]);
  return {
    tick(now, play) {
      // a clock that ran on without us (throttled timers) starts from now instead of piling up notes
      if (nextAt < now) nextAt = now + 0.05;
      while (nextAt < now + LOOKAHEAD_S) {
        if (index >= compiled.events.length) {
          tune = (tune + 1) % melodies.length;
          compiled = compile(melodies[tune]);
          index = 0;
          nextAt += GAP_S;
          continue;
        }
        const e = compiled.events[index++];
        const dur = e.beats * compiled.spb;
        if (e.midi !== null) play(e.midi, nextAt, dur);
        nextAt += dur;
      }
    },
    startAt(now, keep = false) {
      nextAt = keep ? Math.max(nextAt, now + 0.1) : now + 0.1;
    },
    get nextAt() {
      return nextAt;
    },
    get title() {
      return melodies[tune].title;
    },
  };
}
