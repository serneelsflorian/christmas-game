// F12: the level rules (src/rules.ts) against the real living-room layout (design/targets.json v2) and
// small hand-made cases: items per difficulty, key vs group matching, the basket, wrong drops, the stuck
// help timer and hit testing. Run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  accepts,
  createStuckHelp,
  createWrongDrops,
  findSpot,
  frontOccluders,
  HINT_AFTER_DROP_MS,
  hitBox,
  isWrongDrop,
  itemIdsFor,
  levelPlan,
  pickAt,
  pickHelpItem,
  placeBox,
  spotsFor,
  timeCaption,
  wrongSpotNear,
  type HitCandidate,
  type ItemDef,
  type SceneLayout,
  type Scheduler,
  type SpotState,
} from './rules.ts';

const layout = JSON.parse(readFileSync(new URL('../design/targets.json', import.meta.url), 'utf8')) as SceneLayout;
const byId = (id: string) => layout.items.find((i) => i.id === id)!;
const centreOf = (b: { x: number; y: number; width: number; height: number }) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

const V1_EASY = ['bauble-gold', 'bauble-red', 'book-green', 'book-red', 'gift-final', 'gift-small', 'mug-cocoa', 'stocking-red'];

test('items per difficulty: normal 24 with 4 decoys and 5 hidden starts, easy the v1 eight, the rest easy decor', () => {
  const normal = levelPlan(layout, undefined, 'normal');
  assert.equal(normal.items.length, 24);
  assert.equal(normal.items.filter((p) => p.def.decoy).length, 4);
  assert.equal(normal.items.filter((p) => p.start.hidden).length, 5);
  assert.deepEqual(normal.items.filter((p) => p.back).map((p) => p.def.id), ['book-blue', 'stocking-green', 'spinning-top']);
  assert.equal(normal.matching, 'key');
  assert.equal(normal.ghosts, false);
  assert.equal(normal.help?.idleMs, 25000);
  assert.equal(normal.help?.wrongDropsForRing, 2);
  assert.equal(normal.decor.length, 0);
  assert.ok(normal.basket);
  assert.equal(normal.items.at(-1)?.def.last, true, 'the present is the last item');

  const easy = levelPlan(layout, undefined, 'easy');
  assert.deepEqual(easy.items.map((p) => p.def.id).sort(), V1_EASY);
  assert.equal(easy.matching, 'group');
  assert.equal(easy.ghosts, true);
  assert.equal(easy.help, null);
  assert.equal(easy.basket, null, 'no decoys, so no basket spot');
  for (const p of easy.items) {
    assert.deepEqual(p.start, p.def.easy!.start, `${p.def.id} uses easy.start`);
    assert.equal(p.back, false);
  }
  // every normal-only item that is not a decoy is drawn as decor; decoys are left out
  assert.equal(easy.decor.length, 12);
  assert.ok(easy.decor.every((d) => !d.decoy && !d.modes!.includes('easy')));
  assert.deepEqual(itemIdsFor(layout, undefined, 'easy').sort(), V1_EASY);
});

test('a version 1 layout plays every item minus scene.json dropped, by group, with ghosts and no help', () => {
  const v1: SceneLayout = { viewBox: [0, 0, 390, 844], items: layout.items.filter((i) => !i.decoy).map(({ modes: _m, key: _k, ...d }) => d as ItemDef) };
  const plan = levelPlan(v1, { normal: [], easy: ['teddy', 'gift-final'] }, 'easy');
  assert.equal(plan.items.length, v1.items.length - 1, 'the present is never dropped');
  assert.equal(plan.matching, 'group');
  assert.equal(plan.ghosts, true);
  assert.equal(plan.help, null);
  assert.equal(plan.items[0].key, plan.items[0].def.target.spot);
});

test('key matching: each item has exactly one spot; group matching: any spot of its group', () => {
  const plan = levelPlan(layout, undefined, 'normal');
  const spots = spotsFor(plan);
  const red = byId('bauble-red');
  const item = { key: red.key!, group: red.group, snapRadius: red.snapRadius };
  const accepted = spots.filter((s) => accepts('key', item, s)).map((s) => s.id);
  assert.deepEqual(accepted, ['tree-1']);
  const byGroup = spots.filter((s) => accepts('group', item, s)).map((s) => s.id).sort();
  assert.deepEqual(byGroup, ['tree-1', 'tree-2', 'tree-3', 'tree-4']);

  // dropped right on the gold bauble's spot: key matching refuses, group matching takes it
  const gold = centreOf(byId('bauble-gold').target);
  assert.equal(findSpot('key', item, gold, spots), null);
  assert.equal(findSpot('group', item, gold, spots)?.id, 'tree-2');
  // on its own spot (within the snap radius): taken
  const own = centreOf(red.target);
  assert.equal(findSpot('key', item, { x: own.x + 20, y: own.y }, spots)?.id, 'tree-1');
  assert.equal(findSpot('key', item, { x: own.x + red.snapRadius + 1, y: own.y }, spots), null);
  // a filled spot takes nothing more
  const filled = spots.map((s) => (s.id === 'tree-1' ? { ...s, filled: 1 } : s));
  assert.equal(findSpot('key', item, own, filled), null);
});

test('easy keeps the v1 snap radii and snaps to the nearest free spot of the item\'s own group', () => {
  const v1 = { 'bauble-red': 36, 'bauble-gold': 36, 'book-red': 32, 'book-green': 32, 'mug-cocoa': 36, 'stocking-red': 40, 'gift-small': 44, 'gift-final': 52 };
  const easy = levelPlan(layout, undefined, 'easy');
  assert.deepEqual(Object.fromEntries(easy.items.map((p) => [p.def.id, p.snapRadius])), v1);
  const normal = levelPlan(layout, undefined, 'normal');
  for (const p of normal.items) assert.equal(p.snapRadius, p.def.snapRadius, `${p.def.id}: normal keeps its own radius`);

  const spots = spotsFor(easy);
  const red = easy.items.find((p) => p.def.id === 'bauble-red')!;
  const item = { key: red.key, group: red.def.group, snapRadius: red.snapRadius };
  const t1 = centreOf(byId('bauble-red').target); // tree-1
  const t2 = centreOf(byId('bauble-gold').target); // tree-2
  // 34 units from tree-1: inside the v1 radius 36, outside the normal radius 32
  const near1 = { x: t1.x + 34, y: t1.y };
  assert.equal(findSpot('group', item, near1, spots)?.id, 'tree-1');
  assert.equal(findSpot('group', { ...item, snapRadius: red.def.snapRadius }, near1, spots), null);
  // in range of both bauble spots: the nearest wins
  const mid = { x: (t1.x + t2.x) / 2 + 1, y: (t1.y + t2.y) / 2 };
  const d1 = Math.hypot(mid.x - t1.x, mid.y - t1.y);
  const d2 = Math.hypot(mid.x - t2.x, mid.y - t2.y);
  assert.ok(d1 <= 36 && d2 <= 36, `in range of both (${d1.toFixed(1)}, ${d2.toFixed(1)})`);
  assert.equal(findSpot('group', item, mid, spots)?.id, d1 < d2 ? 'tree-1' : 'tree-2');
  // the nearer one filled: the other free spot of the group
  const nearer = d1 < d2 ? 'tree-1' : 'tree-2';
  const filled = spots.map((s) => (s.id === nearer ? { ...s, filled: 1 } : s));
  assert.equal(findSpot('group', item, mid, filled)?.id, nearer === 'tree-1' ? 'tree-2' : 'tree-1');
  // never a spot of another group, even if it is the nearest and free
  const mug = centreOf(byId('mug-cocoa').target);
  assert.equal(findSpot('group', item, mug, spots), null);
  // easy has no decor-item spots (decor items are drawn, not spots) and no basket
  assert.ok(!spots.some((s) => s.id === 'tree-3' || s.id === 'tree-4' || s.id === 'basket'));
});

test('every non-decoy key is a spot id, unique; every decoy shares the basket key', () => {
  const keys = layout.items.filter((i) => !i.decoy).map((i) => i.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const i of layout.items) assert.equal(i.key, i.decoy ? 'basket' : i.target.spot, i.id);
});

test('decoys: anywhere within the snap radius of the basket centre, first free slot in order, never a homed item', () => {
  const plan = levelPlan(layout, undefined, 'normal');
  const spots = spotsFor(plan);
  const basket = spots.find((s) => s.id === 'basket')!;
  assert.equal(basket.slots?.length, 4);
  const top = byId('spinning-top');
  const decoy = { key: top.key!, group: top.group, snapRadius: top.snapRadius };
  const c = centreOf(basket.box);
  const slots: SpotState[] = [];
  for (let n = 0; n < 4; n++) {
    const s = findSpot('key', decoy, { x: c.x + (n % 2 ? 30 : -30), y: c.y + 10 }, spots);
    assert.equal(s?.id, 'basket', `decoy ${n + 1}`);
    assert.deepEqual(placeBox(s!), layout.basket!.slots[n], `slot ${n + 1} in slots[] order`);
    s!.filled++;
    slots.push(s!);
  }
  assert.equal(findSpot('key', decoy, c, spots), null, 'a full basket takes no more');
  basket.filled = 0;
  assert.equal(findSpot('key', decoy, { x: c.x, y: c.y + top.snapRadius + 1 }, spots), null, 'outside the snap radius');
  // a homed item dropped on the basket glides back
  const teddy = byId('teddy');
  assert.equal(findSpot('key', { key: teddy.key!, group: teddy.group, snapRadius: 1000 }, c, spots)?.id, 'armchair-seat', 'only its own spot');
  assert.equal(findSpot('key', { key: teddy.key!, group: teddy.group, snapRadius: teddy.snapRadius }, c, spots), null);
});

test('wrong drop: a real move without a snap counts, a tap does not; two make the ring show on lift', () => {
  assert.equal(isWrongDrop({ x: 0, y: 0 }, { x: 40, y: 0 }, false), true);
  assert.equal(isWrongDrop({ x: 0, y: 0 }, { x: 5, y: 5 }, false), false);
  assert.equal(isWrongDrop({ x: 0, y: 0 }, { x: 200, y: 0 }, true), false);
  const w = createWrongDrops(2);
  assert.equal(w.ringOnLift('book-red'), false);
  w.record('book-red');
  assert.equal(w.ringOnLift('book-red'), false);
  w.record('book-green');
  assert.equal(w.ringOnLift('book-red'), false, 'counted per item');
  w.record('book-red');
  assert.equal(w.ringOnLift('book-red'), true);
  w.reset();
  assert.equal(w.ringOnLift('book-red'), false, 'a restart forgets');
  assert.equal(createWrongDrops(0).ringOnLift('x'), false, 'no help config: never');
});

test('"not here" shake: a look-alike spot within 1.5 x the snap radius, normal only', () => {
  const plan = levelPlan(layout, undefined, 'normal');
  const spots = spotsFor(plan);
  const red = byId('book-red');
  const item = { key: red.key!, group: red.group, snapRadius: red.snapRadius };
  const green = centreOf(byId('book-green').target);
  assert.equal(wrongSpotNear('key', item, green, spots)?.id, 'shelf-bottom-1');
  assert.equal(wrongSpotNear('key', item, { x: green.x + 1.5 * red.snapRadius + 1, y: green.y + 40 }, spots), null);
  assert.equal(wrongSpotNear('key', item, centreOf(red.target), spots), null, 'its own spot never shakes');
  assert.equal(wrongSpotNear('group', item, green, spots), null, 'easy: every same-group spot is its own');
  const mug = byId('mug-cocoa');
  assert.equal(wrongSpotNear('key', { key: mug.key!, group: mug.group, snapRadius: mug.snapRadius }, green, spots), null, 'other groups never shake');
});

test('help order: first eligible after the last hinted one, wrapping; none when nothing is eligible', () => {
  const order = layout.modes!.normal.help!.order;
  assert.deepEqual(order.slice(0, 5), ['gift-small', 'candle-pillar', 'photo-frame', 'teddy', 'toy-soldier']);
  assert.ok(!order.includes('gift-final'), 'the present is not in it');
  assert.deepEqual(order.slice(-4).sort(), ['paper-ball', 'ribbon-spool', 'spinning-top', 'yarn-ball'], 'decoys last');
  assert.deepEqual(pickHelpItem(order, () => true), { id: 'gift-small', index: 0 });
  assert.deepEqual(pickHelpItem(order, (id) => id !== 'gift-small'), { id: 'candle-pillar', index: 1 });
  assert.deepEqual(pickHelpItem(order, () => true, 0), { id: 'candle-pillar', index: 1 });
  assert.deepEqual(pickHelpItem(order, (id) => id === 'gift-small', 5), { id: 'gift-small', index: 0 }, 'wraps around');
  assert.equal(pickHelpItem(order, () => false), null);
});

/** A fake clock: set/clear like setTimeout, advance(ms) runs what comes due. */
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
  return { scheduler, advance };
}

test('stuck help: a hint after 25 s idle, the next one every 20 s, reset by a correct drop', () => {
  const clock = fakeClock();
  const shown: string[] = [];
  const placed = new Set<string>();
  const help = createStuckHelp(
    { idleMs: 25000, repeatMs: 20000, order: ['a', 'b', 'c'] },
    { scheduler: clock.scheduler, eligible: (id) => !placed.has(id), dragging: () => false, show: (id) => shown.push(id) },
  );
  help.start();
  clock.advance(24999);
  assert.deepEqual(shown, []);
  clock.advance(1);
  assert.deepEqual(shown, ['a']);
  clock.advance(20000);
  assert.deepEqual(shown, ['a', 'b'], 'still stuck: the next item');
  clock.advance(10000);
  placed.add('a');
  help.correctDrop(); // resets the timer and the order
  clock.advance(24999);
  assert.deepEqual(shown, ['a', 'b']);
  clock.advance(1);
  assert.deepEqual(shown, ['a', 'b', 'b'], 'first eligible again (a is placed)');
  help.stop();
  clock.advance(100000);
  assert.equal(shown.length, 3, 'stopped (restart, destroy)');
});

test('stuck help: no hint during a drag; it shows shortly after a wrong drop instead', () => {
  const clock = fakeClock();
  const shown: string[] = [];
  let dragging = false;
  const help = createStuckHelp(
    { idleMs: 25000, repeatMs: 20000, order: ['a'] },
    { scheduler: clock.scheduler, eligible: () => true, dragging: () => dragging, show: (id) => shown.push(id) },
  );
  help.start();
  clock.advance(20000);
  dragging = true;
  clock.advance(10000);
  assert.deepEqual(shown, [], 'due at 25 s but a drag is in progress');
  dragging = false;
  help.dragEnded();
  clock.advance(HINT_AFTER_DROP_MS - 1);
  assert.deepEqual(shown, []);
  clock.advance(1);
  assert.deepEqual(shown, ['a']);
  // a drag that ends with nothing due changes nothing
  help.dragEnded();
  clock.advance(19999);
  assert.deepEqual(shown, ['a']);
  clock.advance(1);
  assert.deepEqual(shown, ['a', 'a']);
});

test('hit testing: AABB of the rotated art padded to the minimum; visible art wins, then the nearest art', () => {
  const card: HitCandidate = { id: 'card', cx: 100, cy: 100, width: 40, height: 20, rotation: 90, back: false };
  const box = hitBox(card, 10);
  assert.deepEqual([box.width, box.height].map((v) => Math.round(v)), [20, 40], 'rotated 90 deg');
  const small = hitBox({ ...card, rotation: 0 }, 56);
  assert.deepEqual([small.width, small.height], [56, 56], 'padded to the minimum, centred');
  assert.equal(small.x, 72);

  const under: HitCandidate = { id: 'under', cx: 100, cy: 100, width: 40, height: 40, rotation: 0, back: false };
  const over: HitCandidate = { id: 'over', cx: 130, cy: 100, width: 40, height: 40, rotation: 0, back: false };
  assert.equal(pickAt({ x: 115, y: 100 }, [under, over], 56, []), 'over', 'both arts hold the point: the topmost');
  assert.equal(pickAt({ x: 90, y: 100 }, [under, over], 56, []), 'under', 'only the lower art holds it');
  assert.equal(pickAt({ x: 155, y: 100 }, [under, over], 56, []), 'over');
  // no art under the point: the nearest art edge
  const a: HitCandidate = { id: 'a', cx: 100, cy: 100, width: 10, height: 10, rotation: 0, back: false };
  const b: HitCandidate = { id: 'b', cx: 130, cy: 100, width: 10, height: 10, rotation: 0, back: false };
  assert.equal(pickAt({ x: 112, y: 100 }, [a, b], 56, []), 'a');
  assert.equal(pickAt({ x: 118, y: 100 }, [a, b], 56, []), 'b');
  assert.equal(pickAt({ x: 115, y: 100 }, [a, b], 56, []), 'b', 'tie: the topmost');
  assert.equal(pickAt({ x: 300, y: 300 }, [a, b], 56, []), null);
  // a back-layer item under the furniture: covered art does not hold the point, but its box is still the nearest
  const back: HitCandidate = { id: 'back', cx: 100, cy: 100, width: 40, height: 40, rotation: 0, back: true };
  const near: HitCandidate = { id: 'near', cx: 132, cy: 100, width: 20, height: 20, rotation: 0, back: false };
  const sofa = [{ x: 110, y: 0, width: 20, height: 200 }];
  assert.equal(pickAt({ x: 118, y: 100 }, [back, near], 56, sofa), 'back', 'nearest art box (0 under the sofa) beats one 4 units away');
  assert.equal(pickAt({ x: 124, y: 100 }, [back, near], 56, sofa), 'near', 'visible art under the finger wins');
  assert.equal(pickAt({ x: 100, y: 100 }, [back, near], 56, sofa), 'back', 'its visible part');
  // covered art never beats visible art of an item above it at the same point
  const onTop: HitCandidate = { id: 'top', cx: 118, cy: 100, width: 10, height: 10, rotation: 0, back: false };
  assert.equal(pickAt({ x: 118, y: 100 }, [back, onTop], 56, sofa), 'top');
});

test('the living room front occluders and the start caption', () => {
  const occ = frontOccluders(layout);
  assert.ok(occ.length >= 10);
  assert.ok(occ.every((o) => o.width > 0 && o.height > 0));
  assert.equal(timeCaption(layout.modes!.normal.timeTargetSec!), 'Takes about 3 minutes.');
  assert.equal(timeCaption(layout.modes!.easy.timeTargetSec!), 'Takes about a minute.');
});
