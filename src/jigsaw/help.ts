// F14: when "Solve it for me" shows (docs/design/jigsaw.md sections 4 and 6.6), pure and DOM-free
// so the node tests can drive it with fake timers. It shares the tray-edge pill slot with the hint
// toast: it comes `afterMs` after the jigsaw starts (at once if solved before on this device), never
// while a toast shows (then it comes when the toast goes), fades while a piece is lifted, and is
// gone for good once used or solved.

export interface HelpState {
  /** In the DOM and visible (the button's `hidden` is the opposite). */
  shown: boolean;
  /** Shown but see-through and not tappable, while a piece is lifted. */
  dimmed: boolean;
}

export interface HelpPill {
  readonly state: HelpState;
  /** A toast took the pill slot (true) or left it (false). */
  setToast(on: boolean): void;
  /** A piece is lifted (true) or let go (false). */
  setHeld(on: boolean): void;
  /** Shows it now (the preview's state frames; also what the timer calls). */
  offer(): void;
  /** Tapped, or the puzzle is solved: it goes and never comes back. */
  done(): void;
  destroy(): void;
}

export function createHelpPill(opts: { afterMs: number; solvedBefore: boolean; onChange: (s: HelpState) => void }): HelpPill {
  let wanted = false;
  let finished = false;
  let toast = false;
  let held = false;
  let last = '';
  const state = (): HelpState => ({ shown: wanted && !finished && !toast, dimmed: held });
  const sync = () => {
    const s = state();
    const key = `${s.shown}${s.dimmed}`;
    if (key === last) return;
    last = key;
    opts.onChange(s);
  };
  const offer = () => {
    if (finished) return;
    wanted = true;
    sync();
  };
  const timer = setTimeout(offer, opts.solvedBefore ? 0 : opts.afterMs);
  sync();
  return {
    get state() {
      return state();
    },
    setToast(on) {
      toast = on;
      sync();
    },
    setHeld(on) {
      held = on;
      sync();
    },
    offer,
    done() {
      finished = true;
      clearTimeout(timer);
      sync();
    },
    destroy() {
      finished = true;
      clearTimeout(timer);
    },
  };
}
