// F17: the synth's iOS session and interruption handling, with a fake AudioContext, navigator and
// event target (no audio is made).
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createSynth, FADE_OUT_S, type Synth } from './synth.ts';

// every synth is destroyed after its test, also when an assertion failed (its timers would keep node running)
const live: Synth[] = [];
afterEach(() => {
  for (const s of live.splice(0)) s.destroy();
});

class FakeParam {
  value = 0;
  cancelScheduledValues() {}
  setValueAtTime() {}
  linearRampToValueAtTime(v: number) {
    this.value = v;
  }
  setTargetAtTime() {}
}
class FakeNode {
  gain = new FakeParam();
  frequency = new FakeParam();
  type = '';
  onended: (() => void) | null = null;
  connect<T>(n: T): T {
    return n;
  }
  disconnect() {}
  start() {}
  stop() {}
}

function setup(opts: { allow?: boolean; asyncSuspend?: boolean } = {}) {
  const log: string[] = [];
  let type = 'auto';
  const nav = {
    audioSession: {
      get type() {
        return type;
      },
      set type(v: string) {
        type = v;
        log.push(`session=${v}`);
      },
    },
  };
  const target = new EventTarget();
  const made: FakeCtx[] = [];
  class FakeCtx extends EventTarget {
    state = 'suspended';
    currentTime = 0;
    destination = new FakeNode();
    allow = opts.allow ?? true;
    resumes = 0;
    constructor() {
      super();
      log.push(`new AudioContext (session ${type})`);
      made.push(this);
    }
    createGain() {
      return new FakeNode();
    }
    createBiquadFilter() {
      return new FakeNode();
    }
    createOscillator() {
      return new FakeNode();
    }
    set(s: string) {
      if (this.state === s) return;
      this.state = s;
      this.dispatchEvent(new Event('statechange'));
    }
    resume() {
      this.resumes++;
      if (!this.allow) return Promise.reject(new Error('not allowed'));
      this.set('running');
      return Promise.resolve();
    }
    suspend() {
      // real browsers settle suspend() later: asyncSuspend lands it on a later task
      if (!opts.asyncSuspend) {
        this.set('suspended');
        return Promise.resolve();
      }
      return new Promise<void>((r) =>
        setTimeout(() => {
          this.set('suspended');
          r();
        }, 5),
      );
    }
    close() {
      this.set('closed');
      return Promise.resolve();
    }
  }
  const synth = createSynth({ AudioContext: FakeCtx as unknown as typeof AudioContext, navigator: nav, target });
  live.push(synth);
  return { synth, log, target, made, session: () => type };
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const tapAnywhere = (t: EventTarget) => t.dispatchEvent(new Event('touchend'));

test("start() sets 'playback' before the context exists, stop() puts 'auto' back once the fade is done", async () => {
  const { synth, log, session } = setup();
  synth.start();
  assert.deepEqual(log.slice(0, 2), ['session=playback', 'new AudioContext (session playback)']);
  synth.stop();
  assert.equal(session(), 'playback'); // still fading out
  await wait(FADE_OUT_S * 1000 + 120);
  assert.equal(session(), 'auto');
  synth.start(); // every turn-on asks again
  assert.equal(session(), 'playback');
  synth.destroy();
  assert.equal(session(), 'auto');
});

test('turned on again during the fade-out: the session stays playback', async () => {
  const { synth, session } = setup();
  synth.start();
  synth.stop();
  synth.start();
  await wait(FADE_OUT_S * 1000 + 120);
  assert.equal(session(), 'playback');
  synth.destroy();
});

test('our own first start that the browser refuses: the next tap anywhere unlocks it', async () => {
  const { synth, made, target } = setup({ allow: false });
  synth.start();
  await wait(0);
  const c = made[0];
  assert.equal(synth.blocked, true);
  assert.notEqual(synth.blockedEpisode, 0);
  c.allow = true;
  tapAnywhere(target);
  await wait(0);
  assert.equal(c.state, 'running');
  assert.equal(synth.blocked, false);
  assert.equal(synth.blockedEpisode, 0);
  synth.destroy();
});

test("interrupted from outside (another app's audio): a stray tap doesn't resume it, the toggle does", async () => {
  const { synth, made, target } = setup();
  synth.start();
  const c = made[0];
  assert.equal(c.state, 'running');
  c.set('interrupted');
  assert.equal(synth.blocked, true);
  const episode = synth.blockedEpisode;
  assert.notEqual(episode, 0);
  const before = c.resumes;
  tapAnywhere(target);
  target.dispatchEvent(new Event('click'));
  await wait(0);
  assert.equal(c.resumes, before, 'no resume from a tap anywhere');
  assert.equal(synth.blocked, true);
  // the explicit turn-on (toggle revive or "Begin met opruimen") resumes it
  c.allow = false; // still held by the other app: stays blocked in the same wait, no tap-anywhere
  synth.start();
  await wait(0);
  assert.equal(c.resumes, before + 1);
  assert.equal(synth.blockedEpisode, episode);
  tapAnywhere(target);
  await wait(0);
  assert.equal(c.resumes, before + 1);
  c.allow = true;
  synth.start();
  assert.equal(c.state, 'running');
  assert.equal(synth.blocked, false);
  synth.destroy();
});

test('interrupted tells an outside interruption from our own start still waiting for its tap (F21)', async () => {
  const { synth, made } = setup({ allow: false });
  synth.start(); // our own start, refused for now: blocked, waiting for a tap anywhere
  await wait(0);
  assert.equal(synth.blocked, true);
  assert.equal(synth.interrupted, false);
  const c = made[0];
  c.allow = true;
  synth.start();
  assert.equal(c.state, 'running');
  assert.equal(synth.interrupted, false);
  c.set('interrupted');
  assert.equal(synth.interrupted, true);
  synth.start();
  assert.equal(synth.interrupted, false);
  c.set('interrupted');
  synth.stop();
  assert.equal(synth.interrupted, false, 'off: not waiting for anything');
});

test('interrupted from outside, then the page hidden and shown: no automatic resume, a new wait', async () => {
  const { synth, made, target } = setup();
  synth.start();
  const c = made[0];
  c.set('interrupted');
  const first = synth.blockedEpisode;
  synth.pause();
  assert.equal(synth.blocked, false);
  const before = c.resumes;
  synth.resume();
  tapAnywhere(target);
  await wait(0);
  assert.equal(c.resumes, before);
  assert.equal(synth.blocked, true);
  assert.notEqual(synth.blockedEpisode, first);
  synth.destroy();
});

test('stopped during an outside interruption, turned on later: a fresh start that a tap may unlock', async () => {
  const { synth, made, target } = setup();
  synth.start();
  const c = made[0];
  c.set('interrupted');
  synth.stop();
  await wait(FADE_OUT_S * 1000 + 120);
  c.allow = false;
  synth.start();
  await wait(0);
  assert.equal(synth.blocked, true);
  c.allow = true;
  tapAnywhere(target);
  await wait(0);
  assert.equal(c.state, 'running');
  synth.destroy();
});

test("an unasked 'suspended' (our own pause's suspend landing late) is not an outside interruption: a tap anywhere resumes", async () => {
  const { synth, made, target } = setup({ asyncSuspend: true });
  synth.start();
  const c = made[0];
  assert.equal(c.state, 'running');
  synth.pause(); // hidden: suspend() still on its way
  synth.resume(); // shown again before it lands: still 'running', nothing armed
  assert.equal(synth.blocked, false);
  await wait(20); // the late suspend lands
  assert.equal(c.state, 'suspended');
  assert.equal(synth.blocked, true);
  tapAnywhere(target);
  await wait(0);
  assert.equal(c.state, 'running');
  assert.equal(synth.blocked, false);
  synth.destroy();
});

test("a 'suspended' from outside while on (not 'interrupted'): the next tap anywhere resumes it (F15)", async () => {
  const { synth, made, target } = setup();
  synth.start();
  const c = made[0];
  c.set('suspended');
  assert.equal(synth.blocked, true);
  tapAnywhere(target);
  await wait(0);
  assert.equal(c.state, 'running');
  synth.destroy();
});
