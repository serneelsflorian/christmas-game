// F15 review: tap-to-resume (arm/disarm) and the sequencer cursor, with fake targets, contexts and clocks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVATION_EVENTS, createTapResume, type ResumableContext } from './resume.ts';
import { GAP_S, LOOKAHEAD_S, createSequencer } from './sequencer.ts';
import type { Melody } from './melodies.ts';

class FakeTarget extends EventTarget {
  count = new Map<string, number>();
  override addEventListener(type: string, l: EventListenerOrEventListenerObject | null, o?: AddEventListenerOptions | boolean) {
    this.count.set(type, (this.count.get(type) ?? 0) + 1);
    super.addEventListener(type, l, o);
  }
  override removeEventListener(type: string, l: EventListenerOrEventListenerObject | null, o?: EventListenerOptions | boolean) {
    this.count.set(type, (this.count.get(type) ?? 0) - 1);
    super.removeEventListener(type, l, o);
  }
}

/** A context whose resume() works only when `allow` is true (a real user activation). */
function fakeCtx(state = 'suspended') {
  const c = {
    state,
    allow: false,
    calls: 0,
    resume() {
      c.calls++;
      if (c.allow) c.state = 'running';
      return c.allow ? Promise.resolve() : Promise.reject(new Error('not allowed'));
    },
  };
  return c;
}
const flush = () => new Promise((r) => setTimeout(r, 0));

test('listens on touchend, pointerup, click and keydown, never pointerdown', () => {
  assert.deepEqual([...ACTIVATION_EVENTS].sort(), ['click', 'keydown', 'pointerup', 'touchend']);
  const t = new FakeTarget();
  const tap = createTapResume(t, () => fakeCtx(), () => true);
  tap.arm();
  tap.arm(); // no double listeners
  for (const e of ACTIVATION_EVENTS) assert.equal(t.count.get(e), 1, e);
  assert.equal(t.count.get('pointerdown'), undefined);
  tap.disarm();
  for (const e of ACTIVATION_EVENTS) assert.equal(t.count.get(e), 0, e);
  assert.equal(tap.armed, false);
});

test('a refused resume keeps it armed; the next activation that works disarms it', async () => {
  const t = new FakeTarget();
  const c = fakeCtx('interrupted');
  const tap = createTapResume(t, () => c as ResumableContext, () => true);
  tap.arm();
  t.dispatchEvent(new Event('pointerup')); // refused (not a real activation here)
  await flush();
  assert.equal(c.calls, 1);
  assert.equal(tap.armed, true, 'still waiting for the next tap');
  c.allow = true;
  t.dispatchEvent(new Event('touchend'));
  await flush();
  assert.equal(c.calls, 2);
  assert.equal(c.state, 'running');
  assert.equal(tap.armed, false);
  t.dispatchEvent(new Event('click'));
  await flush();
  assert.equal(c.calls, 2, 'no more resume() once disarmed');
});

test('a resume that settles without running stays armed', async () => {
  const t = new FakeTarget();
  const c = { state: 'suspended', calls: 0, resume: () => (c.calls++, Promise.resolve()) };
  const tap = createTapResume(t, () => c, () => true);
  tap.arm();
  t.dispatchEvent(new Event('keydown'));
  await flush();
  assert.equal(c.calls, 1);
  assert.equal(tap.armed, true);
});

test('disarms without resuming when the music is off, the context is gone or already running', async () => {
  const t = new FakeTarget();
  let wanted = false;
  const c = fakeCtx();
  const tap = createTapResume(t, () => c, () => wanted);
  tap.arm();
  t.dispatchEvent(new Event('click'));
  assert.equal(c.calls, 0);
  assert.equal(tap.armed, false);
  wanted = true;
  c.state = 'running';
  tap.arm();
  t.dispatchEvent(new Event('click'));
  assert.equal(c.calls, 0);
  assert.equal(tap.armed, false);
  const gone = createTapResume(t, () => null, () => true);
  gone.arm();
  t.dispatchEvent(new Event('click'));
  assert.equal(gone.armed, false);
});

const TWO: Melody[] = [
  { title: 'A', bpm: 60, notes: 'C4:1 D4:1 E4:1' },
  { title: 'B', bpm: 60, notes: 'G4:1' },
];

function collect() {
  const notes: { midi: number; at: number; dur: number }[] = [];
  return { notes, play: (midi: number, at: number, dur: number) => notes.push({ midi, at, dur }) };
}

test('sequencer fills the lookahead window and loops tunes with a gap', () => {
  const seq = createSequencer(TWO);
  const { notes, play } = collect();
  seq.startAt(0);
  for (let now = 0; now < 9; now += 0.08) seq.tick(now, play);
  assert.deepEqual(notes.slice(0, 4).map((n) => n.midi), [60, 62, 64, 67]);
  assert.ok(Math.abs(notes[1].at - notes[0].at - 1) < 1e-9, 'one beat at 60 bpm');
  assert.ok(Math.abs(notes[3].at - (notes[2].at + 1 + GAP_S)) < 1e-9, 'gap before the next tune');
  assert.equal(notes[4].midi, 60, 'loops back to the first tune');
  for (const n of notes) assert.ok(n.at < 9 + LOOKAHEAD_S);
});

test('returning from a pause keeps the cursor: no overlapping notes', () => {
  const seq = createSequencer(TWO);
  const { notes, play } = collect();
  seq.startAt(10);
  seq.tick(10, play); // schedules ahead of the clock
  const ahead = seq.nextAt;
  assert.ok(ahead > 10);
  // page hidden: the context suspends, its clock freezes at 10.02; back again
  seq.startAt(10.02);
  assert.equal(seq.nextAt, ahead, 'startAt never moves the cursor back');
  seq.tick(10.02, play);
  for (let i = 1; i < notes.length; i++) assert.ok(notes[i].at >= notes[i - 1].at + notes[i - 1].dur - 1e-9, 'no overlap');
});

test('a clock that ran on without ticks restarts from now instead of piling up', () => {
  const seq = createSequencer(TWO);
  const { notes, play } = collect();
  seq.startAt(0);
  seq.tick(0, play);
  seq.tick(100, play);
  assert.ok(notes.at(-1)!.at >= 100);
  assert.ok(notes.filter((n) => n.at < 100).length <= 1);
});
