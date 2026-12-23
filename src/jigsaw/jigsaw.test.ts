// F14: the jigsaw's pure logic (src/jigsaw/geometry.ts, help.ts, solved.ts) and how the level
// answer's `jigsaw` key is read. Runs under node (no DOM).
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { DRAG } from '../drag.ts';
import { JIGSAW_LAYOUT, JIGSAW_PIECES, JIGSAW_PLAY } from './config.ts';
import {
  clampRatio,
  cropRect,
  cutGrid,
  jigsawLayout,
  makeCut,
  makeRng,
  outlinePoints,
  piecePath,
  sidesOf,
  snapRadius,
  snaps,
  snapsIn,
  tabReach,
  targetCount,
  trayCellFor,
  trayOrder,
  trayScaleFor,
  type Cut,
} from './geometry.ts';
import { createHelpPill, type HelpState } from './help.ts';
import { markSolved, solvedKey, wasSolved, SOLVED_PREFIX } from './solved.ts';
import { parseLevel } from '../level.ts';

/** The test screens of docs/design/jigsaw.md section 4: width, height, safe top, safe bottom. */
const SCREENS: [number, number, number, number][] = [
  [360, 740, 0, 0],
  [390, 844, 47, 34],
  [430, 932, 59, 34],
  [390, 664, 0, 0],
  [375, 548, 0, 0],
  [360, 600, 0, 0],
];
const RATIOS = [3 / 4, 4 / 3, 1, 9 / 16, 3 / 2];
const safe = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 0 });

test('normal mode aims at 58 px bodies (16 to 35 pieces); easy and tiny photos always get 12', () => {
  assert.equal(JIGSAW_PIECES.easy, 12);
  assert.equal(targetCount('easy', 400, 600), 12);
  assert.equal(targetCount('normal', 58 * 5, 58 * 5), 25, 'board area / 58²');
  assert.equal(targetCount('normal', 1000, 1000), 35, 'capped at 35');
  assert.equal(targetCount('normal', 200, 200), 16, 'never under 16');
  assert.equal(targetCount('normal', 332, 443, 479), 12, 'a photo whose short side is under 480 px: easy');
  assert.equal(targetCount('normal', 332, 443, 480), 35);
});

test('the grid follows the board on this phone (measured table, docs section 5.3)', () => {
  // [screen index, ratio, cols, rows]
  const expected: [number, number, number, number][] = [
    [0, 3 / 4, 5, 7],
    [0, 4 / 3, 5, 4],
    [1, 3 / 4, 5, 7],
    [1, 4 / 3, 6, 4],
    [1, 1, 6, 6],
    [3, 9 / 16, 4, 7],
    [4, 3 / 4, 4, 5],
    [4, 9 / 16, 3, 5],
    [5, 9 / 16, 4, 6],
  ];
  for (const [i, ratio, cols, rows] of expected) {
    const [w, h, t, b] = SCREENS[i];
    const L = jigsawLayout(w, h, safe(t, b), ratio);
    const g = cutGrid('normal', L.board.w, L.board.h);
    assert.deepEqual([g.cols, g.rows], [cols, rows], `${w} x ${h} at ${ratio.toFixed(2)}`);
  }
});

test('every piece body is at least 44 px and near square, at every test size, ratio and mode', () => {
  for (const [w, h, t, b] of SCREENS) {
    for (const ratio of RATIOS) {
      const L = jigsawLayout(w, h, safe(t, b), ratio);
      for (const mode of ['normal', 'easy'] as const) {
        const g = cutGrid(mode, L.board.w, L.board.h);
        const label = `${mode} ${w} x ${h} at ${ratio.toFixed(2)}: ${g.cols} x ${g.rows}`;
        assert.ok(g.bodyW >= 44 && g.bodyH >= 44, label);
        assert.ok(g.bodyW / g.bodyH >= 0.75 - 1e-9 && g.bodyW / g.bodyH <= 1.33 + 1e-9, label);
        if (mode === 'easy') assert.ok(g.count >= 9 && g.count <= 16, label); // 12, or 3 x 3 where 3 x 4 would be a sliver
        else assert.ok(g.count >= 15 && g.count <= 36, label);
      }
    }
  }
  assert.deepEqual([cutGrid('normal', 80, 80).cols, cutGrid('normal', 80, 80).rows], [2, 2], 'a board under 2 x 44 px falls back to 2 x 2');
});

test('the layout: tray rows and cells per phone, the board in the area above (docs section 4)', () => {
  assert.equal(trayCellFor(360), 92);
  assert.equal(trayCellFor(430), 104, 'capped at 104');
  assert.equal(trayCellFor(320), 88, 'never under 88');
  const cases: [number, number, number, number, number, number, number, number][] = [
    // w, h, safe top, safe bottom, ratio, rows, cell, board w (boards 2-3 px under the docs section 4 table: tray bottom padding is 12, not 8, after the visual review)
    [360, 740, 0, 0, 3 / 4, 2, 92, 306],
    [390, 844, 47, 34, 3 / 4, 2, 88, 329],
    [390, 844, 47, 34, 4 / 3, 3, 100, 342],
    [390, 664, 0, 0, 3 / 4, 1, 100, 315],
    [375, 548, 0, 0, 9 / 16, 1, 96, 173],
  ];
  for (const [w, h, t, b, ratio, rows, cell, bw] of cases) {
    const L = jigsawLayout(w, h, safe(t, b), ratio);
    assert.deepEqual([L.rows, L.cell, L.board.w], [rows, cell, bw], `${w} x ${h} at ${ratio.toFixed(2)}`);
    const trayTop = h - L.trayH;
    assert.equal(L.trayH, 2 + 18 + rows * cell + (rows - 1) * 4 + 12 + b);
    assert.ok(L.board.y >= t + 72 + 8, 'under the HUD row, inside the frame');
    assert.ok(L.board.y + L.board.h + 8 <= trayTop - JIGSAW_LAYOUT.gap + 1e-9, 'the frame stays above the pill gap');
    assert.ok(L.board.x >= 16 + 8 && L.board.x + L.board.w <= w - 16 - 8);
    assert.ok(Math.abs(L.board.w / L.board.h - ratio) < 0.02);
  }
  // locked: a resize keeps the rows and the cell, only the board changes
  const first = jigsawLayout(390, 844, safe(47, 34), 3 / 4);
  const resized = jigsawLayout(390, 700, safe(47, 34), 3 / 4, { rows: first.rows, cell: first.cell });
  assert.deepEqual([resized.rows, resized.cell], [first.rows, first.cell]);
  assert.ok(resized.board.h < first.board.h);
});

test('photo shapes outside 9:16 .. 3:2 are cropped: centred across, 40 % from the top', () => {
  assert.equal(clampRatio(3000, 1000), 1.5);
  assert.equal(clampRatio(1000, 3000), 9 / 16);
  assert.equal(clampRatio(1200, 900), 4 / 3, 'inside the range: the whole photo');
  assert.equal(clampRatio(0, 0), 1, 'a bad size counts as square');
  assert.deepEqual(cropRect(1200, 900), { x: 0, y: 0, w: 1200, h: 900 });
  assert.deepEqual(cropRect(3000, 1000), { x: 750, y: 0, w: 1500, h: 1000 }, 'a panorama loses its sides');
  const tall = cropRect(900, 2000);
  assert.equal(tall.w, 900);
  assert.equal(tall.h, 1600);
  assert.equal(tall.y, 400 * 0.4, '40 % of the spare height above, 60 % below');
});

test('tray scale, snap radius and snapping', () => {
  assert.equal(trayScaleFor(100, 60, 60, 16), 1, 'small pieces are never enlarged');
  assert.ok(Math.abs(trayScaleFor(88, 111, 111, 30) - 92 / 171) < 1e-9, 'big (easy) pieces shrink to fit the cell + gap');
  assert.equal(snapRadius(62, 59), 0.6 * 59);
  assert.equal(snapRadius(40, 40), JIGSAW_PLAY.snapMin, 'never under 28 px');
  assert.ok(snaps({ x: 100, y: 100 }, { x: 120, y: 110 }, 30));
  assert.ok(!snaps({ x: 100, y: 100 }, { x: 130, y: 110 }, 30));
});

test('F24: a piece also snaps within DRAG.dropMin of its slot, only where its own slot is the nearest', () => {
  const grid = { cols: 3, rows: 3 };
  const slot = (r: number, c: number) => ({ x: (c + 0.5) * 50, y: (r + 0.5) * 50 });
  const at = (r: number, c: number, x: number, y: number) => snapsIn({ x, y }, slot(r, c), { r, c }, grid, 50, 50);
  // today's radius (30) stays as it was, past the middle between two slots too
  assert.ok(at(1, 1, 75 + 29, 75));
  assert.ok(!at(1, 1, 75 + 31, 75), 'the slot to the right is nearer');
  const far = Math.max(30, DRAG.dropMin);
  const diagonal = Math.min(24, (far - 1) * Math.SQRT1_2);
  assert.ok(at(1, 1, 75 + diagonal, 75 + diagonal), 'still nearest to its own');
  assert.ok(!at(1, 1, 75 + 26, 75 + 24), 'the slot to the right is nearer');
  // off the board's edge no other slot competes
  assert.ok(at(0, 0, 25 - (far - 1), 25));
  assert.ok(!at(0, 0, 25 - (far + 1), 25));
  // beyond the old radius never two slots at once
  for (let x = -50; x <= 200; x += 5)
    for (let y = -50; y <= 200; y += 5) {
      const takers = [0, 1, 2].flatMap((r) => [0, 1, 2].filter((c) => at(r, c, x, y) && Math.hypot(x - slot(r, c).x, y - slot(r, c).y) > 30));
      if (x % 50 && y % 50) assert.ok(takers.length <= 1, `${x},${y}`);
    }
});

test('the tray starts with the edge pieces (shuffled), then the inner ones (shuffled), each piece once', () => {
  const grid = { cols: 5, rows: 7 };
  const order = trayOrder(grid, makeRng(7));
  assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: 35 }, (_, i) => i));
  const edge = (i: number) => {
    const r = Math.floor(i / 5);
    const c = i % 5;
    return r === 0 || c === 0 || r === 6 || c === 4;
  };
  const edges = order.filter(edge).length; // 2 x 5 + 2 x 5 = 20
  assert.equal(edges, 20);
  assert.ok(order.slice(0, edges).every(edge) && order.slice(edges).every((i) => !edge(i)));
  assert.deepEqual(order, trayOrder(grid, makeRng(7)), 'seeded');
  assert.notDeepEqual(order, trayOrder(grid, makeRng(8)));
});

// ---------- "Solve it for me" ----------

beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
afterEach(() => mock.timers.reset());

function pill(afterMs: number, solvedBefore: boolean) {
  const seen: HelpState[] = [];
  const p = createHelpPill({ afterMs, solvedBefore, onChange: (s) => seen.push(s) });
  return { p, seen, shown: () => p.state.shown };
}

test('"Solve it for me" shows 60 s after the start, not before', () => {
  assert.equal(JIGSAW_PLAY.helpAfterMs, 60_000);
  const { p, shown } = pill(JIGSAW_PLAY.helpAfterMs, false);
  assert.equal(shown(), false);
  mock.timers.tick(59_999);
  assert.equal(shown(), false);
  mock.timers.tick(1);
  assert.equal(shown(), true);
  p.done();
  assert.equal(shown(), false, 'used: gone');
  p.offer();
  assert.equal(shown(), false, 'and never back');
});

test('"Solve it for me" shows at once when solved before on this device', () => {
  const { shown } = pill(JIGSAW_PLAY.helpAfterMs, true);
  mock.timers.tick(0);
  assert.equal(shown(), true);
});

test('it never shows while a toast holds the pill slot, and comes when the toast goes', () => {
  const { p, shown } = pill(60_000, false);
  p.setToast(true); // the hint toast at the start
  mock.timers.tick(60_000);
  assert.equal(shown(), false, 'the toast is still up');
  p.setToast(false);
  assert.equal(shown(), true);
  p.setToast(true); // "♪ Now playing"
  assert.equal(shown(), false);
  p.setToast(false);
  assert.equal(shown(), true);
});

test('it dims while a piece is lifted, and solving removes it (also before 60 s)', () => {
  const { p, seen } = pill(60_000, false);
  mock.timers.tick(60_000);
  p.setHeld(true);
  assert.deepEqual(p.state, { shown: true, dimmed: true });
  p.setHeld(false);
  assert.deepEqual(p.state, { shown: true, dimmed: false });
  assert.deepEqual(seen.at(-1), { shown: true, dimmed: false }, 'every change is reported');
  const early = pill(60_000, false);
  early.p.done();
  mock.timers.tick(60_000);
  assert.equal(early.shown(), false, 'solved before 60 s: the timer does not bring it back');
});

test('F18: once due it reports so (onDue once), even while a toast hides it, so a guide tip text gives way', () => {
  let due = 0;
  const p = createHelpPill({ afterMs: 60_000, solvedBefore: false, onChange: () => {}, onDue: () => due++ });
  p.setToast(true); // a tip text in the slot
  mock.timers.tick(59_999);
  assert.equal(p.due, false);
  mock.timers.tick(1);
  assert.equal(p.due, true, 'due although the toast still hides it');
  assert.equal(due, 1);
  assert.equal(p.state.shown, false);
  p.offer();
  assert.equal(due, 1, 'reported once');
  p.done();
  assert.equal(p.due, false, 'used or solved: no longer due');
});

// ---------- "solved before on this device" ----------

test('the solved flag is keyed by a hash of the token, never the token itself', async () => {
  const key = await solvedKey('abcDEF123_secret-token');
  assert.ok(key);
  assert.match(key!, new RegExp(`^${SOLVED_PREFIX}[0-9a-f]{8}$`));
  assert.ok(!key!.includes('secret'));
  assert.equal(key, await solvedKey('abcDEF123_secret-token'), 'stable');
  assert.notEqual(key, await solvedKey('abcDEF123_secret-tokeN'));
  const data = new Map<string, string>();
  const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  assert.equal(wasSolved(store, key), false);
  markSolved(store, key);
  assert.deepEqual([...data.entries()], [[key, '1']]);
  assert.equal(wasSolved(store, key), true);
  const broken = {
    getItem: () => {
      throw new Error('private mode');
    },
    setItem: () => {
      throw new Error('quota');
    },
  };
  assert.equal(wasSolved(broken, key), false, 'blocked storage: not solved, no throw');
  markSolved(broken, key);
  assert.equal(wasSolved(null, key), false);
  assert.equal(wasSolved(store, null), false, 'no key (no crypto.subtle): not solved');
});

test('the random source is deterministic per seed', () => {
  const a = makeRng(42);
  const b = makeRng(42);
  const c = makeRng(43);
  const xs = Array.from({ length: 5 }, () => a());
  assert.deepEqual(xs, Array.from({ length: 5 }, () => b()));
  assert.notDeepEqual(xs, Array.from({ length: 5 }, () => c()));
  for (const x of xs) assert.ok(x >= 0 && x < 1);
});

function allSides(cut: Cut) {
  const out = [];
  for (let r = 0; r < cut.rows; r++) for (let c = 0; c < cut.cols; c++) out.push({ r, c, s: sidesOf(cut, r, c) });
  return out;
}

test('every inner edge is a tab on one side and a blank on the other; the border is flat', () => {
  for (const seed of [1, 2, 3, 99, 2026]) {
    const cut = makeCut({ cols: 7, rows: 5 }, makeRng(seed));
    for (const { r, c, s } of allSides(cut)) {
      assert.equal(s.top === 0, r === 0);
      assert.equal(s.left === 0, c === 0);
      assert.equal(s.bottom === 0, r === cut.rows - 1);
      assert.equal(s.right === 0, c === cut.cols - 1);
      if (c < cut.cols - 1) {
        const n = sidesOf(cut, r, c + 1);
        assert.equal(s.right * n.left, -1, `seed ${seed}: (${r},${c}) right vs (${r},${c + 1}) left`);
      }
      if (r < cut.rows - 1) {
        const n = sidesOf(cut, r + 1, c);
        assert.equal(s.bottom * n.top, -1, `seed ${seed}: (${r},${c}) bottom vs (${r + 1},${c}) top`);
      }
    }
  }
  // random: both directions occur
  const signs = new Set(makeCut({ cols: 7, rows: 5 }, makeRng(7)).h.flat().map((e) => e.sign));
  assert.deepEqual([...signs].sort(), [-1, 1]);
});

test('the same seed gives the same cut, another seed another one', () => {
  const a = makeCut({ cols: 6, rows: 6 }, makeRng(5));
  assert.deepEqual(a, makeCut({ cols: 6, rows: 6 }, makeRng(5)));
  assert.notDeepEqual(a, makeCut({ cols: 6, rows: 6 }, makeRng(6)));
});

/** One side of an outline as a full point list: its start corner, then its points. */
function side(o: ReturnType<typeof outlinePoints>, i: number) {
  return [i === 0 ? o.start : o.sides[i - 1].at(-1)!, ...o.sides[i]];
}
const round = (pts: readonly (readonly number[])[]) => pts.map((p) => p.map((v) => Math.round(v * 1e6) / 1e6));

test('neighbouring pieces share exactly the same curve, and tabs stay within their reach', () => {
  const cut = makeCut({ cols: 4, rows: 3 }, makeRng(11));
  const w = 60;
  const h = 55;
  const reach = tabReach(w, h);
  for (let r = 0; r < cut.rows; r++) {
    for (let c = 0; c < cut.cols; c++) {
      const me = outlinePoints(cut, r, c, w, h);
      if (c < cut.cols - 1) {
        // my right side runs top to bottom, the neighbour's left side bottom to top, through the same points
        assert.deepEqual(round(side(me, 1)), round(side(outlinePoints(cut, r, c + 1, w, h), 3).reverse()));
      }
      if (r < cut.rows - 1) {
        assert.deepEqual(round(side(me, 2)), round(side(outlinePoints(cut, r + 1, c, w, h), 0).reverse()));
      }
      for (const side of me.sides) {
        for (const [x, y] of side) {
          assert.ok(x >= c * w - reach - 1e-9 && x <= (c + 1) * w + reach + 1e-9, `x ${x} of (${r},${c})`);
          assert.ok(y >= r * h - reach - 1e-9 && y <= (r + 1) * h + reach + 1e-9, `y ${y} of (${r},${c})`);
        }
      }
    }
  }
});

test('a piece path is one closed outline: a curve per inner side, a straight line per border side', () => {
  const cut = makeCut({ cols: 3, rows: 3 }, makeRng(3));
  const corner = piecePath(cut, 0, 0, 50, 50, [20, 92]);
  assert.match(corner, /^M20 92/);
  assert.match(corner, /Z$/);
  assert.equal((corner.match(/C/g) ?? []).length, 2 * 3, 'two inner sides of three Béziers');
  assert.equal((corner.match(/L/g) ?? []).length, 2);
  const middle = piecePath(cut, 1, 1, 50, 50);
  assert.equal((middle.match(/C/g) ?? []).length, 4 * 3);
  assert.equal((middle.match(/L/g) ?? []).length, 0);
});

// ---------- the level answer ----------

test('the level answer turns the jigsaw on only with an explicit {hasPhoto: true}', () => {
  const base = { name: 'Anna', greeting: '', difficulty: 'easy', scene: 'living-room' };
  assert.equal('jigsaw' in parseLevel(base)!, false, 'an older server: no key, no jigsaw');
  assert.deepEqual(parseLevel({ ...base, jigsaw: { hasPhoto: true } })!.jigsaw, { hasPhoto: true });
  for (const odd of [true, 'yes', null, {}, { hasPhoto: 'true' }, { hasPhoto: 1 }, []]) {
    assert.equal('jigsaw' in parseLevel({ ...base, jigsaw: odd })!, false, JSON.stringify(odd));
  }
  // the rest of the answer is read as before
  assert.deepEqual(parseLevel({ ...base, jigsaw: { hasPhoto: true }, present: { hasPhoto: true } }), {
    name: 'Anna',
    greeting: '',
    difficulty: 'easy',
    scene: 'living-room',
    present: { hasPhoto: true },
    jigsaw: { hasPhoto: true },
  });
});
