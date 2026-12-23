// F24 (#99): the lift above the finger (src/drag.ts), and where things land on touch (landing in src/rules.ts), over
// the real layouts of all six rooms at the scales of three phones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DRAG, LIFT_EDGE, liftedY } from './drag.ts';
import { centre, isFree, landing, levelPlan, spotsFor, wrongSpotNear, type LevelPlan, type SceneLayout, type SpotState } from './rules.ts';

const layoutAt = (path: string) => JSON.parse(readFileSync(new URL(`../design/${path}`, import.meta.url), 'utf8')) as SceneLayout;
const ROOMS: Record<string, SceneLayout> = {
  'living-room': layoutAt('targets.json'),
  office: layoutAt('scenes/office/render/targets.json'),
  ...Object.fromEntries(['kitchen', 'attic', 'porch', 'bedroom'].map((s) => [s, layoutAt(`scenes/${s}/targets.json`)])),
};
const SCREENS = [[390, 844], [390, 664], [360, 640], [320, 568]] as const;
const LIFT_SCALE = 1.12;
type Pt = { x: number; y: number };

/** Every room, difficulty and screen; `finger(at, item)`: the finger that holds the item with its centre there. */
function each(run: (plan: LevelPlan, scale: number, name: string, h: number, offY: number) => void) {
  for (const [room, layout] of Object.entries(ROOMS))
    for (const mode of ['normal', 'easy'] as const)
      for (const [w, h] of SCREENS) {
        const scale = Math.min(w / layout.viewBox[2], h / layout.viewBox[3]);
        run(levelPlan(layout, undefined, mode), scale, `${room} ${mode} ${w}x${h}`, h, (h - layout.viewBox[3] * scale) / 2);
      }
}
const refOf = (p: LevelPlan['items'][number]) => ({ key: p.key, group: p.def.group, snapRadius: p.snapRadius });
const touchAt = (at: Pt, height: number, scale: number) => ({ finger: { x: at.x, y: at.y + (height * LIFT_SCALE) / 2 + DRAG.gap / scale }, min: DRAG.dropMin / scale });
const around = (c: Pt, r: number) => Array.from({ length: 8 }, (_, i) => ({ x: c.x + r * Math.cos((i * Math.PI) / 4), y: c.y + r * Math.sin((i * Math.PI) / 4) }));

test('lift: clear above the finger, continuous, never up on a finger going down, and the lowest spot in reach', () => {
  each((plan, scale, name, h, offY) => {
    const lowest = offY + Math.max(...spotsFor(plan).map((s) => centre(s.box).y)) * scale;
    for (const inset of [0, 34]) {
      const bottom = h - inset - LIFT_EDGE;
      for (const p of plan.items) {
        const half = (p.def.height * LIFT_SCALE * scale) / 2;
        const y = (f: number) => liftedY(f, half, lowest, bottom);
        assert.equal(y(h * 0.3), h * 0.3 - half - DRAG.gap, `${name} ${p.def.id}: the full lift away from the bottom`);
        assert.ok(y(bottom) >= Math.min(lowest, bottom) - 1e-6, `${name} ${p.def.id} reaches the lowest spot`);
        for (let f = 0; f < h; f += 0.5) {
          const step = y(f + 0.5) - y(f);
          assert.ok(step >= 0 && step <= 0.5 * 1.6 + 1e-6, `${name} ${p.def.id}: step ${step} at ${f}`);
          assert.ok(y(f) <= f + 1e-6, `${name} ${p.def.id}: never under the finger`);
        }
      }
    }
  });
});

test('touch: every thing let go 12 px off its spot, in any direction, lands there and is marked there', () => {
  each((plan, scale, name) => {
    const spots = spotsFor(plan);
    for (const p of plan.items) {
      const own = spots.find((s) => s.key === p.key)!;
      for (const at of around(centre(own.box), 12 / scale)) {
        const r = landing(plan.matching, refOf(p), at, spots, touchAt(at, p.def.height, scale));
        assert.equal(r.spot?.id, own.id, `${name} ${p.def.id}`);
        assert.equal(r.mark, r.spot);
      }
    }
  });
});

test('touch, normal: on a look-alike\'s spot, or nearer to it than to its own, a thing never lands; free or filled', () => {
  let tried = 0;
  each((plan, scale, name) => {
    if (plan.matching !== 'key') return;
    for (const filled of [0, 1]) {
      for (const p of plan.items) {
        const spots = spotsFor(plan).map((s) => ({ ...s, filled: s.key === p.key ? 0 : filled }));
        const own = spots.find((s) => s.key === p.key)!;
        const c = centre(own.box);
        for (const b of spots.filter((s) => s !== own && s.group === p.def.group)) {
          const e = centre(b.box);
          const reach = Math.max(p.snapRadius, DRAG.dropMin / scale);
          for (const r of [0, reach * 0.4, reach * 0.95])
            for (const at of around(e, r)) {
              if (Math.hypot(at.x - c.x, at.y - c.y) <= Math.hypot(at.x - e.x, at.y - e.y)) continue;
              tried++;
              const got = landing('key', refOf(p), at, spots, touchAt(at, p.def.height, scale));
              assert.equal(got.spot, null, `${name} ${p.def.id} at ${b.id}`);
              assert.notEqual(got.mark, own, 'a refused drop never lights its own spot');
              if (!filled && r === 0) assert.equal(got.mark, b, `${name} ${p.def.id}: the look-alike lights`);
              assert.ok(wrongSpotNear('key', refOf(p), at, spots, reach), 'and it shakes');
            }
        }
      }
    }
  });
  assert.ok(tried > 5000, `${tried}`);
});

test('the marker lights the wrong spots of another group too, the basket included, and nothing far from all', () => {
  each((plan, scale, name) => {
    const spots = spotsFor(plan);
    for (const p of plan.items) {
      for (const s of spots.filter((x) => x.key !== p.key && x.group !== p.def.group)) {
        const at = centre(s.box);
        const got = landing(plan.matching, refOf(p), at, spots, touchAt(at, p.def.height, scale));
        // on another group's spot: it lights, unless the thing's own spot is that near as well
        assert.equal(got.mark, got.spot ?? s, `${name} ${p.def.id} on ${s.id}`);
      }
      const far = landing(plan.matching, refOf(p), { x: -300, y: -300 }, spots, touchAt({ x: -300, y: -300 }, p.def.height, scale));
      assert.deepEqual(far, { spot: null, mark: null });
    }
  });
});

test('the finger inside a spot\'s box counts when the thing is near no spot of its group; not for a mouse', () => {
  const spot = (id: string, group: string, x: number, y: number): SpotState => ({ id, key: id, group, box: { x: x - 15, y: y - 15, width: 30, height: 30 }, slots: null, filled: 0 });
  const spots = [spot('a', 'g', 100, 300), spot('b', 'g', 100, 100), spot('c', 'h', 200, 300)];
  const item = { key: 'a', group: 'g', snapRadius: 24 };
  const at = { x: 100, y: 230 };
  const finger = { x: 118, y: 318 }; // 18 px off: outside the 30 px box, inside its 44 px
  assert.equal(landing('key', item, at, spots, { finger, min: 44 }).spot?.id, 'a');
  assert.deepEqual(landing('key', item, at, spots), { spot: null, mark: null });
  assert.equal(landing('key', { ...item, key: 'b' }, at, spots, { finger, min: 44 }).spot, null, 'the finger on a look-alike');
  assert.equal(landing('key', { ...item, key: 'b' }, at, spots, { finger, min: 44 }).mark?.id, 'a');
  // the thing itself decides first: near the look-alike, the finger on the right spot does not help
  assert.equal(landing('key', item, { x: 100, y: 120 }, spots, { finger, min: 44 }).spot, null);
  assert.equal(landing('key', item, at, spots, { finger: { x: 210, y: 300 }, min: 44 }).mark?.id, 'c');
});

test('easy: the nearest free spot of the group takes it', () => {
  const plan = levelPlan(ROOMS['living-room'], undefined, 'easy');
  const spots = spotsFor(plan);
  const red = plan.items.find((p) => p.def.id === 'bauble-red')!;
  const gold = spots.find((s) => s.id === 'tree-2')!;
  const at = centre(gold.box);
  assert.equal(landing('group', refOf(red), at, spots, touchAt(at, red.def.height, 1)).spot?.id, 'tree-2');
  gold.filled = 1;
  assert.ok(!isFree(gold));
  assert.notEqual(landing('group', refOf(red), at, spots, touchAt(at, red.def.height, 1)).mark?.id, 'tree-2', 'a filled spot never lights');
});
