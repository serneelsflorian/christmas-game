// F21: music is on by default, but nothing plays before the "Start tidying" tap (startIfOn), and a
// stored "off" stays silent. createMusic with a fake synth, a fake window (Web Audio present) and a
// plain EventTarget as the document; no buttons are made, so no DOM is needed.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createMusic, MUSIC_KEY, type Music } from './music.ts';
import type { Synth } from './synth.ts';

const g = globalThis as unknown as { window?: unknown; document?: unknown };
g.window = { AudioContext: class {} };
g.document = new EventTarget();

const live: Music[] = [];
afterEach(() => {
  for (const m of live.splice(0)) m.destroy();
});

function fakeStore(init: Record<string, string> = {}) {
  const data = new Map(Object.entries(init));
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

function setup(store: ReturnType<typeof fakeStore> | null) {
  const log = { made: 0, starts: 0, toasts: [] as string[] };
  let playing = false;
  const synth = (): Synth => {
    log.made++;
    return {
      start() {
        log.starts++;
        playing = true;
        return 'Jingle Bells';
      },
      stop() {
        playing = false;
      },
      pause() {},
      resume() {},
      get playing() {
        return playing;
      },
      state: 'running',
      blocked: false,
      blockedEpisode: 0,
      destroy() {
        playing = false;
      },
    };
  };
  const music = createMusic({ store, toast: (t) => log.toasts.push(t), icons: { on: '<svg/>', off: '<svg/>' }, synth });
  live.push(music);
  return { music, log };
}

test('fresh device: on, but no audio is made before the Start tap', () => {
  const { music, log } = setup(fakeStore());
  assert.equal(music.on, true);
  assert.equal(log.made, 0, 'no synth (no AudioContext) on load');
  assert.equal(log.starts, 0);
});

test('the Start tap begins playback when on, once, without a toast', () => {
  const store = fakeStore();
  const { music, log } = setup(store);
  music.startIfOn();
  assert.equal(log.made, 1);
  assert.equal(log.starts, 1);
  music.startIfOn(); // "Play again" brings the start card back while it plays: no second start
  assert.equal(log.starts, 1);
  assert.deepEqual(log.toasts, [], 'no "Now playing" toast on Start');
  assert.equal(store.data.has(MUSIC_KEY), false, 'the default is not written; only a toggle stores a choice');
});

test('a stored "off" stays off: the Start tap makes no audio', () => {
  const { music, log } = setup(fakeStore({ [MUSIC_KEY]: 'off' }));
  assert.equal(music.on, false);
  music.startIfOn();
  assert.equal(log.made, 0);
  assert.equal(log.starts, 0);
});

test('a stored "on" and no storage at all both start on the Start tap', () => {
  for (const store of [fakeStore({ [MUSIC_KEY]: 'on' }), null]) {
    const { music, log } = setup(store);
    assert.equal(music.on, true);
    assert.equal(log.starts, 0);
    music.startIfOn();
    assert.equal(log.starts, 1);
  }
});
