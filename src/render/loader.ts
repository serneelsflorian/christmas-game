// V1 (#72): fetches and decodes the images of a rendered scene before play starts. It always settles: with every
// image, or with null (an image failed twice, the time is up, or a new link took over), and then the game shows the
// flat version of the scene.
export const IMAGE_TIMEOUT_MS = 15_000;
const RETRY_DELAY_MS = 400;

export type Images = ReadonlyMap<string, HTMLImageElement>;

export interface LoadOptions {
  signal: AbortSignal;
  timeoutMs?: number;
  retryDelayMs?: number;
  /** Tests pass a fake. */
  create?: () => HTMLImageElement;
}

export function loadImages(urls: readonly string[], o: LoadOptions): Promise<Images | null> {
  const create = o.create ?? (() => new Image());
  const pending = new Set<HTMLImageElement>();
  const done = new Map<string, HTMLImageElement>();
  const wanted = new Set(urls);
  let settled = false;

  return new Promise((resolve) => {
    const settle = (result: Images | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      o.signal.removeEventListener('abort', giveUp);
      // stops the downloads still running, without an error in the console
      for (const img of pending) img.removeAttribute('src');
      pending.clear();
      resolve(result);
    };
    const giveUp = () => settle(null);
    const timer = setTimeout(giveUp, o.timeoutMs ?? IMAGE_TIMEOUT_MS);
    o.signal.addEventListener('abort', giveUp);
    if (o.signal.aborted) return giveUp();

    const fetchOne = async (url: string): Promise<HTMLImageElement | null> => {
      const img = create();
      // painted in the same frame as it is shown, never a frame later (no flash on the first grab)
      img.decoding = 'sync';
      img.alt = '';
      img.draggable = false;
      pending.add(img);
      img.src = url;
      try {
        await img.decode();
      } catch {
        // some browsers refuse decode() for an image that loaded fine
        if (!(img.complete && img.naturalWidth > 0)) return null;
      } finally {
        pending.delete(img);
      }
      return img;
    };
    const load = async (url: string) => {
      let img = await fetchOne(url);
      if (!img && !settled) {
        await new Promise((r) => setTimeout(r, o.retryDelayMs ?? RETRY_DELAY_MS));
        if (!settled) img = await fetchOne(url);
      }
      if (settled) return;
      if (!img) return giveUp();
      done.set(url, img);
      if (done.size === wanted.size) settle(done);
    };
    if (wanted.size === 0) return settle(done);
    for (const url of wanted) void load(url);
  });
}
