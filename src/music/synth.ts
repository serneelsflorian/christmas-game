// F15: a small, gentle Web Audio synth that loops the public-domain melodies of ./melodies.ts with
// short gaps between them. Each note is a soft triangle with a quiet sine an octave up, shaped by an
// envelope; everything goes through one master gain (low volume, faded in and out).
//
// The AudioContext is created (and resumed) only from start(), which the caller runs inside a tap:
// browsers, iOS Safari first, only let audio start from a user gesture.
import { midiToFrequency } from './notes.ts';
import { createTapResume } from './resume.ts';
import { releasePlaybackSession, usePlaybackSession } from './session.ts';
import { createSequencer } from './sequencer.ts';

/** Master volume when playing (0..1). Gentle: background music on a phone speaker. */
export const MUSIC_VOLUME = 0.16;
export const FADE_IN_S = 1.2;
export const FADE_OUT_S = 0.4;
export const RESUME_FADE_S = 0.4;
const TICK_MS = 80;

type AudioContextCtor = typeof AudioContext;

export interface Synth {
  /** Inside a user gesture: creates or resumes the context and starts playing (fade in). Returns the tune's title. */
  start(): string;
  /** Fades out, then suspends the context. */
  stop(): void;
  /** Page hidden: suspend at once. */
  pause(): void;
  /** Page visible again: resume with a short fade (may need a tap on iOS: see blocked). */
  resume(): void;
  readonly playing: boolean;
  readonly state: AudioContextState | 'none';
  /**
   * On, but the context is not running: waiting for a tap (our own start or resume, which any tap
   * retries) or interrupted from outside (another app's audio, a call, Siri), which only an explicit
   * turn-on (the toggle, "Begin met opruimen") brings back, so a stray tap never pauses the other audio.
   */
  readonly blocked: boolean;
  /** While blocked: a number for this wait (a new one each time it starts waiting); else 0. */
  readonly blockedEpisode: number;
  /** On, but stopped from outside (iOS 'interrupted'): only an explicit start() brings it back. */
  readonly interrupted: boolean;
  destroy(): void;
}

export function audioSupported(): boolean {
  return typeof window !== 'undefined' && !!(window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext);
}

/** For the node tests: fakes instead of the browser's AudioContext, navigator and document. */
export interface SynthDeps {
  AudioContext?: AudioContextCtor;
  navigator?: unknown;
  target?: EventTarget;
}

export function createSynth(deps: SynthDeps = {}): Synth {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  const seq = createSequencer();
  let timer: ReturnType<typeof setInterval> | undefined;
  let stopTimer: ReturnType<typeof setTimeout> | undefined;
  let stopping = false; // fading out, the suspend still to come
  let wanted = false;
  let paused = false;
  // F17 review: the context stopped running without us asking (iOS 'interrupted' by another app's
  // audio, a call, Siri): only an explicit start() resumes it, never the tap-anywhere fallback
  let outside = false;
  let blockSeq = 0;
  let blockId = 0; // the current wait for a tap, 0 when none
  const nav = () => deps.navigator ?? navigator;
  const tap = createTapResume(deps.target ?? document, () => ctx, () => wanted && !paused && !outside);

  const isBlocked = () => wanted && !paused && (tap.armed || outside);
  /** Our own start or resume that has not run yet: any tap tries again (unless interrupted from outside). */
  function waitForTap() {
    if (!outside) tap.arm();
    if (isBlocked() && blockId === 0) blockId = ++blockSeq;
  }
  function unblocked() {
    tap.disarm();
    outside = false;
    blockId = 0;
  }

  function ensure(): AudioContext {
    if (ctx) return ctx;
    const Ctor =
      deps.AudioContext ?? window.AudioContext ?? (window as unknown as { webkitAudioContext: AudioContextCtor }).webkitAudioContext;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0;
    // a soft low-pass keeps the triangles round on small speakers
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    master.connect(lp).connect(ctx.destination);
    // Running again: nothing to wait for. iOS 'interrupted' while on (a call, Siri, another app's
    // audio): blocked until an explicit turn-on; while our own start or resume is still waiting for
    // its tap, that wait goes on. Any other state we did not ask for (e.g. 'suspended', also a late
    // suspend() of our own pause landing after the page was shown again): the next tap anywhere
    // resumes it.
    ctx.addEventListener('statechange', () => {
      if (!ctx) return;
      if (ctx.state === 'running' || ctx.state === 'closed') unblocked();
      else if (wanted && !paused && !tap.armed) {
        if ((ctx.state as string) === 'interrupted') {
          outside = true;
          if (blockId === 0) blockId = ++blockSeq;
        } else waitForTap();
      }
    });
    return ctx;
  }

  function voice(c: AudioContext, midi: number, at: number, dur: number) {
    if (!master) return;
    const f = midiToFrequency(midi);
    const env = c.createGain();
    const peak = 0.5;
    const attack = 0.015;
    const release = Math.min(0.35, dur * 0.6);
    const hold = Math.max(attack + 0.02, dur * 0.85);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + attack);
    env.gain.setTargetAtTime(peak * 0.45, at + attack, 0.18); // gentle decay to the sustain
    env.gain.setTargetAtTime(0, at + hold, release / 3);
    env.connect(master);
    const end = at + hold + release + 0.05;
    const tri = c.createOscillator();
    tri.type = 'triangle';
    tri.frequency.value = f;
    tri.connect(env);
    tri.start(at);
    tri.stop(end);
    const bell = c.createOscillator();
    const bellGain = c.createGain();
    bell.type = 'sine';
    bell.frequency.value = f * 2;
    bellGain.gain.value = 0.18;
    bell.connect(bellGain).connect(env);
    bell.start(at);
    bell.stop(end);
    tri.onended = () => env.disconnect();
  }

  function schedule() {
    const c = ctx;
    if (!c || !wanted || paused) return;
    seq.tick(c.currentTime, (midi, at, dur) => voice(c, midi, at, dur));
  }
  function startTicking() {
    clearInterval(timer);
    schedule();
    timer = setInterval(schedule, TICK_MS);
  }

  function fadeTo(value: number, seconds: number) {
    if (!ctx || !master) return;
    const g = master.gain;
    const now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(value, now + seconds);
  }

  return {
    start() {
      clearTimeout(stopTimer);
      const keep = stopping;
      stopping = false;
      // iOS: 'playback' plays with the ring/silent switch on (the music only starts after an explicit
      // tap); set on every turn-on, before the context exists, so it starts in that session
      usePlaybackSession(nav());
      const c = ensure();
      wanted = true;
      paused = false;
      // resume() must run inside the tap (iOS); a rejected promise is the browser saying no
      if (c.state !== 'running') {
        waitForTap(); // until it really runs, every later tap tries again (not after an outside interruption)
        void c.resume().then(
          () => c.state !== 'running' && waitForTap(),
          () => waitForTap(),
        );
      }
      seq.startAt(c.currentTime, keep); // keep: never before the notes the fade-out still plays
      fadeTo(MUSIC_VOLUME, FADE_IN_S);
      startTicking();
      return seq.title;
    },
    stop() {
      if (!wanted) return;
      wanted = false;
      fadeTo(0, FADE_OUT_S);
      clearTimeout(stopTimer);
      stopping = true;
      stopTimer = setTimeout(() => {
        stopping = false;
        clearInterval(timer);
        if (wanted) return;
        unblocked();
        if (ctx) void ctx.suspend().catch(() => {});
        releasePlaybackSession(nav()); // music off: the page keeps no playback session
      }, FADE_OUT_S * 1000 + 50);
    },
    pause() {
      if (!ctx || paused) return;
      paused = true;
      tap.disarm(); // hidden: no wait for a tap (an outside interruption is remembered)
      blockId = 0;
      clearInterval(timer);
      if (master) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(0, ctx.currentTime);
      }
      void ctx.suspend().catch(() => {});
    },
    resume() {
      if (!ctx || !paused) return;
      paused = false;
      if (!wanted) return;
      const c = ctx;
      if (outside) {
        blockId = ++blockSeq; // interrupted from outside: a new wait that only an explicit turn-on ends (start)
        return;
      }
      // iOS may never settle resume() outside a gesture: arm the tap fallback right away
      if (c.state !== 'running') waitForTap();
      void c.resume().then(
        () => c.state !== 'running' && waitForTap(),
        () => waitForTap(),
      );
      // the cursor stays: notes scheduled before the pause still play, the next tick continues after them
      fadeTo(MUSIC_VOLUME, RESUME_FADE_S);
      startTicking();
    },
    get playing() {
      return wanted && !paused;
    },
    get state() {
      return ctx ? ctx.state : 'none';
    },
    get blocked() {
      return isBlocked();
    },
    get blockedEpisode() {
      return isBlocked() ? blockId : 0;
    },
    get interrupted() {
      return wanted && !paused && outside;
    },
    destroy() {
      wanted = false;
      clearInterval(timer);
      clearTimeout(stopTimer);
      stopping = false;
      unblocked();
      if (ctx) releasePlaybackSession(nav());
      void ctx?.close().catch(() => {});
      ctx = null;
      master = null;
    },
  };
}
