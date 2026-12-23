// F15: the music toggle (docs/design/style-guide.md section 14). On by default (F21); the choice is
// remembered on the device (localStorage "cg-music" = "on" | "off"). Browsers need a user gesture
// for audio, so music that is on (by default or remembered) starts playing only on the "Start
// tidying" tap, never on load; a tap on the toggle is the gesture when it turns the music on. One
// setting, several buttons (room HUD, start card, jigsaw HUD), always in step. The music keeps
// playing through the scenes, the jigsaw and the reveal; it pauses while the page is hidden.
import { readKey, writeKey, type KeyValueStore } from '../storage.ts';
import { audioSupported, createSynth, type Synth } from './synth.ts';

export const MUSIC_KEY = 'cg-music';
export const MUSIC_TEXT = {
  label: 'Muziek',
  nowPlaying: (title: string) => `♪ Je hoort: ${title}`,
} as const;
export const NOW_PLAYING_MS = 2500;

/**
 * The remembered choice (F21: on by default): off only if "off" was stored. Nothing stored, a junk
 * value (not a choice the game wrote) and missing or throwing storage (private mode) all mean on.
 * Without storage a turn-off holds for the visit only.
 */
export function readMusicPref(store: KeyValueStore | null): boolean {
  return readKey(store, MUSIC_KEY) !== 'off';
}

export function writeMusicPref(store: KeyValueStore | null, on: boolean): void {
  writeKey(store, MUSIC_KEY, on ? 'on' : 'off');
}

/**
 * What a tap on the toggle does. On while the audio waits for a tap (interrupted): the first tap of
 * that wait brings it back; a later tap in the same wait (resume keeps failing) turns it off, so
 * the user can always turn the music off.
 */
export function toggleAction(on: boolean, blockedEpisode: number, revivedEpisode: number): 'revive' | 'on' | 'off' {
  if (!on) return 'on';
  return blockedEpisode !== 0 && blockedEpisode !== revivedEpisode ? 'revive' : 'off';
}

export interface Music {
  readonly on: boolean;
  /** A new toggle button, kept in step with the others ('card': the start card's corner chip). */
  button(variant: 'hud' | 'card'): HTMLButtonElement;
  /** Inside the "Begin met opruimen" tap: starts music that is on (default or remembered), or brings back a blocked one (no toast). */
  startIfOn(): void;
  destroy(): void;
}

export interface MusicOptions {
  store: KeyValueStore | null;
  /** Shows the "♪ Now playing" toast wherever the player is (room or jigsaw). */
  toast: (text: string, ms: number) => void;
  /** Inline SVG markup of the two icons (src/assets.ts). */
  icons: { on: string; off: string };
  /** For tests and the browser check: a different synth. */
  synth?: () => Synth;
}

export function createMusic(opts: MusicOptions): Music {
  const supported = audioSupported();
  let on = supported && readMusicPref(opts.store);
  let synth: Synth | null = null;
  const buttons = new Set<HTMLButtonElement>();
  let revivedEpisode = 0;
  // the wait as it was when the finger went down: the touchend / pointerup of the same tap may
  // already resume the audio before the toggle's click arrives
  let episodeAtPress = 0;
  const ac = new AbortController();

  const getSynth = () => (synth ??= (opts.synth ?? createSynth)());

  let paintSeq = 0;

  function paint() {
    const playing = synth?.playing ?? false;
    for (const b of [...buttons]) {
      if (!b.isConnected && b.dataset.mounted === '1') {
        buttons.delete(b); // a button whose screen is gone (a replay builds new ones)
        continue;
      }
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-playing', on && playing);
      const icon = on ? 'on' : 'off';
      if (b.dataset.icon !== icon) {
        b.dataset.icon = icon;
        b.innerHTML = uniqueSvgIds(opts.icons[icon], ++paintSeq);
      }
    }
  }

  function toggle() {
    const episode = synth?.blockedEpisode || episodeAtPress;
    if (toggleAction(on, episode, revivedEpisode) === 'revive') {
      // interrupted (iOS call, Siri): this tap brings it back instead of turning it off
      revivedEpisode = episode;
      synth?.start();
      paint();
      return;
    }
    on = !on;
    writeMusicPref(opts.store, on);
    if (on) {
      const title = getSynth().start();
      opts.toast(MUSIC_TEXT.nowPlaying(title), NOW_PLAYING_MS);
    } else synth?.stop();
    paint();
  }

  // capture, added before any tap-to-resume listener: runs first
  for (const type of ['pointerdown', 'keydown'] as const) {
    document.addEventListener(type, () => (episodeAtPress = synth?.blockedEpisode ?? 0), { capture: true, signal: ac.signal });
  }
  document.addEventListener('click', () => (episodeAtPress = 0), { signal: ac.signal }); // after the toggle's own handler
  document.addEventListener(
    'visibilitychange',
    () => {
      if (!synth) return;
      if (document.hidden) synth.pause();
      else if (on) synth.resume();
      paint();
    },
    { signal: ac.signal },
  );

  return {
    get on() {
      return on;
    },
    button(variant) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = variant === 'card' ? 'icon-btn music music-card' : 'icon-btn music';
      b.setAttribute('aria-label', MUSIC_TEXT.label);
      if (!supported) {
        // no Web Audio: no toggle; in the HUD an invisible spacer keeps the counter centred
        if (variant === 'card') b.hidden = true;
        else {
          b.classList.add('is-spacer');
          b.disabled = true;
          b.tabIndex = -1;
          b.setAttribute('aria-hidden', 'true');
        }
        return b;
      }
      b.addEventListener('click', toggle);
      buttons.add(b);
      paint();
      // every screen mounts its button in the same task that asks for it: by the next frame it is
      // in the document (marked, pruned once its screen is gone) or it was never used (dropped)
      requestAnimationFrame(() => {
        if (b.isConnected) b.dataset.mounted = '1';
        else buttons.delete(b);
      });
      return b;
    },
    startIfOn() {
      // Playing, or a start of our own still waiting for its resume (the card toggle tapped on just
      // before): nothing to do, a second start() would schedule the first notes twice; the tap-resume
      // fallback retries that wait on this same tap. Interrupted from outside (another app's audio, a
      // call): Start is an explicit tap and brings it back (F17).
      if (!on || (synth !== null && synth.playing && !synth.interrupted)) return;
      getSynth().start();
      paint();
    },
    destroy() {
      ac.abort();
      synth?.destroy();
      synth = null;
      buttons.clear();
    },
  };
}

/**
 * Gives every id in an icon's markup (and each url(#id) that points at it) a per-copy suffix.
 * The same icon is painted on several buttons at once; with shared ids, url(#id) resolves to the
 * first copy in the DOM, so a hidden copy (the room HUD during the intro) would hide the mask of
 * a visible one.
 */
export function uniqueSvgIds(markup: string, seq: number): string {
  const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  let out = markup;
  for (const id of ids) {
    out = out.split(`id="${id}"`).join(`id="${id}-${seq}"`).split(`url(#${id})`).join(`url(#${id}-${seq})`);
  }
  return out;
}
