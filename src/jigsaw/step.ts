// F14: the jigsaw step between the tidy-up and the present. The photo is fetched and decoded as soon
// as the level loads (like the present photo, src/present.ts); the present tap then shows the jigsaw,
// and solving (or skipping) it opens the present. No jigsaw photo, or one that does not arrive in
// time or does not decode: the present opens right away, exactly as without F14.
import type { Difficulty } from '../levelConfig.ts';
import type { Game } from '../game.ts';
import { JIGSAW_PIECES, JIGSAW_PLAY } from './config.ts';
import { createJigsawView, type JigsawImage, type JigsawView } from './view.ts';

export interface JigsawSource {
  /** The image ready to cut, or null when there is none or it failed (the step is then skipped). Never rejects. */
  load(): Promise<JigsawImage | null>;
  /** Revokes the blob: URLs (on teardown). */
  dispose(): void;
}

/**
 * Starts fetching and decoding the jigsaw photo now. A large photo is scaled down once (long side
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
    const long = Math.max(img.naturalWidth, img.naturalHeight);
    if (long <= JIGSAW_PLAY.imageMaxPx) return { url: img.src, width: img.naturalWidth, height: img.naturalHeight };
    const k = JIGSAW_PLAY.imageMaxPx / long;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * k);
    canvas.height = Math.round(img.naturalHeight * k);
    const ctx = canvas.getContext('2d');
    if (!ctx) return { url: img.src, width: img.naturalWidth, height: img.naturalHeight };
    ctx.fillStyle = '#fff'; // a transparent PNG gets a plain background instead of black in the JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const small = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!small) return { url: img.src, width: img.naturalWidth, height: img.naturalHeight };
    return { url: track(URL.createObjectURL(small)), width: canvas.width, height: canvas.height };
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
      // A photo that is still loading gets a short wait; one that is not there by then is skipped.
      let timer = 0;
      const late = new Promise<null>((resolve) => (timer = window.setTimeout(() => resolve(null), JIGSAW_PLAY.loadWaitMs)));
      void Promise.race([source.load(), late]).then((image) => {
        window.clearTimeout(timer);
        waiting = false;
        if (gen !== generation) return; // reset or destroyed meanwhile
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
      if (view) close();
    },
    destroy() {
      generation++;
      view?.destroy();
      view = null;
    },
  };
}
