// F18: the guide's pure logic (src/guide/*): the idle clock, nudge and stuck toast (N1 to N3), every row
// of the tip table (guide.md 4.1), the once-flag of the basket text (B1), the coach once per device per
// mode with the ?coach flag, the area / hole geometry and the placement rule (2.8). Runs under node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GUIDE, GUIDE_TEXT, coachKey } from './config.ts';
import { createGuide, type GuideOptions, type Scheduler, type Tip } from './guide.ts';
import { coachForced, createCoachMemory, createCoachTracker } from './coach.ts';
import { circleRect, hashId, jigArea, exampleBoxes,
  pickExample,
  placeInSlot, placeInSlots, ringRadius, rotatedBox, spotHole, tipArea, trayScrollFor, worstCover, type Rect } from './geometry.ts';
import { getToken } from '../token.ts';
import { isValidToken } from '../tokenFormat.ts';
import type { KeyValueStore } from '../storage.ts';
import type { SceneLayout } from '../rules.ts';

/** A fake clock: set/clear like setTimeout, advance(ms) runs what comes due; pending() counts live timers. */
function fakeClock() {
  let now = 0;
  let id = 0;
  const due = new Map<number, { at: number; fn: () => void }>();
  const scheduler: Scheduler = {
    set: (fn, ms) => {
      due.set(++id, { at: now + ms, fn });
      return id;
    },
    clear: (h) => void due.delete(h as number),
  };
  function advance(ms: number) {
    const end = now + ms;
    for (;;) {
      const next = [...due.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      due.delete(next[0]);
      now = next[1].at;
      next[1].fn();
    }
    now = end;
  }
  return { scheduler, advance, pending: () => due.size };
}

/** A guide over things a..e (order a, b, c, d) and a present "p" that unlocks when the rest is placed. */
function setup(over: Partial<GuideOptions> = {}) {
  const clock = fakeClock();
  const placed = new Set<string>();
  const order = ['a', 'b', 'c', 'd'];
  const log = { nudge: [] as boolean[], tips: [] as (Tip | null)[], stuck: 0 };
  let free = true;
  const g = createGuide({
    scheduler: clock.scheduler,
    nudgeMs: 30_000,
    stuckToast: true,
    twoLevels: true,
    order: () => order,
    loose: (t) => !placed.has(t) && t !== 'p',
    present: () => (order.every((t) => placed.has(t)) && !placed.has('p') ? 'p' : null),
    slotFree: () => free,
    onNudge: (on) => log.nudge.push(on),
    onTip: (t) => log.tips.push(t),
    onStuck: () => log.stuck++,
    ...over,
  });
  return { g, clock, placed, log, setFree: (v: boolean) => (free = v) };
}

// ---------- N1 to N3 ----------

test('N1: nothing for 30 s after the step starts, then the nudge; a correct drop stops it and restarts the clock', () => {
  const { g, clock, log } = setup();
  clock.advance(60_000);
  assert.deepEqual(log.nudge, [], 'the idle clock only runs once the step has begun');
  g.begin();
  clock.advance(29_999);
  assert.deepEqual(log.nudge, []);
  clock.advance(1);
  assert.deepEqual(log.nudge, [true]);
  g.correctDrop('a');
  assert.deepEqual(log.nudge, [true, false]);
  clock.advance(29_999);
  assert.equal(g.nudging, false);
  clock.advance(1);
  assert.equal(g.nudging, true, 'again 30 s after the correct drop');
});

test('N1: easy nudges after 20 s, the jigsaw after 30 s (config)', () => {
  assert.equal(GUIDE.nudgeMs.normal, 30_000);
  assert.equal(GUIDE.nudgeMs.easy, 20_000);
  assert.equal(GUIDE.nudgeMs.jigsaw, 30_000);
  const { g, clock } = setup({ nudgeMs: GUIDE.nudgeMs.easy });
  g.begin();
  clock.advance(19_999);
  assert.equal(g.nudging, false);
  clock.advance(1);
  assert.equal(g.nudging, true);
});

test('N1: the bulb ends the nudge and restarts the idle clock; a tip shown restarts it too', () => {
  const { g, clock } = setup();
  g.begin();
  clock.advance(30_000);
  assert.equal(g.bulb(), 'bubble');
  assert.equal(g.nudging, false);
  clock.advance(20_000);
  g.giveTip();
  clock.advance(29_999);
  assert.equal(g.nudging, false, 'the tip restarted the clock');
  clock.advance(1);
  assert.equal(g.nudging, true, 'the nudge also comes during a tip');
});

test('N2: the same thing dropped wrongly twice nudges at once; other things do not count', () => {
  const { g, clock } = setup();
  g.begin();
  g.wrongDrop('a');
  g.wrongDrop('b');
  assert.equal(g.nudging, false);
  g.wrongDrop('a');
  assert.equal(g.nudging, true);
  g.correctDrop('c');
  g.wrongDrop('a');
  assert.equal(g.nudging, false, 'a correct drop clears the counts');
  clock.advance(1);
});

test('N3: the stuck toast 30 s after the nudge, once per play; never while a tip shows', () => {
  const { g, clock, log } = setup();
  g.begin();
  clock.advance(30_000 + 29_999);
  assert.equal(log.stuck, 0);
  clock.advance(1);
  assert.equal(log.stuck, 1);
  g.correctDrop('a');
  clock.advance(200_000);
  assert.equal(log.stuck, 1, 'once per play');
  g.reset();
  g.begin();
  clock.advance(60_000);
  assert.equal(log.stuck, 2, 'a restart clears the once-flag');
});

test('N3: with a tip showing, no stuck toast (checklist 8: tip, wait 70 s)', () => {
  const { g, clock, log } = setup();
  g.begin();
  g.giveTip();
  clock.advance(70_000);
  assert.equal(g.nudging, true, 'the bulb may nudge');
  assert.equal(log.stuck, 0);
  g.grab('b'); // the tip ends
  clock.advance(GUIDE.stuckRetryMs);
  assert.equal(log.stuck, 1, 'it waited for the slot and shows once the tip is gone');
});

test('N3: it waits while the slot is taken (toast, coach, bubble) and never fires twice', () => {
  const { g, clock, log, setFree } = setup();
  g.begin();
  setFree(false);
  clock.advance(90_000);
  assert.equal(log.stuck, 0);
  setFree(true);
  clock.advance(GUIDE.stuckRetryMs);
  assert.equal(log.stuck, 1);
  clock.advance(100_000);
  assert.equal(log.stuck, 1);
});

test('N3: the jigsaw has no stuck toast', () => {
  const { g, clock, log } = setup({ stuckToast: false });
  g.begin();
  clock.advance(200_000);
  assert.equal(g.nudging, true);
  assert.equal(log.stuck, 0);
});

test('no timer fires after done(), reset() or destroy(); pause stops the clock and resume restarts it', () => {
  for (const end of ['done', 'reset', 'destroy'] as const) {
    const { g, clock, log } = setup();
    g.begin();
    clock.advance(10_000);
    g[end]();
    clock.advance(500_000);
    assert.deepEqual(log.nudge, [], end);
    assert.equal(clock.pending(), 0, `${end}: no live timer`);
  }
  const { g, clock } = setup();
  g.begin();
  clock.advance(20_000);
  g.pause();
  clock.advance(60_000);
  assert.equal(g.nudging, false, 'paused (page hidden, turn note)');
  g.resume();
  clock.advance(29_999);
  assert.equal(g.nudging, false, 'the clock restarted when the page came back');
  clock.advance(1);
  assert.equal(g.nudging, true);
});

test('done(): the tip ends and the nudge stops (all tidy / solved)', () => {
  const { g, clock, log } = setup();
  g.begin();
  clock.advance(30_000);
  g.giveTip();
  g.done();
  assert.equal(g.tip, null);
  assert.equal(g.nudging, false);
  assert.equal(log.tips.at(-1), null);
});

// ---------- the tip machine (4.1) ----------

test('which thing: the first loose thing in order; level 1 first, then 2 for a thing already asked about', () => {
  const { g, placed } = setup();
  g.begin();
  assert.deepEqual(g.giveTip(), { thing: 'a', level: 1, via: 'ask' });
  g.grab('b'); // ends the tip, "asked" keeps a
  assert.equal(g.tip, null);
  assert.deepEqual(g.giveTip(), { thing: 'a', level: 2, via: 'ask' }, 'rule 2 (latest tip) and a is in asked: tip 2');
  placed.add('a');
  g.correctDrop('a');
  assert.deepEqual(g.giveTip(), { thing: 'b', level: 1, via: 'ask' }, 'a correct drop clears the ladder');
});

test('the bulb: during tip 1 tip 2 at once on the same thing; during tip 2 the tip ends and the bubble opens', () => {
  const { g } = setup();
  g.begin();
  assert.equal(g.bulb(), 'bubble', 'no tip: rings + bubble');
  g.giveTip();
  assert.equal(g.bulb(), 'tip2');
  assert.deepEqual(g.tip, { thing: 'a', level: 2, via: 'bulb' });
  assert.equal(g.bulb(), 'bubble');
  assert.equal(g.tip, null);
});

test('grab of the tip thing keeps the tip; a wrong drop of it keeps tip 1 and counts as lastWrong', () => {
  const { g } = setup();
  g.begin();
  g.giveTip();
  g.grab('a');
  assert.deepEqual(g.tip, { thing: 'a', level: 1, via: 'ask' });
  g.wrongDrop('a');
  assert.deepEqual(g.tip, { thing: 'a', level: 1, via: 'ask' }, 'stays at tip 1');
  g.bulb();
  g.grab('a');
  g.wrongDrop('a');
  assert.equal(g.tip?.level, 2, 'stays at tip 2');
});

test('the tip thing dropped on its spot: the tip ends and the ladder clears', () => {
  const { g, placed, log } = setup();
  g.begin();
  g.giveTip();
  g.grab('a');
  placed.add('a');
  g.correctDrop('a');
  assert.equal(g.tip, null);
  assert.equal(log.tips.at(-1), null);
});

test('checklist 14 / review B4: tip 1 on A, grab B, drop B wrongly, bulb, tip: tip 1 on B; bulb: tip 2 on B', () => {
  const { g, placed } = setup();
  g.begin();
  assert.equal(g.giveTip()?.thing, 'a');
  g.grab('b');
  assert.equal(g.tip, null, 'the tip ends on a grab of another thing');
  g.wrongDrop('b');
  assert.equal(g.bulb(), 'bubble');
  assert.deepEqual(g.giveTip(), { thing: 'b', level: 1, via: 'ask' }, 'rule 1: lastWrong');
  assert.equal(g.bulb(), 'tip2');
  assert.deepEqual(g.tip, { thing: 'b', level: 2, via: 'bulb' });
  placed.add('b');
  g.correctDrop('b');
  assert.equal(g.tip, null);
  assert.deepEqual(g.giveTip(), { thing: 'a', level: 1, via: 'ask' }, 'asked was cleared: A gets tip 1 again');
});

test('rules 3 and 4: placed things are skipped; the present comes last, once unlocked, at tip 2', () => {
  const { g, placed } = setup();
  g.begin();
  for (const t of ['a', 'b', 'c']) placed.add(t);
  assert.equal(g.giveTip()?.thing, 'd');
  placed.add('d');
  g.correctDrop('d');
  assert.deepEqual(g.giveTip(), { thing: 'p', level: 2, via: 'ask' });
  placed.add('p');
  g.correctDrop('p');
  assert.equal(g.giveTip(), null, 'nothing left');
});

test('easy (one level): every tip shows the spot at once; the bulb during it opens the bubble', () => {
  const { g } = setup({ twoLevels: false });
  g.begin();
  assert.deepEqual(g.giveTip(), { thing: 'a', level: 2, via: 'ask' });
  assert.equal(g.bulb(), 'bubble');
  assert.equal(g.tip, null);
});

test('B1: only the first wrong drop of the play says "first", whatever thing it is; reset clears it', () => {
  const { g } = setup();
  g.begin();
  assert.equal(g.wrongDrop('c').first, true);
  assert.equal(g.wrongDrop('a').first, false);
  g.correctDrop('b');
  assert.equal(g.wrongDrop('d').first, false, 'once per play, not per ladder');
  g.reset();
  g.begin();
  assert.equal(g.wrongDrop('d').first, true);
});

test('"Give me a tip" before the step began does nothing', () => {
  const { g } = setup();
  assert.equal(g.giveTip(), null);
});

// ---------- coach: once per device per mode, the ?coach flag ----------

function fakeStore(init: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...init };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
}
const blocked: KeyValueStore = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

test('coach keys: one per step and mode', () => {
  assert.equal(coachKey('tidy', 'normal'), 'cg-guide:tidy-normal');
  assert.equal(coachKey('tidy', 'easy'), 'cg-guide:tidy-easy');
  assert.equal(coachKey('jigsaw', 'normal'), 'cg-guide:jigsaw-normal');
  assert.equal(coachKey('jigsaw', 'easy'), 'cg-guide:jigsaw-easy');
});

test('coach memory: shows until seen, per mode; seen is stored and remembered for the session', () => {
  const store = fakeStore();
  const m = createCoachMemory(store);
  const tn = coachKey('tidy', 'normal');
  assert.equal(m.shouldShow(tn), true);
  m.markSeen(tn);
  assert.equal(store.data[tn], 'seen');
  assert.equal(m.shouldShow(tn), false);
  assert.equal(m.shouldShow(coachKey('tidy', 'easy')), true, 'per mode');
  assert.equal(createCoachMemory(store).shouldShow(tn), false, 'another page on this device');
});

test('coach memory: blocked storage shows it on the first play, not again in this session, no error', () => {
  const m = createCoachMemory(blocked);
  const k = coachKey('tidy', 'normal');
  assert.equal(m.shouldShow(k), true);
  assert.doesNotThrow(() => m.markSeen(k));
  assert.equal(m.shouldShow(k), false);
  const none = createCoachMemory(null);
  assert.equal(none.shouldShow(k), true);
});

test('coach flag: ?coach ignores the stored "seen" for this page; the session memory still holds', () => {
  const k = coachKey('tidy', 'normal');
  const store = fakeStore({ [k]: 'seen' });
  assert.equal(createCoachMemory(store, false).shouldShow(k), false);
  const forced = createCoachMemory(store, true);
  assert.equal(forced.shouldShow(k), true);
  forced.markSeen(k);
  assert.equal(forced.shouldShow(k), false, '"Play again" on the same page: as on a fresh device, once');
});

test('coach flag parsing: a query parameter only; the token in the #fragment is untouched', () => {
  assert.equal(coachForced('?coach'), true);
  assert.equal(coachForced('?coach=1'), true);
  assert.equal(coachForced('?x=2&coach'), true);
  assert.equal(coachForced('?coach=0'), false);
  assert.equal(coachForced('?coach=off'), false);
  assert.equal(coachForced(''), false);
  assert.equal(coachForced('?coaching'), false);
  // /play/?coach#<token>: location.search is "?coach", location.hash is "#<token>"
  const url = new URL('https://example.test/play/?coach#AbCdEfGhIjKlMnOpQrStUv');
  assert.equal(coachForced(url.search), true);
  assert.equal(getToken(url.hash), 'AbCdEfGhIjKlMnOpQrStUv');
  assert.equal(isValidToken(getToken(url.hash)!), true);
  // old links are unaffected
  const old = new URL('https://example.test/play/#AbCdEfGhIjKlMnOpQrStUv');
  assert.equal(coachForced(old.search), false);
  assert.equal(getToken(old.hash), 'AbCdEfGhIjKlMnOpQrStUv');
});

test('coach seen rule: after 4 s visible, or at the first correct drop; a coach closed before 4 s writes nothing', () => {
  const k = coachKey('tidy', 'normal');
  // closed by a stray grab after 1 s, nothing placed: shows again next time
  {
    const clock = fakeClock();
    const store = fakeStore();
    const t = createCoachTracker({ scheduler: clock.scheduler, seenMs: GUIDE.coachSeenMs, memory: createCoachMemory(store), key: k });
    t.shown();
    clock.advance(1000);
    t.hidden();
    clock.advance(10_000);
    assert.equal(store.data[k], undefined);
  }
  // visible 4 s
  {
    const clock = fakeClock();
    const store = fakeStore();
    const t = createCoachTracker({ scheduler: clock.scheduler, seenMs: GUIDE.coachSeenMs, memory: createCoachMemory(store), key: k });
    t.shown();
    clock.advance(3999);
    assert.equal(store.data[k], undefined);
    clock.advance(1);
    assert.equal(store.data[k], 'seen');
  }
  // closed after 1 s, then a correct drop in that play
  {
    const clock = fakeClock();
    const store = fakeStore();
    const t = createCoachTracker({ scheduler: clock.scheduler, seenMs: GUIDE.coachSeenMs, memory: createCoachMemory(store), key: k });
    t.shown();
    clock.advance(1000);
    t.hidden();
    t.progress();
    assert.equal(store.data[k], 'seen');
  }
  // a later play without the coach: a correct drop writes nothing
  {
    const clock = fakeClock();
    const store = fakeStore();
    const t = createCoachTracker({ scheduler: clock.scheduler, seenMs: GUIDE.coachSeenMs, memory: createCoachMemory(store), key: k });
    t.progress();
    assert.equal(store.data[k], undefined);
    t.shown();
    t.reset();
    clock.advance(10_000);
    assert.equal(store.data[k], undefined, 'reset cancels the timer');
    assert.equal(clock.pending(), 0);
  }
});

// ---------- geometry ----------

test('ring radius: clamp(0.41 x hypot + 6, 20, 44)', () => {
  assert.equal(ringRadius(10, 10), 20);
  assert.equal(ringRadius(200, 200), 44);
  assert.ok(Math.abs(ringRadius(40, 40) - (0.41 * Math.hypot(40, 40) + 6)) < 1e-9);
});

test('hash: h x 31 + code, unsigned 32-bit', () => {
  assert.equal(hashId('a'), 97);
  assert.equal(hashId('ab'), 97 * 31 + 98);
  assert.ok(hashId('a-very-long-item-id-that-overflows') < 2 ** 32);
});

const scenes = ['living-room', 'kitchen', 'attic', 'porch', 'bedroom', 'office'].map((id) => {
  const file = id === 'living-room' ? '../../design/targets.json' : `../../design/scenes/${id}/targets.json`;
  return { id, layout: JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) as SceneLayout };
});

test('tip 1 area (2.4.1): in all six rooms every spot lies in the clear part with >= 4 units to spare, off-centre', () => {
  let offCentre = 0;
  let n = 0;
  for (const { id, layout } of scenes) {
    for (const it of layout.items) {
      if (it.locked) continue;
      const spot = it.decoy && layout.basket ? layout.basket : it.target;
      const a = tipArea(it.id, spot);
      assert.ok(a.r >= GUIDE.areaRadius, `${id}/${it.id}: R >= 84`);
      const clear = GUIDE.areaClear * a.r;
      for (const [x, y] of [
        [spot.x, spot.y],
        [spot.x + spot.width, spot.y],
        [spot.x, spot.y + spot.height],
        [spot.x + spot.width, spot.y + spot.height],
      ]) {
        const margin = clear - Math.hypot(x - a.cx, y - a.cy);
        assert.ok(margin >= GUIDE.areaMargin - 1e-6, `${id}/${it.id}: corner margin ${margin.toFixed(2)}`);
      }
      const c = { x: spot.x + spot.width / 2, y: spot.y + spot.height / 2 };
      if (Math.hypot(a.cx - c.x, a.cy - c.y) > 10) offCentre++;
      n++;
    }
  }
  assert.ok(offCentre / n > 0.8, `most areas are not centred on the spot (${offCentre} / ${n})`);
});

test('spot hole: half-diagonal + 24; jigsaw area: 1.7 cells, 0.55 cells off the slot centre', () => {
  const h = spotHole({ x: 0, y: 0, width: 30, height: 40 });
  assert.deepEqual(h, { cx: 15, cy: 20, r: 25 + 24 });
  const a = jigArea(3, 100, 100, 50);
  assert.equal(a.r, 85);
  assert.ok(Math.abs(Math.hypot(a.cx - 100, a.cy - 100) - 27.5) < 1e-9);
  assert.notDeepEqual(jigArea(4, 100, 100, 50), a, 'the direction depends on the piece');
});

test('rotated box: the axis-aligned box of a rotated box', () => {
  const b = rotatedBox(0, 0, 40, 20, 90);
  assert.deepEqual([b.width, b.height].map(Math.round), [20, 40]);
  assert.deepEqual(rotatedBox(10, 10, 4, 2, 0), { x: 8, y: 9, width: 4, height: 2 });
});

// ---------- placement rule (2.8) ----------

test('worst cover: the largest covered share of any box', () => {
  const r: Rect = { left: 0, top: 0, right: 10, bottom: 10 };
  assert.equal(worstCover(r, []), 0);
  assert.equal(worstCover(r, [{ left: 5, top: 0, right: 15, bottom: 10 }]), 0.5);
  assert.equal(worstCover(r, [{ left: 20, top: 20, right: 30, bottom: 30 }, { left: 0, top: 0, right: 5, bottom: 5 }]), 1);
});

test('placement: the top slot when it passes; else the first y below in 4 px steps; else the least bad', () => {
  const base = { top0: 107, maxBottom: 844 - 34 - 12, width: 320, height: 84, centreX: 195 };
  assert.deepEqual(placeInSlot({ ...base, boxes: [] }), { y: 107, cover: 0, free: false, ok: true });
  // a ring right under the top slot (the kitchen's spatula): the panel goes below it
  const ring = circleRect({ cx: 195, cy: 170, r: 24 });
  const r = placeInSlot({ ...base, boxes: [ring] });
  assert.equal(r.free, true);
  assert.equal(r.ok, true);
  assert.ok(r.cover <= GUIDE.coverMax);
  assert.equal((r.y - 107) % 4, 0, '4 px steps');
  const prev = placeInSlot({ ...base, top0: r.y - 4, boxes: [ring] });
  assert.ok(prev.y >= r.y - 4, 'deterministic');
  // just 20 % covered still passes (<= 0.2)
  const box: Rect = { left: 100, top: 107 + 84 - 10, right: 150, bottom: 107 + 84 + 40 };
  assert.equal(placeInSlot({ ...base, boxes: [box] }).y, 107);
  // nothing passes anywhere: the smallest worst cover, flagged
  // 40 px things every 50 px down the middle: every 84 px tall candidate holds one whole
  const column: Rect[] = Array.from({ length: 17 }, (_, k) => ({ left: 175, top: k * 50, right: 215, bottom: k * 50 + 40 }));
  const bad = placeInSlot({ ...base, boxes: column });
  assert.equal(bad.ok, false);
  assert.ok(bad.cover > GUIDE.coverMax);
  const every = Array.from({ length: Math.floor((base.maxBottom - base.height - base.top0) / 4) + 1 }, (_, k) => base.top0 + 4 * k);
  const covers = every.map((y) => worstCover({ left: 35, right: 355, top: y, bottom: y + base.height }, column));
  assert.equal(bad.cover, Math.min(...covers), 'the smallest worst cover of all candidates');
});

test('V8 coach: the slip hides nothing of its example; the example is the first one for which that works', () => {
  const slot = { top0: 70, maxBottom: 652, width: 318, height: 102, centreX: 195, boxes: [] as Rect[] };
  const place = (boxes: Rect[]) => (clear: readonly Rect[]) => {
    const r = placeInSlot({ ...slot, boxes, clear });
    return { ...r, rect: { left: 36, right: 354, top: r.y, bottom: r.y + 102 } };
  };
  const c = (cx: number, cy: number) => ({ cx, cy, r: 20 });
  const hand = { width: 50, height: 70 };
  const high = exampleBoxes(c(100, 240), c(100, 150), hand);
  const low = exampleBoxes(c(100, 560), c(200, 400), hand);
  // alone the slip would touch the ring by less than 20 %; as something to keep clear it steps below it
  const touch = [{ left: 80, top: 165, right: 120, bottom: 205 }];
  assert.equal(placeInSlot({ ...slot, boxes: touch }).y, 70);
  const r = placeInSlot({ ...slot, boxes: [], clear: touch });
  assert.ok(r.ok && r.y >= 205);
  // room below the short way: the first example stays
  assert.equal(pickExample([high, low], place([])).index, 0);
  // the lower half is full of things: the slip has to lie at the top, so the low example is shown
  const full: Rect[] = Array.from({ length: 12 }, (_, k) => ({ left: 60, top: 200 + k * 40, right: 90, bottom: 230 + k * 40 }));
  const p = pickExample([high, low], place(full));
  assert.equal(p.index, 1);
  assert.equal(p.clear, low.trip);
  // the slip fits only at 270 to 372: both ways pass behind it, the one with less of it hidden wins
  const gap: Rect[] = [{ left: 60, top: 80, right: 90, bottom: 110 }, { left: 60, top: 150, right: 90, bottom: 270 }, ...full.slice(5)];
  const short = exampleBoxes(c(150, 400), c(150, 240), hand);
  const long = exampleBoxes(c(150, 620), c(150, 140), hand);
  const q = pickExample([short, long], place(gap));
  assert.equal(q.index, 1);
  assert.equal(q.clear, long.ends);
  assert.equal(place(gap)(q.clear).ok, true);
});

test('placement: a notch moves the top slot (safe-top 47: header zone 107) and the bottom safe area bounds it', () => {
  const r = placeInSlot({ top0: 47 + 60 + GUIDE.toastGap, maxBottom: 844 - 34 - 12, width: 256, height: 44, centreX: 195, boxes: [] });
  assert.equal(r.y, 115);
  const tight = placeInSlot({ top0: 100, maxBottom: 140, width: 256, height: 44, centreX: 195, boxes: [{ left: 100, top: 100, right: 200, bottom: 140 }] });
  assert.equal(tight.y, 100, 'no candidate fits: the top slot');
  assert.equal(tight.ok, false);
});

test('placement over sizes: the full bubble when it fits; the compact one only when the full one fits nowhere (porch, 390 x 664)', () => {
  // every loose thing of the porch (normal) at the start, 390 x 664, safe 0: art boxes measured in Chromium
  const porch: Rect[] = [
    [244, 310, 273, 334], [42, 491, 74, 524], [260, 511, 291, 542], [71, 513, 102, 544], [104, 509, 138, 541], [95, 556, 132, 593],
    [299, 333, 338, 368], [267, 339, 296, 369], [312, 270, 342, 295], [244, 169, 273, 202], [311, 171, 340, 202], [277, 169, 307, 202],
    [157, 397, 195, 439], [205, 386, 234, 416], [53, 546, 120, 574], [200, 597, 242, 631], [116, 605, 154, 635], [166, 445, 209, 485],
    [228, 547, 272, 591], [229, 476, 265, 507], [59, 588, 110, 633], [184, 545, 226, 585], [134, 528, 196, 621], [157, 486, 228, 553],
  ].map(([left, top, right, bottom]) => ({ left, top, right, bottom }));
  const full = { width: 320, height: 110 };
  const compact = { width: 320, height: 76 };
  const slot = { top0: 60 + GUIDE.panelGap, maxBottom: 664 - GUIDE.placeBottomGap, centreX: 195 };
  // the reported bug: the full bubble alone fits nowhere, its least bad spot (the top slot) hides a third of the mittens
  const alone = placeInSlot({ ...slot, ...full, boxes: porch });
  assert.equal(alone.ok, false);
  assert.ok(alone.cover > 0.3, `full bubble alone: ${alone.cover}`);
  // with the compact form as a second candidate: compact, in the top slot (tail on the chip), nothing covered
  const r = placeInSlots({ ...slot, boxes: porch }, [full, compact]);
  assert.deepEqual(r, { y: slot.top0, cover: 0, free: false, ok: true, size: 1 });
  // a notch (safe-top 20) moves the top slot down 20 px: still passes, the compact bubble may then just reach the mittens
  const notch = placeInSlots({ ...slot, top0: slot.top0 + 20, boxes: porch }, [full, compact]);
  assert.equal(notch.ok, true);
  assert.equal(notch.size, 1);
  assert.ok(notch.cover <= GUIDE.coverMax);
  // the full bubble whenever it fits somewhere, even lower down (the compact form is not a shortcut to the top slot)
  const lowThing: Rect = { left: 180, top: 120, right: 210, bottom: 150 };
  const big = placeInSlots({ ...slot, boxes: [lowThing] }, [full, compact]);
  assert.equal(big.size, 0);
  assert.equal(big.ok, true);
  assert.equal(big.free, true);
  // nothing fits in either size: the least bad over both (here the compact one), flagged
  const column: Rect[] = Array.from({ length: 14 }, (_, k) => ({ left: 175, top: k * 50, right: 215, bottom: k * 50 + 40 }));
  const none = placeInSlots({ ...slot, boxes: column }, [full, compact]);
  const a = placeInSlot({ ...slot, ...full, boxes: column });
  const b = placeInSlot({ ...slot, ...compact, boxes: column });
  assert.equal(none.ok, false);
  assert.equal(none.cover, Math.min(a.cover, b.cover));
  assert.equal(none.size, b.cover < a.cover ? 1 : 0);
});

test('jigsaw tray: a tip piece is scrolled fully into view, 28 px from the left fade and 36 px from the right', () => {
  const view = { left: 0, right: 390 };
  assert.equal(trayScrollFor({ left: 100, right: 200 }, view, 50), 50, 'already in view');
  assert.equal(trayScrollFor({ left: 380, right: 480 }, view, 0), 480 - 354);
  assert.equal(trayScrollFor({ left: 10, right: 110 }, view, 200), 182);
  assert.equal(trayScrollFor({ left: -500, right: -400 }, view, 100), 0, 'never below 0');
});

test('copy: counts, the locked present named, buttons and tip texts (guide.md section 8)', () => {
  assert.equal(GUIDE_TEXT.thingsLeft(1, false), 'Nog 1 ding op te ruimen');
  assert.equal(GUIDE_TEXT.thingsLeft(8, false), 'Nog 8 dingen op te ruimen');
  assert.equal(GUIDE_TEXT.thingsLeft(8, true), 'Nog 8 dingen, en dan het grote cadeau');
  assert.equal(GUIDE_TEXT.thingsLeft(1, true), 'Nog 1 ding, en dan het grote cadeau');
  assert.equal(GUIDE_TEXT.piecesLeft(1), 'Nog 1 stukje');
  assert.equal(GUIDE_TEXT.piecesLeft(12), 'Nog 12 stukjes');
  assert.equal(GUIDE_TEXT.basket('de krat'), 'Dingen zonder plek gaan in de krat.');
  assert.equal(GUIDE_TEXT.tipOne.join('de rode kerstbal'), 'Sleep de rode kerstbal naar het licht.');
});
