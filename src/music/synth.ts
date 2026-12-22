// F15: a small, gentle Web Audio synth that loops the public-domain melodies of ./melodies.ts with
// short gaps between them. Each note is a soft triangle with a quiet sine an octave up, shaped by an
// envelope; everything goes through one master gain (low volume, faded in and out).
//
// The AudioContext is created (and resumed) only from start(), which the caller runs inside a tap:
// browsers, iOS Safari first, only let audio start from a user gesture.
import { midiToFrequency } from './notes.ts';
import { MELODIES, compile } from './melodies.ts';

/** Master volume when playing (0..1). Gentle: background music on a phone speaker. */
export const MUSIC_VOLUME = 0.16;
export const FADE_IN_S = 1.2;
export const FADE_OUT_S = 0.4;
export const RESUME_FADE_S = 0.4;
/** Silence between two tunes, seconds. */
export const GAP_S = 1.6;
const LOOKAHEAD_S = 0.35;
const TICK_MS = 80;

type AudioContextCtor = typeof AudioContext;

export interface Synth {
  /** Inside a user gesture: creates or resumes the context and starts playing (fade in). Returns the tune's title. */
  start(): string;
  /** Fades out, then suspends the context. */
  stop(): void;
  /** Page hidden: suspend at once. */
  pause(): void;
  /** Page visible again: resume with a short fade (may need a tap on iOS: see onBlocked). */
  resume(): void;
  readonly playing: boolean;
  readonly state: AudioContextState | 'none';
  destroy(): void;
}

export function audioSupported(): boolean {
  return typeof window !== 'undefined' && !!(window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext);
}

export function createSynth(): Synth {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let tune = 0;
  let index = 0;
  /** Context time of the next event to schedule. */
  let nextAt = 0;
  let timer = 0;
  let stopTimer = 0;
  let wanted = false;
  let paused = false;
  let compiled = compile(MELODIES[0]);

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
    // iOS 'interrupted' (a call, Siri, another app's audio) or a suspend we did not ask for:
    // the next tap anywhere resumes it.
    ctx.addEventListener('statechange', () => {
      if (ctx && wanted && !paused && ctx.state !== 'running' && ctx.state !== 'closed') armTapResume();
    });
    return ctx;
  }

  let tapArmed = false;
  function armTapResume() {
    if (tapArmed) return;
    tapArmed = true;
    const onTap = () => {
      tapArmed = false;
      document.removeEventListener('pointerdown', onTap, true);
      document.removeEventListener('touchend', onTap, true);
      if (ctx && wanted && !paused && ctx.state !== 'running') void ctx.resume().catch(() => {});
    };
    document.addEventListener('pointerdown', onTap, true);
    document.addEventListener('touchend', onTap, true);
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
    // a context that fell behind (suspended, throttled) starts again from now instead of piling up notes
    if (nextAt < c.currentTime) nextAt = c.currentTime + 0.05;
    while (nextAt < c.currentTime + LOOKAHEAD_S) {
      if (index >= compiled.events.length) {
        tune = (tune + 1) % MELODIES.length;
        compiled = compile(MELODIES[tune]);
        index = 0;
        nextAt += GAP_S;
        continue;
      }
      const e = compiled.events[index++];
      const dur = e.beats * compiled.spb;
      if (e.midi !== null) voice(c, e.midi, nextAt, dur);
      nextAt += dur;
    }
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
      const c = ensure();
      wanted = true;
      paused = false;
      // resume() must run inside the tap (iOS); a rejected promise is the browser saying no
      void c.resume().catch(() => armTapResume());
      if (c.state !== 'running') armTapResume();
      nextAt = c.currentTime + 0.1;
      fadeTo(MUSIC_VOLUME, FADE_IN_S);
      startTicking();
      return MELODIES[tune].title;
    },
    stop() {
      if (!wanted) return;
      wanted = false;
      fadeTo(0, FADE_OUT_S);
      window.clearTimeout(stopTimer);
      stopTimer = window.setTimeout(() => {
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
      void ctx.resume().then(
        () => {
          if (ctx && ctx.state !== 'running') armTapResume();
        },
        () => armTapResume(),
      );
      nextAt = ctx.currentTime + 0.1;
      fadeTo(MUSIC_VOLUME, RESUME_FADE_S);
      startTicking();
    },
    get playing() {
      return wanted && !paused;
    },
    get state() {
      return ctx ? ctx.state : 'none';
    },
    destroy() {
      wanted = false;
      window.clearInterval(timer);
      window.clearTimeout(stopTimer);
      void ctx?.close().catch(() => {});
      ctx = null;
      master = null;
    },
  };
}
