// F21: music is on by default, but nothing plays before the "Begin met opruimen" tap (startIfOn), and a
// stored "off" stays silent. createMusic with a fake synth (its blocked, interrupted and state
// settable), a fake window (Web Audio present) and an EventTarget as the document that makes
// minimal fake buttons, so the card toggle can be tapped.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createMusic, MUSIC_KEY, type Music } from './music.ts';
import type { Synth } from './synth.ts';

class FakeButton extends EventTarget {
  type = '';
  className = '';
  hidden = false;
  disabled = false;
  tabIndex = 0;
  innerHTML = '';
  isConnected = true;
  dataset: Record<string, string> = {};
  attrs = new Map<string, string>();
  classList = { add() {}, toggle() {} };
  setAttribute(k: string, v: string) {
    this.attrs.set(k, v);
  }
}
const fakeDocument = Object.assign(new EventTarget(), { hidden: false, createElement: () => new FakeButton() });
const g = globalThis as unknown as Record<string, unknown>;
g.window = { AudioContext: class {} };
g.document = fakeDocument;
g.requestAnimationFrame = () => 0;

const live: Music[] = [];
afterEach(() => {
  for (const m of live.splice(0)) m.destroy();
});

function fakeStore(init: Record<string, string> = {}) {
  const data = new Map(Object.entries(init));
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

/** A synth whose waits are set by the test: `blocked` (a start of our own waiting for its tap) or `interrupted` (from outside). */
interface FakeSynth extends Synth {
  blocked: boolean;
  interrupted: boolean;
  state: AudioContextState | 'none';
}

function setup(store: ReturnType<typeof fakeStore> | null) {
  const log = { made: 0, starts: 0, stops: 0, toasts: [] as string[] };
  let fake: FakeSynth | null = null;
  const synth = (): Synth => {
    log.made++;
    let wanted = false;
    const s: FakeSynth = {
      blocked: false,
      interrupted: false,
      state: 'none',
      start() {
        log.starts++;
        wanted = true;
        if (s.interrupted) s.blocked = s.interrupted = false; // the explicit start brings it back
        s.state = s.blocked ? 'suspended' : 'running';
        return 'Jingle Bells';
      },
      stop() {
        log.stops++;
        wanted = false;
        s.blocked = false;
        s.interrupted = false;
      },
      pause() {},
      resume() {},
      get playing() {
        return wanted;
      },
      get blockedEpisode() {
        return s.blocked || s.interrupted ? 1 : 0;
      },
      destroy() {
        wanted = false;
      },
    };
    fake = s;
    return s;
  };
  const music = createMusic({ store, toast: (t) => log.toasts.push(t), icons: { on: '<svg/>', off: '<svg/>' }, synth });
  live.push(music);
  const card = music.button('card') as unknown as FakeButton;
  const tapCard = () => card.dispatchEvent(new Event('click'));
  return { music, log, tapCard, synth: () => fake! };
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

test('our own start still waiting for its resume (card toggle on, then Start at once): no second start', () => {
  const { music, log, tapCard, synth } = setup(fakeStore({ [MUSIC_KEY]: 'off' }));
  tapCard(); // on: the toggle's own start
  assert.equal(log.starts, 1);
  synth().blocked = true; // its resume() has not settled yet
  synth().state = 'suspended';
  music.startIfOn();
  assert.equal(log.starts, 1, 'the first notes are not scheduled twice; the tap-resume fallback retries the wait');
});

test('Start resumes a synth interrupted from outside (F17)', () => {
  const { music, log, synth } = setup(fakeStore());
  music.startIfOn();
  assert.equal(log.starts, 1);
  const s = synth();
  s.interrupted = true; // another app's audio, a call (the real synth is then blocked too)
  s.blocked = true;
  s.state = 'interrupted' as AudioContextState;
  music.startIfOn();
  assert.equal(log.starts, 2, 'Start is an explicit tap: it brings the music back');
  assert.equal(s.interrupted, false);
  assert.equal(s.blocked, false);
});

test('card toggle off, then Start: stays silent', () => {
  const { music, log, tapCard } = setup(fakeStore());
  tapCard(); // on by default: this tap turns it off
  assert.equal(music.on, false);
  music.startIfOn();
  assert.equal(log.starts, 0);
  assert.equal(log.made, 0, 'no audio was ever made');
});

test('card toggle off, then on, then Start: starts only once', () => {
  const { music, log, tapCard } = setup(fakeStore());
  tapCard(); // off
  tapCard(); // on: the toggle's own start, with its toast
  assert.equal(music.on, true);
  assert.equal(log.starts, 1);
  assert.equal(log.toasts.length, 1);
  music.startIfOn();
  assert.equal(log.starts, 1, 'already playing: Start adds nothing');
});
