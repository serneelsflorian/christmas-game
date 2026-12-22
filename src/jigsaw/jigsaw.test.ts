// F14: the jigsaw's pure logic (src/jigsaw/geometry.ts, puzzle.ts) and how the level answer's
// `jigsaw` key is read. Runs under node (no DOM).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JIGSAW_LAYOUT, JIGSAW_PIECES } from './config.ts';
import { chooseGrid, layoutFor, makeCut, makeRng, outlinePoints, piecePath, scatter, sidesOf, tabReach, type Cut } from './geometry.ts';
import { createPuzzle, type PuzzleInit } from './puzzle.ts';
import { parseLevel } from '../level.ts';

const ASPECTS = [4 / 3, 3 / 4, 1, 16 / 9, 9 / 16, 3 / 2, 2 / 3];

test('the piece counts are one config, and the grid is close to them with near-square pieces', () => {
  assert.deepEqual(JIGSAW_PIECES, { normal: 35, easy: 12 });
  assert.deepEqual(chooseGrid(35, 4 / 3), { cols: 7, rows: 5 });
  assert.deepEqual(chooseGrid(35, 3 / 4), { cols: 5, rows: 7 });
  assert.deepEqual(chooseGrid(12, 4 / 3), { cols: 4, rows: 3 });
  assert.deepEqual(chooseGrid(12, 3 / 4), { cols: 3, rows: 4 });
  for (const n of [JIGSAW_PIECES.normal, JIGSAW_PIECES.easy]) {
    for (const a of ASPECTS) {
      const { aspect } = layoutFor(a);
      const g = chooseGrid(n, aspect);
      const total = g.cols * g.rows;
      assert.ok(Math.abs(total - n) <= Math.ceil(n * 0.15), `${n} pieces at ${a.toFixed(2)}: ${g.cols} x ${g.rows}`);
      const piece = (aspect * g.rows) / g.cols;
      assert.ok(piece <= 1.4 + 1e-9 && piece >= 1 / 1.4 - 1e-9, `piece shape ${piece.toFixed(2)} at ${a.toFixed(2)}`);
    }
  }
  assert.deepEqual(chooseGrid(1, 1), { cols: 2, rows: 2 }, 'at least 2 x 2');
  assert.deepEqual(chooseGrid(35, NaN), chooseGrid(35, 1), 'a bad aspect counts as square');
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

test('the board fits under the title, the tray below it, everything inside 390 x 844', () => {
  const L = JIGSAW_LAYOUT;
  for (const a of [...ASPECTS, 3, 0.2]) {
    const { board, tray, aspect } = layoutFor(a);
    assert.ok(aspect >= L.minAspect && aspect <= L.maxAspect);
    assert.ok(Math.abs(board.w / board.h - aspect) < 1e-9);
    assert.ok(board.x >= L.side - 1e-9 && board.x + board.w <= L.width - L.side + 1e-9);
    assert.equal(board.y, L.top);
    assert.ok(board.h <= L.boardMaxHeight + 1e-9);
    assert.ok(tray.y >= board.y + board.h);
    assert.ok(tray.y + tray.h <= L.height - L.bottom + 1e-9);
    assert.ok(tray.h > 150, `room for the pieces at ${a}: ${tray.h}`);
  }
  assert.equal(layoutFor(3).aspect, L.maxAspect, 'a panorama is cropped');
  assert.equal(layoutFor(0.2).aspect, L.minAspect, 'a very tall photo is cropped');
});

test('the scatter is random per seed, keeps every piece in the tray and its tabs on screen, and never on the board', () => {
  const L = JIGSAW_LAYOUT;
  for (const [n, a] of [[35, 4 / 3], [35, 3 / 4], [12, 1], [12, 9 / 16], [35, 16 / 9]] as const) {
    const { board, tray, aspect } = layoutFor(a);
    const g = chooseGrid(n, aspect);
    const cw = board.w / g.cols;
    const ch = board.h / g.rows;
    const reach = tabReach(cw, ch);
    const count = g.cols * g.rows;
    const pos = scatter(count, cw, ch, tray, makeRng(9));
    assert.equal(pos.length, count);
    assert.deepEqual(pos, scatter(count, cw, ch, tray, makeRng(9)));
    assert.notDeepEqual(pos, scatter(count, cw, ch, tray, makeRng(10)));
    for (const p of pos) {
      assert.ok(p.x - reach >= -1e-9 && p.x + cw + reach <= L.width + 1e-9, `x ${p.x}`);
      assert.ok(p.y >= tray.y - 1e-9, `y ${p.y} starts in the tray`);
      assert.ok(p.y + ch + reach <= L.height + 1e-9, `y ${p.y} on screen`);
    }
    // spread out: no two pieces start at (almost) the same spot
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) assert.ok(Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y) > 4, `${i} and ${j}`);
    }
  }
});

// ---------- play state ----------

/** A 3 x 2 puzzle with 10-unit pieces, the board at (100, 100), all pieces far away in a row. */
function small(extra: Partial<PuzzleInit> = {}) {
  const init: PuzzleInit = {
    cols: 3,
    rows: 2,
    cellW: 10,
    cellH: 10,
    board: { x: 100, y: 100 },
    snap: 3,
    starts: Array.from({ length: 6 }, (_, i) => ({ x: 200 + i * 30, y: 300 })),
    ...extra,
  };
  return createPuzzle(init);
}
/** Moves a piece's group so the piece's top-left corner is at (x, y), then drops it. */
function dropAt(p: ReturnType<typeof small>, piece: number, x: number, y: number) {
  const now = p.positionOf(piece);
  const g = p.groupOf(piece).id;
  p.moveBy(g, x - now.x, y - now.y);
  return p.drop(g);
}

test('pieces start where scattered, each on its own', () => {
  const p = small();
  assert.equal(p.count, 6);
  assert.equal(p.groups().length, 6);
  assert.deepEqual(p.positionOf(4), { x: 320, y: 300 });
  assert.equal(p.placed, 0);
  assert.equal(p.complete, false);
});

test('a piece dropped near its place snaps onto the board and is locked there', () => {
  const p = small();
  // piece 4 is row 1, col 1: its place is (110, 110)
  const miss = dropAt(p, 4, 150, 150);
  assert.deepEqual(miss, { joined: false, placed: false, complete: false });
  assert.deepEqual(p.positionOf(4), { x: 150, y: 150 }, 'too far: stays where dropped');
  const hit = dropAt(p, 4, 112, 108.5);
  assert.deepEqual(hit, { joined: false, placed: true, complete: false });
  assert.deepEqual(p.positionOf(4), { x: 110, y: 110 });
  assert.equal(p.groupOf(4).locked, true);
  assert.equal(p.placed, 1);
  p.moveBy(p.groupOf(4).id, 50, 50);
  assert.deepEqual(p.positionOf(4), { x: 110, y: 110 }, 'a locked piece does not move');
});

test('a piece snaps to a fitting neighbour anywhere, and the pair moves as one', () => {
  const p = small();
  dropAt(p, 0, 50, 50); // piece 0 off the board
  const r = dropAt(p, 1, 61.5, 48); // piece 1 belongs right of piece 0: (60, 50)
  assert.deepEqual(r, { joined: true, placed: false, complete: false });
  assert.deepEqual(p.positionOf(1), { x: 60, y: 50 });
  assert.equal(p.groupOf(0).id, p.groupOf(1).id);
  assert.equal(p.groups().length, 5);
  p.moveBy(p.groupOf(1).id, 5, 7);
  assert.deepEqual(p.positionOf(0), { x: 55, y: 57 });
  assert.deepEqual(p.positionOf(1), { x: 65, y: 57 });
  // a piece that is not a neighbour does not join, however close
  dropAt(p, 5, 75, 57); // piece 5 is row 1, col 2: it belongs below piece 2, not next to piece 1
  assert.notEqual(p.groupOf(5).id, p.groupOf(1).id);
});

test('a group dropped near the board locks, and pieces already in place next to it join it', () => {
  const p = small();
  dropAt(p, 0, 100, 100);
  assert.equal(p.groupOf(0).locked, true);
  dropAt(p, 3, 40, 40);
  dropAt(p, 4, 50, 40); // 3 and 4 form a pair off the board
  assert.equal(p.groupOf(3).id, p.groupOf(4).id);
  const r = dropAt(p, 3, 101, 111); // the pair's place: piece 3 at (100, 110)
  assert.equal(r.placed, true);
  assert.equal(r.joined, true);
  assert.equal(p.groupOf(0).id, p.groupOf(3).id, 'joined the piece in place above it');
  assert.equal(p.placed, 3);
});

test('a piece dropped next to a piece in place joins it in place', () => {
  const p = small({ snap: 3 });
  dropAt(p, 0, 100, 100);
  const r = dropAt(p, 1, 112, 101); // within snap of its neighbour (and of the board)
  assert.equal(r.placed, true);
  assert.equal(p.groupOf(1).id, p.groupOf(0).id);
  assert.deepEqual(p.positionOf(1), { x: 110, y: 100 });
});

test('the puzzle is complete when every piece is in place, in any order', () => {
  for (const seed of [1, 2, 3]) {
    const p = small();
    const order = [0, 1, 2, 3, 4, 5].sort(() => makeRng(seed)() - 0.5);
    const rng = makeRng(seed);
    let last = { joined: false, placed: false, complete: false };
    for (const piece of order) {
      assert.equal(p.complete, false);
      const c = piece % 3;
      const r = Math.floor(piece / 3);
      last = dropAt(p, piece, 100 + c * 10 + (rng() - 0.5) * 4, 100 + r * 10 + (rng() - 0.5) * 4);
    }
    assert.equal(last.complete, true);
    assert.equal(p.complete, true);
    assert.equal(p.placed, 6);
    assert.equal(p.groups().length, 1);
  }
});

test('all pieces joined off the board also completes the photo, which moves into place', () => {
  const p = small();
  for (const piece of [0, 1, 2, 3, 4, 5]) dropAt(p, piece, 20 + (piece % 3) * 10, 20 + Math.floor(piece / 3) * 10);
  assert.equal(p.complete, true);
  assert.deepEqual(p.positionOf(0), { x: 100, y: 100 });
  assert.deepEqual(p.positionOf(5), { x: 120, y: 110 });
});

test('it refuses start positions that do not match the grid', () => {
  assert.throws(() => small({ starts: [{ x: 0, y: 0 }] }), /6 pieces/);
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
