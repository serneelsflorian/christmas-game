// F18 lag fix 2: the spotlight maths (src/guide/dim.ts). The canvas dim must be the old SVG mask's picture for each
// hole: clear to 0.7 r, linear to the full dim at r (where two holes meet they now multiply; the old mask let the
// later circle paint over the earlier one); the patch over the thing's hole must turn a composited opacity into
// exactly the old hole fade, also where it meets the place hole; the narrowing's moving layer must cover its window.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIM_ALPHA, circleBox, coverRect, dimAlphaAt, holeMask, narrowStart, overlaps, patchAlpha, patchAlphaAt, windowRect } from './dim.ts';
import type { Circle } from './geometry.ts';

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

test('holeMask: clear core to 0.7 r, linear soft edge, full dim from r (the old mask stops)', () => {
  near(holeMask(0, 50), 0);
  near(holeMask(35, 50), 0);
  near(holeMask(42.5, 50), 0.5);
  near(holeMask(50, 50), 1);
  near(holeMask(80, 50), 1);
  near(holeMask(10, 0), 1);
});

test('dimAlphaAt: the dim colour alpha 0.5 outside every hole, 0 in a core, two holes multiply (not the old overpaint)', () => {
  const a: Circle = { cx: 0, cy: 0, r: 10 };
  const b: Circle = { cx: 100, cy: 0, r: 20 };
  near(dimAlphaAt(50, 50, [a, b]), DIM_ALPHA);
  near(dimAlphaAt(0, 0, [a, b]), 0);
  near(dimAlphaAt(100, 17, [a, b]), DIM_ALPHA * holeMask(17, 20));
});

test('patchAlpha: a patch at opacity s over the dim is the thing hole at opacity 1 - s, the place hole untouched', () => {
  for (const mt of [0, 0.1, 0.37, 0.5, 0.8, 1]) {
    for (const mp of [0, 0.2, 0.6, 1]) {
      const alphaDim = DIM_ALPHA * mt * mp;
      for (const s of [0, 0.25, 0.5, 1]) {
        const stacked = 1 - (1 - alphaDim) * (1 - s * patchAlpha(mt, mp));
        const wanted = DIM_ALPHA * mp * (1 - (1 - mt) * (1 - s));
        near(stacked, wanted, 1e-12);
      }
      assert.ok(patchAlpha(mt, mp) >= 0 && patchAlpha(mt, mp) <= DIM_ALPHA);
    }
  }
  near(patchAlpha(0), DIM_ALPHA);
  near(patchAlpha(1), 0);
  near(patchAlpha(0, 0), 0); // inside the place hole's core the patch adds nothing
});

test('patchAlphaAt: holes 100 px apart that meet, held: the place hole keeps its light (no extra dim in it)', () => {
  const thing: Circle = { cx: 0, cy: 0, r: 60 };
  const place: Circle = { cx: 100, cy: 0, r: 60 };
  for (let x = 40; x <= 60; x += 5) {
    const base = dimAlphaAt(x, 0, [thing, place]);
    const held = 1 - (1 - base) * (1 - patchAlphaAt(x, 0, thing, place));
    near(held, dimAlphaAt(x, 0, [place]), 1e-12);
  }
  near(patchAlphaAt(0, 0, thing, null), DIM_ALPHA);
});

test('windowRect: whole pixels around both circles, padded', () => {
  assert.deepEqual(windowRect({ cx: 100.5, cy: 200.2, r: 60 }, { cx: 110, cy: 230, r: 20 }, 2), { left: 38, top: 138, right: 163, bottom: 263 });
});

test('narrowStart: the end hole, scaled about its centre and moved, sits exactly on the start hole', () => {
  const from: Circle = { cx: 120, cy: 300, r: 90 };
  const to: Circle = { cx: 150, cy: 340, r: 30 };
  const { dx, dy, k } = narrowStart(from, to);
  near(k, 3);
  // a point p of the layer shows at to.c + (dx, dy) + k (p - to.c)
  const show = (x: number, y: number) => ({ x: to.cx + dx + k * (x - to.cx), y: to.cy + dy + k * (y - to.cy) });
  assert.deepEqual(show(to.cx, to.cy), { x: from.cx, y: from.cy });
  near(show(to.cx + to.r, to.cy).x - from.cx, from.r);
});

test('coverRect: the moving layer covers its window at the start transform and at rest', () => {
  const view = { left: 0, top: 0, right: 200, bottom: 260 };
  for (const [from, to] of [
    [{ cx: 100, cy: 120, r: 90 }, { cx: 170, cy: 200, r: 25 }],
    [{ cx: 30, cy: 40, r: 60 }, { cx: 10, cy: 250, r: 30 }],
    [{ cx: 100, cy: 100, r: 20 }, { cx: 100, cy: 100, r: 40 }],
  ] as [Circle, Circle][]) {
    const c = coverRect(view, from, to);
    const { dx, dy, k } = narrowStart(from, to);
    const show = (x: number, y: number) => ({ x: to.cx + dx + k * (x - to.cx), y: to.cy + dy + k * (y - to.cy) });
    const a = show(c.left, c.top);
    const b = show(c.right, c.bottom);
    assert.ok(a.x <= view.left + 1e-9 && a.y <= view.top + 1e-9 && b.x >= view.right - 1e-9 && b.y >= view.bottom - 1e-9, JSON.stringify({ c, a, b }));
    assert.ok(c.left <= view.left && c.top <= view.top && c.right >= view.right && c.bottom >= view.bottom);
    for (const v of [c.left, c.top, c.right, c.bottom]) assert.equal(v, Math.round(v));
  }
});

test('overlaps / circleBox: the thing hole touching the narrowing window is detected', () => {
  const win = windowRect({ cx: 100, cy: 100, r: 50 }, { cx: 100, cy: 120, r: 20 });
  assert.ok(overlaps(circleBox({ cx: 170, cy: 100, r: 30 }), win));
  assert.ok(!overlaps(circleBox({ cx: 220, cy: 100, r: 30 }), win));
});
