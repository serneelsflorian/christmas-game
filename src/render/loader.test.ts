// V1 (#72): the image loader always settles, so the start card's button can never wait for ever.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadImages } from './loader.ts';

type Answer = 'ok' | 'fail' | 'hang' | 'loaded-but-no-decode' | 'loaded-decode-hangs' | number;

/** Fake <img> elements; `answers` gives what each attempt for a URL does (the last one repeats). */
function fakes(answers: Record<string, Answer[]> = {}) {
  const attempts: Record<string, number> = {};
  const cancelled: string[] = [];
  const create = () => {
    const img = {
      src: '',
      complete: false,
      naturalWidth: 0,
      decode() {
        const n = (attempts[img.src] = (attempts[img.src] ?? 0) + 1);
        const list = answers[img.src] ?? ['ok'];
        const a = list[Math.min(n, list.length) - 1];
        if (typeof a === 'number') return new Promise<void>((r) => setTimeout(r, a));
        if (a === 'loaded-decode-hangs') Object.assign(img, { complete: true, naturalWidth: 10 });
        if (a === 'hang' || a === 'loaded-decode-hangs') return new Promise<void>(() => {});
        if (a !== 'fail') Object.assign(img, { complete: true, naturalWidth: 10 });
        return a === 'ok' ? Promise.resolve() : Promise.reject(new Error('EncodingError'));
      },
      removeAttribute: () => void cancelled.push(img.src),
    };
    return img as unknown as HTMLImageElement;
  };
  return { create, attempts, cancelled };
}
const opts = (f: ReturnType<typeof fakes>, signal = new AbortController().signal) => ({ signal, create: f.create, retryDelayMs: 1, tickMs: 5, stallMs: 60, totalMs: 400, hidden: () => false });

test('gives every image, decoded once each', async () => {
  const f = fakes();
  const got = await loadImages(['a', 'b', 'a'], opts(f));
  assert.deepEqual([...got!.keys()].sort(), ['a', 'b']);
  assert.deepEqual(f.attempts, { a: 1, b: 1 });
  assert.equal((await loadImages([], opts(f)))!.size, 0);
});

test('an image that fails is tried once more', async () => {
  const f = fakes({ b: ['fail', 'ok'] });
  assert.equal((await loadImages(['a', 'b'], opts(f)))!.size, 2);
  assert.equal(f.attempts.b, 2);
});

test('an image that fails twice gives up and stops the other downloads', async () => {
  const f = fakes({ b: ['fail'], c: ['hang'] });
  assert.equal(await loadImages(['a', 'b', 'c'], opts(f)), null);
  assert.equal(f.attempts.b, 2);
  assert.deepEqual(f.cancelled, ['c']);
});

test('an image that never comes: the time runs out', async () => {
  const f = fakes({ b: ['hang'] });
  assert.equal(await loadImages(['a', 'b'], opts(f)), null);
  assert.deepEqual(f.cancelled, ['b']);
});

test('slow is fine as long as images keep coming, up to the overall limit', async () => {
  const f = fakes({ a: [40], b: [80], c: [120] });
  assert.equal((await loadImages(['a', 'b', 'c'], opts(f)))!.size, 3, 'longer than stallMs in all');
  const many = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`i${i}`, [(i + 1) * 45]]));
  assert.equal(await loadImages(Object.keys(many), { ...opts(fakes(many)), totalMs: 150 }), null);
});

test('at the limit, an image that is in counts although decode() never answered', async () => {
  const f = fakes({ b: ['loaded-decode-hangs'] });
  assert.equal((await loadImages(['a', 'b'], opts(f)))!.size, 2);
});

test('a hidden tab: the clock stands still, and images that are in count', async () => {
  let hidden = true;
  const f = fakes({ b: ['loaded-decode-hangs'], c: ['hang'] });
  assert.equal((await loadImages(['a', 'b'], { ...opts(f), hidden: () => true }))!.size, 2);
  let result: unknown = 'waiting';
  const p = loadImages(['a', 'c'], { ...opts(f), hidden: () => hidden }).then((r) => (result = r));
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(result, 'waiting');
  hidden = false;
  await p;
  assert.equal(result, null);
});

test('a loaded image the browser will not decode ahead still counts', async () => {
  const f = fakes({ a: ['loaded-but-no-decode'] });
  assert.equal((await loadImages(['a'], opts(f)))!.size, 1);
});

test('a new link stops it at once', async () => {
  const f = fakes({ a: ['hang'] });
  const ac = new AbortController();
  const p = loadImages(['a'], { ...opts(f, ac.signal), stallMs: 60_000 });
  ac.abort();
  assert.equal(await p, null);
  assert.deepEqual(f.cancelled, ['a']);
  assert.equal(await loadImages(['a'], opts(f, ac.signal)), null, 'aborted before it began');
});
