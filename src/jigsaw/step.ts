// F14: the jigsaw step inside the F7 opening (docs/design/jigsaw.md sections 3, 7, 8). The photo is
// fetched, decoded and cropped as soon as the level loads (like the present photo, src/present.ts).
// At F7's gate the reveal asks this step for an interlude: the lid clunks shut, a lock pops on, the
// "One more thing…" card rises, and "Solve the puzzle" opens the jigsaw; once solved, the board
// folds back into the present, the lock pops off and F7 goes on from the lid popping.
// No jigsaw photo, or one that is not ready at the gate or failed: no interlude, silently, and the
// present opens exactly as without F14.
import { deviceStore } from '../storage.ts';
import type { Difficulty } from '../levelConfig.ts';
import { JIGSAW_LAYOUT, JIGSAW_PLAY, JIGSAW_TEXT, jigsawText } from './config.ts';
import { cropRect } from './geometry.ts';
import { markSolved, solvedKey, wasSolved } from './solved.ts';
import { createJigsawView, type JigsawImage, type JigsawView } from './view.ts';
import type { CoachMemory } from '../guide/coach.ts';

export interface JigsawSource {
  /** The cropped image, or null when there is none or it failed. Never rejects. */
  load(): Promise<JigsawImage | null>;
  /** The image if it is ready now (the gate never waits for it), else null. */
  current(): JigsawImage | null;
  /** Revokes the blob: URLs (on teardown). */
  dispose(): void;
}

/**
 * Starts fetching and decoding the jigsaw photo now. It is redrawn once through a canvas: cropped
 * to the clamped ratio (section 5.2: 9:16 .. 3:2, centred, 40 % from the top), its EXIF orientation
 * applied the same way in every browser, and scaled down to a long side of JIGSAW_PLAY.imageMaxPx,
 * so every piece shares one small bitmap. Any failure resolves to null.
 */
export function createJigsawSource(fetchJigsaw: (() => Promise<Blob>) | null): JigsawSource {
  const urls: string[] = [];
  let disposed = false;
  let ready: JigsawImage | null = null;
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

  async function loadOnce(): Promise<JigsawImage | null> {
    if (!fetchJigsaw) return null;
    const blob = await fetchJigsaw();
    const img = new Image();
    img.src = track(URL.createObjectURL(blob));
    await img.decode();
    // naturalWidth/Height and drawImage both follow the EXIF orientation (image-orientation: from-image)
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh) throw new Error('empty image');
    const crop = cropRect(nw, nh, JIGSAW_LAYOUT);
    const k = Math.min(1, JIGSAW_PLAY.imageMaxPx / Math.max(crop.w, crop.h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(2, Math.round(crop.w * k));
    canvas.height = Math.max(2, Math.round(crop.h * k));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.fillStyle = '#fff'; // a transparent PNG gets a plain background instead of black in the JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);
    const drawn = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    revoke(img.src);
    if (!drawn) throw new Error('toBlob');
    return { url: track(URL.createObjectURL(drawn)), width: canvas.width, height: canvas.height, sourceShort: Math.min(nw, nh) };
  }

  const loading = loadOnce()
    .then((image) => {
      if (!disposed) ready = image;
      return image;
    })
    .catch((err: unknown) => {
      if (import.meta.env?.DEV) console.info('[jigsaw] photo failed, the jigsaw will be skipped', err);
      return null;
    });
  return {
    load: () => loading,
    current: () => ready,
    dispose() {
      disposed = true;
      ready = null;
      for (const u of urls) URL.revokeObjectURL(u);
      urls.length = 0;
    },
  };
}

/** What F7 hands over at its gate (src/reveal.ts). */
export interface GateContext {
  /** The reveal overlay: the puzzle card and the jigsaw go in here. */
  host: HTMLElement;
  /** F7's stage present, or null in reduced motion (no stage present there). */
  stage: HTMLElement | null;
  /** F7's scrim (the jigsaw has its own, darker one while it shows). */
  scrim: HTMLElement;
  /** The stage centre, and F7's transform for the stage present at a point and scale. */
  centre: { x: number; y: number };
  stageAt(c: { x: number; y: number }, scale: number): string;
}

export interface JigsawStep {
  /**
   * At F7's gate: a promise that resolves when the jigsaw is solved and handed back (H + 620), or
   * null to go on at once (no photo ready, it failed, or solved already in this play).
   */
  interlude(ctx: GateContext): Promise<void> | null;
  /** The level restarted ("Play again", the HUD restart): the next win brings a freshly cut jigsaw. */
  reset(): void;
  /** A toast in the jigsaw's pill slot; false when no jigsaw is showing. */
  toast(text: string, ms: number): boolean;
  destroy(): void;
}

export interface JigsawStepOptions {
  difficulty: Difficulty;
  /** The card's token: only its hash goes into storage ("solved before on this device"). */
  token: string | null;
  /** The F15 music toggle for the jigsaw HUD (a new button each time, kept in step by its owner). */
  musicButton?: () => HTMLElement;
  /** Inline SVG markup (src/assets.ts; passed in so this module runs under node). F18: the guide's icons too. */
  icons: { peek: string; piece: string; check: string; sparkle: string; lock: string; hint?: string; hintLit?: string; how?: string; edge?: string };
  /** F18: "the coach has been seen", shared with the room (once per device per mode). */
  coach?: CoachMemory | null;
  /** F28: a card with only christmas wishes. */
  noPresent?: boolean;
}

const EO = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EIN = 'cubic-bezier(0.55, 0, 1, 0.45)';
const SPR = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

function randomSeed(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0];
}


export function createJigsawStep(source: JigsawSource, opts: JigsawStepOptions): JigsawStep {
  /** Solved, or skipped, in this play: the present opens straight away until reset(). */
  let passed = false;
  /** Solved in this page session: "Play again" offers "Solve it for me" at once even without storage or crypto.subtle. */
  let solvedThisSession = false;
  let generation = 0;
  let view: JigsawView | null = null;
  let parts: Element[] = [];
  let anims: Animation[] = [];
  let timers: number[] = [];
  const store = deviceStore();
  let key: string | null = null;
  if (opts.token) void solvedKey(opts.token).then((k) => (key = k));

  const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
  const an = (e: Element | null | undefined, keys: Keyframe[], o: KeyframeAnimationOptions) => {
    if (!e) return null;
    const a = e.animate(keys, o);
    anims.push(a);
    return a;
  };
  function clear() {
    for (const t of timers) window.clearTimeout(t);
    timers = [];
    view?.destroy();
    view = null;
    for (const a of anims) a.cancel();
    anims = [];
    for (const p of parts) p.remove();
    parts = [];
  }

  function interlude(ctx: GateContext): Promise<void> | null {
    if (passed) return null;
    const image = source.current();
    passed = true; // from here on this play opens straight away (section 7), whatever happens below
    if (!image) {
      if (import.meta.env?.DEV) console.info('[jigsaw] photo not ready at the gate: skipped');
      return null;
    }
    const gen = ++generation;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const seed = randomSeed();
    if (import.meta.env?.DEV) console.info('[jigsaw] seed', seed);
    const { host, stage, scrim, centre, stageAt } = ctx;
    const doc = host.ownerDocument;

    return new Promise<void>((resolve) => {
      const alive = () => gen === generation;
      // ---------- J: the lid clunks shut and the lock pops on (3.2) ----------
      let lock: HTMLElement | null = null;
      if (stage && !reduced) {
        lock = doc.createElement('span');
        lock.className = 'stage-lock';
        lock.innerHTML = opts.icons.lock;
        stage.append(lock);
        parts.push(lock);
        an(stage.querySelector('.stage-lid'), [{ translate: '0 0' }, { translate: '0 -6px', offset: 0.4 }, { translate: '0 0' }], { duration: 280, easing: SPR });
        an(lock, [{ scale: 0 }, { scale: 1 }], { duration: 280, easing: SPR, fill: 'both' });
      }

      // ---------- the puzzle card ----------
      const layer = doc.createElement('div');
      layer.className = 'card-layer puzzle-layer';
      layer.inert = true;
      const card = doc.createElement('section');
      card.className = `card puzzle-card${stage && !reduced ? '' : ' no-gift'}`;
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-modal', 'true');
      card.setAttribute('aria-labelledby', 'puzzle-title');
      const title = doc.createElement('h1');
      title.className = 'card-title';
      title.id = 'puzzle-title';
      title.tabIndex = -1;
      title.textContent = JIGSAW_TEXT.cardTitle;
      const body = doc.createElement('p');
      body.className = 'card-body';
      body.textContent = jigsawText(opts.noPresent).cardBody;
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary';
      btn.textContent = JIGSAW_TEXT.cardButton;
      card.append(title, body, btn);
      layer.append(card);
      // no close: Escape and scrim taps do nothing here (3.2)
      layer.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') e.preventDefault();
      });

      const cardIn = reduced ? 0 : 280;
      const cardDur = reduced ? 200 : 420;
      later(cardIn, () => {
        if (!alive()) return;
        host.append(layer);
        parts.push(layer);
        layer.classList.add('is-on');
        an(card, [{ opacity: 0, translate: reduced ? '0 0' : '0 24px' }, { opacity: 1, translate: '0 0' }], { duration: cardDur, easing: EO, fill: 'backwards' });
        if (stage && !reduced) {
          // the present rests on the card: its bottom 8 px below the card top (it is 64 x 1.6 tall);
          // offsetTop is the card's resting place (its entrance translate is not counted)
          const cardTop = layer.offsetTop + card.offsetTop;
          const target = { x: host.clientWidth / 2, y: cardTop + (doc.documentElement.dataset.ui === 'new' ? 14 : 8) - (64 * 1.6) / 2 };
          stage.style.zIndex = '9'; // above the card: the present sits on its top edge
          an(stage, [{ transform: stageAt(centre, 2.25) }, { transform: stageAt(target, 1.6) }], { duration: 420, easing: EO, fill: 'forwards' });
        }
        later(cardDur, () => {
          if (!alive()) return;
          layer.inert = false;
          title.focus({ preventScroll: true });
        });
      });

      // ---------- S: "Solve the puzzle" ----------
      btn.addEventListener(
        'click',
        () => {
          if (!alive() || view) return;
          layer.inert = true;
          if (reduced) layer.remove();
          else {
            an(card, [{ opacity: 1 }, { opacity: 0, translate: '0 16px' }], { duration: 200, easing: EIN, fill: 'forwards' });
            later(200, () => layer.remove());
          }
          // the jigsaw's own darker scrim replaces F7's while it shows
          an(scrim, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
          view = createJigsawView(host, {
            image,
            mode: opts.difficulty,
            seed,
            solvedBefore: solvedThisSession || wasSolved(store, key),
            musicButton: opts.musicButton?.() ?? null,
            icons: opts.icons,
            coach: opts.coach ?? null,
            noPresent: opts.noPresent,
            onSolved: () => handOver(),
          });
          const v = view;
          const br = v.frame.getBoundingClientRect();
          const hr = host.getBoundingClientRect();
          const boardCentre = { x: br.left - hr.left + br.width / 2, y: br.top - hr.top + br.height / 2 };
          if (stage && !reduced) {
            const sr = stage.getBoundingClientRect();
            const from = { x: sr.left - hr.left + sr.width / 2, y: sr.top - hr.top + sr.height / 2 };
            an(stage, [{ transform: stageAt(from, 1.6), opacity: 1 }, { transform: stageAt(boardCentre, 1), opacity: 0 }], { duration: 420, easing: EIN, fill: 'forwards' });
          }
          v.enter(reduced ? null : { x: br.left + br.width / 2, y: br.top + br.height / 2 });
        },
        { once: true },
      );

      // ---------- solved + hold: H, the hand-over (3.5) ----------
      function handOver() {
        if (!alive() || !view) return;
        passed = true;
        solvedThisSession = true;
        markSolved(store, key);
        const v = view;
        const finish = () => {
          if (!alive()) return;
          clear();
          // V8: the scrim's own fade-in may have been dropped by the browser meanwhile (a finished animation under a newer one)
          if (doc.documentElement.dataset.ui === 'new') scrim.style.opacity = '1';
          if (stage) stage.style.zIndex = '';
          resolve();
        };
        // The scrim's and the present's resting state are set on the elements themselves: the browser has dropped
        // the opening's own filled animations by now (replaced by the jigsaw's), so once clear() cancels these,
        // nothing else holds them. resetOverlay() in reveal.ts clears both.
        scrim.style.opacity = '1';
        if (reduced || !stage) {
          an(v.root, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
          an(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'forwards' });
          later(200, finish);
          return;
        }
        const hr = host.getBoundingClientRect();
        const br = v.frame.getBoundingClientRect();
        const bc = { x: br.left - hr.left + br.width / 2, y: br.top - hr.top + br.height / 2 };
        an(v.hud, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
        an(v.frame, [{ translate: '0 0', scale: 1, opacity: 1 }, { translate: `${centre.x - bc.x}px ${centre.y - bc.y}px`, scale: 0.25, opacity: 0 }], { duration: 420, easing: EIN, fill: 'forwards' });
        an(v.root, [{ backgroundColor: 'rgba(43, 28, 36, 0.62)' }, { backgroundColor: 'rgba(43, 28, 36, 0)' }], { duration: 420, fill: 'forwards' });
        an(v.root.querySelector('.jig-table'), [{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: 'forwards' }); // V8: the table
        an(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, fill: 'forwards' });
        an(v.root.querySelector('.jig-tray'), [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
        // the present (still locked) comes back at the stage centre
        stage.style.transform = stageAt(centre, 2.25);
        stage.style.opacity = '1';
        for (const a of anims) if (a.effect && (a.effect as KeyframeEffect).target === stage) a.cancel();
        an(stage, [{ transform: stageAt(centre, 1.8), opacity: 0 }, { transform: stageAt(centre, 2.25), opacity: 1 }], { duration: 280, delay: 140, easing: SPR, fill: 'backwards' });
        later(420, () => {
          if (!alive() || !lock) return;
          an(lock, [{ scale: 1 }, { scale: 0 }], { duration: 200, easing: EIN, fill: 'forwards' });
          sparkleAround();
        });
        later(620, finish);
      }

      function sparkleAround() {
        const spots: [number, number, number, number][] = [
          [-70, -40, 22, 0],
          [72, -10, 18, 120],
          [0, 78, 16, 240],
        ];
        for (const [dx, dy, s, delay] of spots) {
          const sp = doc.createElement('span');
          sp.className = 'jig-sparkle stage-sparkle';
          sp.innerHTML = opts.icons.sparkle;
          Object.assign(sp.style, { left: `${centre.x + dx - s / 2}px`, top: `${centre.y + dy - s / 2}px`, width: `${s}px`, height: `${s}px` });
          host.append(sp);
          parts.push(sp);
          an(sp, [{ scale: 0.2, rotate: '-30deg', opacity: 0 }, { scale: 1, rotate: '0deg', opacity: 1, offset: 0.4 }, { scale: 0.9, opacity: 0 }], { duration: 520, delay, fill: 'both', easing: EO });
        }
      }
    });
  }

  return {
    interlude,
    reset() {
      generation++;
      passed = false;
      clear();
    },
    toast(text, ms) {
      if (!view || view.solved) return false;
      view.showToast(text, ms);
      return true;
    },
    destroy() {
      generation++;
      clear();
    },
  };
}
