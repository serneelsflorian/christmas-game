// V1 (#72): fetches and decodes the images of a rendered scene before play starts. It always settles while the page is
// visible: with every image, or with null (an image failed twice, nothing more came in, or a new link took over), and
// then the game shows the flat version of the scene. The clock stands still in a hidden tab: browsers hold back
// decoding there, and nobody is waiting.

/** Give up after this long without a single new image, and after this long in all (visible time). */
export const STALL_MS = 15_000;
export const TOTAL_MS = 40_000;
const TICK_MS = 500;
const RETRY_DELAY_MS = 400;

export type Images = ReadonlyMap<string, HTMLImageElement>;

export interface LoadOptions {
  signal: AbortSignal;
  stallMs?: number;
  totalMs?: number;
  tickMs?: number;
  retryDelayMs?: number;
  /** Tests pass fakes. */
  create?: () => HTMLImageElement;
  hidden?: () => boolean;
}

const loaded = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

export function loadImages(urls: readonly string[], o: LoadOptions): Promise<Images | null> {
  const create = o.create ?? (() => new Image());
  const hidden = o.hidden ?? (() => document.hidden);
  const tickMs = o.tickMs ?? TICK_MS;
  const wanted = new Set(urls);
  const pending = new Map<string, HTMLImageElement>();
  const done = new Map<string, HTMLImageElement>();
  let settled = false;
  let stall = 0;
  let total = 0;

  return new Promise((resolve) => {
    const settle = (result: Images | null) => {
      if (settled) return;
      settled = true;
      clearInterval(timer);
      o.signal.removeEventListener('abort', giveUp);
      // stops the downloads still running, without an error in the console
      for (const img of pending.values()) img.removeAttribute('src');
      pending.clear();
      resolve(result);
    };
    const giveUp = () => settle(null);
    const accept = (url: string, img: HTMLImageElement) => {
      if (settled || done.has(url)) return;
      pending.delete(url);
      done.set(url, img);
      stall = 0;
      if (done.size === wanted.size) settle(done);
    };
    /** Images that are in but whose decode() has not answered: good enough, the browser decodes them when it paints. */
    const acceptLoaded = () => {
      for (const [url, img] of [...pending]) if (loaded(img)) accept(url, img);
    };

    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      // at most two ticks: a page that was frozen did not wait all that time
      const dt = Math.min(now - last, 2 * tickMs);
      last = now;
      if (hidden()) return acceptLoaded();
      stall += dt;
      total += dt;
      if (stall < (o.stallMs ?? STALL_MS) && total < (o.totalMs ?? TOTAL_MS)) return;
      acceptLoaded();
      if (total >= (o.totalMs ?? TOTAL_MS) || stall > 0) giveUp();
    }, tickMs);
    o.signal.addEventListener('abort', giveUp);
    if (o.signal.aborted) return giveUp();

    const fetchOne = async (url: string): Promise<HTMLImageElement | null> => {
      const img = create();
      // painted in the same frame as it is shown, never a frame later (no flash on the first grab)
      img.decoding = 'sync';
      img.alt = '';
      img.draggable = false;
      pending.set(url, img);
      img.src = url;
      try {
        await img.decode();
      } catch {
        // some browsers refuse decode() for an image that loaded fine
        if (!loaded(img)) return null;
      }
      return img;
    };
    const load = async (url: string) => {
      let img = await fetchOne(url);
      if (!img && !settled) {
        pending.delete(url);
        await new Promise((r) => setTimeout(r, o.retryDelayMs ?? RETRY_DELAY_MS));
        if (!settled) img = await fetchOne(url);
      }
      if (img) accept(url, img);
      else if (!settled) {
        pending.delete(url);
        giveUp();
      }
    };
    if (wanted.size === 0) return settle(done);
    for (const url of wanted) void load(url);
  });
}
