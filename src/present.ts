// F7: the present behind the big box: the card text and the photo, loaded as soon as the level
// starts (never on the tap) and kept in memory for the session, so reopen and replay never fetch again.
import { DEFAULT_FROM, signOff, MESSAGE_MAX_LINE_BREAKS, type LevelData } from './levelConfig.ts';
import { PhotoError } from './photoError.ts';
import { WISH_MESSAGE } from './wishes.ts';

export interface PresentPhoto {
  /** The decoded image (blob: URL), ready to be put in the card. */
  img: HTMLImageElement;
  width: number;
  height: number;
}

export interface Present {
  /** "Voor Anna" on the card tag (full name), "Voor jou" in the demo. */
  tag: string;
  /** Plain text, at most 4 line breaks; empty means no message block. */
  message: string;
  /** Signature name ("Liefs, {from}"). */
  from: string;
  /** The card's scene: it picks the words before the name. */
  scene: string;
  photo: PresentPhoto | null;
}

export interface PresentSource {
  /** Everything but the photo: known as soon as the level is. */
  readonly text: Omit<Present, 'photo'>;
  /** True once load() would resolve at once. */
  readonly ready: boolean;
  /**
   * The present with its photo decoded. A load that is still running is shared; a failed one is
   * started again (the reveal's "Try again"). Rejects with PhotoError.
   */
  load(): Promise<Present>;
  /** "Try again": a fresh fetch unless the present is already here (a still pending older one is dropped). */
  reload(): Promise<Present>;
  /** Revokes the photo's blob URL (on teardown). */
  dispose(): void;
}

const NBSP = '\u00A0';

/** Keeps the first MESSAGE_MAX_LINE_BREAKS line breaks; later ones become spaces. Never truncates. */
export function cleanMessage(text: string): string {
  let breaks = 0;
  return text.replace(/\r\n?|\n/g, () => (++breaks <= MESSAGE_MAX_LINE_BREAKS ? '\n' : ' '));
}

/** "Liefs, Florian" ("Groetjes, Florian" in the office): a non-breaking space keeps "Liefs," with the first word of the name. */
export function signature(from: string, scene: string): string {
  return `${signOff(scene)}${NBSP}${from}`;
}

/** "Voor Anna" with a non-breaking space, so "Voor" never sits alone on a line; "Voor jou" without a name. */
export function cardTag(name: string): string {
  return name.trim() ? `Voor${NBSP}${name.trim()}` : `Voor${NBSP}jou`;
}

export const WRAPPING_MESSAGE = 'Je cadeautje wordt nog ingepakt. Kom gauw nog eens kijken!';

export function createPresent(level: LevelData, fetchPhoto: (() => Promise<Blob>) | null, demo: boolean): PresentSource {
  const text = {
    tag: cardTag(demo ? '' : level.name),
    // A present with only a photo has no message key: that hides the block. The placeholder is only for no present at all.
    // F28: without a present there is always a wish, the standard one or their own.
    message: cleanMessage(level.noPresent ? level.present?.message?.trim() || WISH_MESSAGE : level.present ? (level.present.message ?? '') : demo ? '' : WRAPPING_MESSAGE),
    from: level.from?.trim() || DEFAULT_FROM,
    scene: level.scene,
  };
  let url: string | null = null;
  let disposed = false;
  let current: Promise<Present> | null = null;
  let state: 'idle' | 'loading' | 'ok' | 'failed' = 'idle';
  let generation = 0;

  async function loadOnce(): Promise<Present> {
    if (!fetchPhoto) return { ...text, photo: null };
    const blob = await fetchPhoto();
    if (disposed) throw new PhotoError('network');
    const src = URL.createObjectURL(blob);
    const img = new Image();
    img.src = src;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(src);
      throw new PhotoError('broken');
    }
    if (!img.naturalWidth || !img.naturalHeight) {
      URL.revokeObjectURL(src);
      throw new PhotoError('broken');
    }
    if (disposed) {
      URL.revokeObjectURL(src);
      throw new PhotoError('network');
    }
    return { ...text, photo: { img, width: img.naturalWidth, height: img.naturalHeight } };
  }

  function start(): Promise<Present> {
    const gen = ++generation;
    state = 'loading';
    current = loadOnce().then(
      (p) => {
        if (gen === generation) {
          state = 'ok';
          url = p.photo?.img.src ?? null;
        } else if (p.photo) URL.revokeObjectURL(p.photo.img.src); // a newer load took over
        return p;
      },
      (err: unknown) => {
        if (gen === generation) state = 'failed';
        throw err instanceof PhotoError ? err : new PhotoError('broken');
      },
    );
    current.catch(() => {}); // nobody may be waiting yet
    return current;
  }

  function load(): Promise<Present> {
    if (current && state === 'loading') {
      // The early load's timeout counts from level load, so it can fail during the reveal's wait:
      // on a network error, give the waiting reveal one fresh fetch instead of failing at once.
      const inflight = current;
      return inflight.catch((err: unknown) => {
        if (disposed || !(err instanceof PhotoError) || err.kind !== 'network') throw err;
        return current && current !== inflight ? current : start(); // a second waiter shares the one fresh fetch
      });
    }
    return current && state !== 'failed' ? current : start();
  }

  load(); // start now, with the level

  return {
    text,
    get ready() {
      return state === 'ok';
    },
    load,
    reload: () => (state === 'ok' && current ? current : start()),
    dispose() {
      disposed = true;
      if (url) URL.revokeObjectURL(url);
      url = null;
    },
  };
}
