// F15: a small, gentle Web Audio synth that loops the public-domain melodies of ./melodies.ts with
// short gaps between them. Each note is a soft triangle with a quiet sine an octave up, shaped by an
// envelope; everything goes through one master gain (low volume, faded in and out).
//
// The AudioContext is created (and resumed) only from start(), which the caller runs inside a tap:
// browsers, iOS Safari first, only let audio start from a user gesture.
import { midiToFrequency } from './notes.ts';
import { createTapResume } from './resume.ts';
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
  /** On, but the context is waiting for a tap to run again (iOS interrupted, or a refused resume). */
  readonly blocked: boolean;
  /** While blocked: a number for this wait (a new one each time it starts waiting); else 0. */
  readonly blockedEpisode: number;
  destroy(): void;
}

export function audioSupported(): boolean {
  return typeof window !== 'undefined' && !!(window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext);
}

export function createSynth(): Synth {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  const seq = createSequencer();
  let timer = 0;
  let stopTimer = 0;
  let stopping = false; // fading out, the suspend still to come
  let wanted = false;
  let paused = false;
  const tap = createTapResume(document, () => ctx, () => wanted && !paused);

  function ensure(): AudioContext {
    if (ctx) return ctx;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: AudioContextCtor }).webkitAudioContext;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0;
    // a soft low-pass keeps the triangles round on small speakers
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    master.connect(lp).connect(ctx.destination);
    // iOS: 'ambient' respects the ring/silent switch and mixes with other audio (a podcast keeps
    // playing), the usual behaviour for a web game; Web Audio does the same where the API is missing.
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    try {
      if (session) session.type = 'ambient';
    } catch {
      /* not settable here */
    }
    // iOS 'interrupted' (a call, Siri, another app's audio) or a suspend we did not ask for: the
    // next tap anywhere resumes it; running again: nothing to wait for
    ctx.addEventListener('statechange', () => {
      if (!ctx) return;
      if (ctx.state === 'running' || ctx.state === 'closed') tap.disarm();
      else if (wanted && !paused) tap.arm();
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
    window.clearInterval(timer);
    schedule();
    timer = window.setInterval(schedule, TICK_MS);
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
      window.clearTimeout(stopTimer);
      const keep = stopping;
      stopping = false;
      const c = ensure();
      wanted = true;
      paused = false;
      // resume() must run inside the tap (iOS); a rejected promise is the browser saying no
      if (c.state !== 'running') {
        tap.arm(); // until it really runs, every later tap tries again
        void c.resume().then(
          () => c.state !== 'running' && tap.arm(),
          () => tap.arm(),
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
      window.clearTimeout(stopTimer);
      stopping = true;
      stopTimer = window.setTimeout(() => {
        stopping = false;
        window.clearInterval(timer);
        if (ctx && !wanted) void ctx.suspend().catch(() => {});
      }, FADE_OUT_S * 1000 + 50);
    },
    pause() {
      if (!ctx || paused) return;
      paused = true;
      window.clearInterval(timer);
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
      // iOS may never settle resume() outside a gesture: arm the tap fallback right away
      if (c.state !== 'running') tap.arm();
      void c.resume().then(
        () => c.state !== 'running' && tap.arm(),
        () => tap.arm(),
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
      return wanted && !paused && tap.armed;
    },
    get blockedEpisode() {
      return wanted && !paused && tap.armed ? tap.episode : 0;
    },
    destroy() {
      wanted = false;
      window.clearInterval(timer);
      window.clearTimeout(stopTimer);
      stopping = false;
      tap.disarm();
      void ctx?.close().catch(() => {});
      ctx = null;
      master = null;
    },
  };
}
