// F15: getting a suspended or interrupted AudioContext going again. Browsers (iOS Safari first)
// only let resume() work inside a user activation: touchend, pointerup, click or keydown (not
// pointerdown on touch). Once armed, every such event tries resume() until the context really
// runs; then it disarms. Pure apart from the target and context it is given (node tests use fakes).

export interface ResumableContext {
  readonly state: string;
  resume(): Promise<void>;
}

/** Events that count as a user activation for audio (pointerdown on touch does not). */
export const ACTIVATION_EVENTS = ['touchend', 'pointerup', 'click', 'keydown'] as const;

export interface TapResume {
  /** Listens for the next activations until the context runs (no-op while armed). */
  arm(): void;
  disarm(): void;
  readonly armed: boolean;
  /** Counts the times it went from disarmed to armed: one number per wait for a tap. */
  readonly episode: number;
}

export function createTapResume(target: EventTarget, ctx: () => ResumableContext | null, shouldPlay: () => boolean): TapResume {
  let armed = false;
  let episode = 0;
  const check = () => {
    const c = ctx();
    if (!c || !shouldPlay() || c.state === 'running' || c.state === 'closed') disarm();
  };
  const onActivation = () => {
    const c = ctx();
    if (!c || !shouldPlay() || c.state === 'running' || c.state === 'closed') return disarm();
    // stays armed until the context reports running: a refused resume() waits for the next tap
    void c.resume().then(check, check);
  };
  function disarm() {
    if (!armed) return;
    armed = false;
    for (const t of ACTIVATION_EVENTS) target.removeEventListener(t, onActivation, true);
  }
  return {
    arm() {
      if (armed) return;
      armed = true;
      episode++;
      for (const t of ACTIVATION_EVENTS) target.addEventListener(t, onActivation, true);
    },
    disarm,
    get armed() {
      return armed;
    },
    get episode() {
      return episode;
    },
  };
}
