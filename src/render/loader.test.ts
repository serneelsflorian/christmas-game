// V1 (#72): the image loader always settles, so the start card's button can never wait for ever.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadImages } from './loader.ts';

type Answer = 'ok' | 'fail' | 'hang' | 'loaded-but-no-decode';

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
        if (a === 'hang') return new Promise<void>(() => {});
        if (a !== 'fail') Object.assign(img, { complete: true, naturalWidth: 10 });
        return a === 'ok' ? Promise.resolve() : Promise.reject(new Error('EncodingError'));
      },
      removeAttribute: () => void cancelled.push(img.src),
    };
    return img as unknown as HTMLImageElement;
  };
  return { create, attempts, cancelled };
}
const opts = (f: ReturnType<typeof fakes>, signal = new AbortController().signal) => ({ signal, create: f.create, retryDelayMs: 1, timeoutMs: 200 });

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

test('a loaded image the browser will not decode ahead still counts', async () => {
  const f = fakes({ a: ['loaded-but-no-decode'] });
  assert.equal((await loadImages(['a'], opts(f)))!.size, 1);
});

test('a new link stops it at once', async () => {
  const f = fakes({ a: ['hang'] });
  const ac = new AbortController();
  const p = loadImages(['a'], { ...opts(f, ac.signal), timeoutMs: 60_000 });
  ac.abort();
  assert.equal(await p, null);
  assert.deepEqual(f.cancelled, ['a']);
  assert.equal(await loadImages(['a'], opts(f, ac.signal)), null, 'aborted before it began');
});
