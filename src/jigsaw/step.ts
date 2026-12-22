// F14: the jigsaw step between the tidy-up and the present. The photo is fetched and decoded as soon
// as the level loads (like the present photo, src/present.ts); the present tap then shows the jigsaw,
// and solving (or skipping) it opens the present. No jigsaw photo, or one that does not arrive in
// time or does not decode: the present opens right away, exactly as without F14.
import type { Difficulty } from '../levelConfig.ts';
import type { Game } from '../game.ts';
import { JIGSAW_PIECES, JIGSAW_PLAY, JIGSAW_TEXT } from './config.ts';
import { createJigsawView, type JigsawImage, type JigsawView } from './view.ts';

export interface JigsawSource {
  /** The image ready to cut, or null when there is none or it failed (the step is then skipped). Never rejects. */
  load(): Promise<JigsawImage | null>;
  /** Revokes the blob: URLs (on teardown). */
  dispose(): void;
}

/**
 * Starts fetching and decoding the jigsaw photo now. The photo is always redrawn once through a
 * canvas: that applies its EXIF orientation the same way in every browser (the pieces then never
 * depend on how an SVG <image> treats it) and scales a large photo down (long side
 * JIGSAW_PLAY.imageMaxPx) so that dragging stays smooth on phones. Any failure resolves to null.
 */
export function createJigsawSource(fetchJigsaw: (() => Promise<Blob>) | null): JigsawSource {
  const urls: string[] = [];
  let disposed = false;
  const track = (url: string) => {
    if (disposed) URL.revokeObjectURL(url);
    else urls.push(url);
    return url;
  };
  const revoke = (url: string) => {
    URL.revokeObjectURL(url);
    const i = urls.indexOf(url);
    if (i !== -1) urls.splice(i, 1);
  };

  async function decode(blob: Blob): Promise<HTMLImageElement> {
    const img = new Image();
    img.src = track(URL.createObjectURL(blob));
    await img.decode();
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('empty image');
    return img;
  }

  async function loadOnce(): Promise<JigsawImage | null> {
    if (!fetchJigsaw) return null;
    const img = await decode(await fetchJigsaw());
    // naturalWidth/Height and drawImage both follow the EXIF orientation (image-orientation: from-image).
    const original = { url: img.src, width: img.naturalWidth, height: img.naturalHeight };
    const k = Math.min(1, JIGSAW_PLAY.imageMaxPx / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = canvas.getContext('2d');
    if (!ctx) return original;
    ctx.fillStyle = '#fff'; // a transparent PNG gets a plain background instead of black in the JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const drawn = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!drawn) return original; // keep the original (its blob: URL stays until dispose)
    const url = track(URL.createObjectURL(drawn));
    revoke(original.url); // the decoded original is no longer needed
    return { url, width: canvas.width, height: canvas.height };
  }

  const ready = loadOnce().catch(() => null);
  return {
    load: () => ready,
    dispose() {
      disposed = true;
      for (const u of urls) URL.revokeObjectURL(u);
      urls.length = 0;
    },
  };
}

export interface JigsawStep {
  /** The present was tapped: shows the jigsaw if there is one to solve, then calls `next` (the reveal). */
  open(next: () => void): void;
  /** The level restarted ("Play again", the HUD restart): the next tap brings a freshly cut jigsaw. */
  reset(): void;
  destroy(): void;
}

function randomSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0];
}

export function createJigsawStep(root: HTMLElement, game: Game, source: JigsawSource, difficulty: Difficulty): JigsawStep {
  /** Solved, skipped or not available in this play: the present opens straight away until reset(). */
  let passed = false;
  let waiting = false;
  let view: JigsawView | null = null;
  let generation = 0;
  let note: HTMLElement | null = null;

  function showNote() {
    note = root.ownerDocument.createElement('p');
    note.className = 'loading-note';
    note.setAttribute('role', 'status');
    note.textContent = JIGSAW_TEXT.loading;
    root.append(note);
  }
  function hideNote() {
    note?.remove();
    note = null;
  }

  function close() {
    view?.destroy();
    view = null;
    game.setInert(false);
  }

  return {
    open(next) {
      if (passed) return next();
      if (waiting || view) return;
      waiting = true;
      const gen = generation;
      // A photo that is still loading gets a short wait (with a note, like the level's loading note,
      // which fades in after 300 ms so a photo that is already here shows nothing); one that is not
      // there by then is skipped.
      showNote();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), JIGSAW_PLAY.loadWaitMs)));
      void Promise.race([source.load(), late]).then((image) => {
        clearTimeout(timer);
        if (gen !== generation) return; // reset or destroyed meanwhile (they cleared the wait)
        waiting = false;
        hideNote();
        if (!image) {
          passed = true;
          return next();
        }
        game.setInert(true);
        const finish = () => {
          passed = true;
          close();
          next();
        };
        view = createJigsawView(root, { image, pieces: JIGSAW_PIECES[difficulty], seed: randomSeed(), onSolved: finish, onSkip: finish });
      });
    },
    reset() {
      generation++;
      passed = false;
      waiting = false;
      hideNote();
      if (view) close();
    },
    destroy() {
      generation++;
      waiting = false;
      hideNote();
      view?.destroy();
      view = null;
    },
  };
}
