// F14: the jigsaw's play state, pure and DOM-free: pieces in groups that move together, snapping
// to fitting neighbours and to the board, and completion.
//
// A group's position (x, y) is where the board's top-left corner would be if the group were in
// place, so a piece's top-left corner is (x + col * cellW, y + row * cellH): the pieces of a group
// always sit exactly right relative to each other, and a group is in place when (x, y) is the board's corner.

export interface PuzzleInit {
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  /** The board's top-left corner. */
  board: { x: number; y: number };
  /** Snap distance (units). */
  snap: number;
  /** Start position of each piece's top-left corner; index row * cols + col. */
  starts: readonly { x: number; y: number }[];
}

export interface Group {
  readonly id: number;
  readonly pieces: readonly number[];
  readonly x: number;
  readonly y: number;
  /** In place on the board: it cannot be dragged any more. */
  readonly locked: boolean;
}

export interface DropResult {
  /** The dropped group joined at least one other group. */
  joined: boolean;
  /** The dropped group (after joining) is now in place on the board. */
  placed: boolean;
  /** Every piece is in place. */
  complete: boolean;
}

export interface Puzzle {
  readonly count: number;
  readonly complete: boolean;
  /** Pieces in place on the board. */
  readonly placed: number;
  groupOf(piece: number): Group;
  groups(): Group[];
  /** A piece's top-left corner now. */
  positionOf(piece: number): { x: number; y: number };
  /** Moves a group (not one in place). */
  moveBy(groupId: number, dx: number, dy: number): void;
  /** Lets go of a group: it snaps to fitting neighbours and to the board, and joins them. */
  drop(groupId: number): DropResult;
}

interface MutableGroup {
  id: number;
  pieces: number[];
  x: number;
  y: number;
  locked: boolean;
}

export function createPuzzle(init: PuzzleInit): Puzzle {
  const { cols, rows, cellW, cellH, board, snap } = init;
  const count = cols * rows;
  if (init.starts.length !== count) throw new Error(`createPuzzle: ${init.starts.length} start positions for ${count} pieces`);
  const homeX = (p: number) => (p % cols) * cellW;
  const homeY = (p: number) => Math.floor(p / cols) * cellH;
  const groupIdOf: number[] = [];
  const groups = new Map<number, MutableGroup>();
  init.starts.forEach((s, p) => {
    groups.set(p, { id: p, pieces: [p], x: s.x - homeX(p), y: s.y - homeY(p), locked: false });
    groupIdOf[p] = p;
  });

  const neighbours = (p: number): number[] => {
    const r = Math.floor(p / cols);
    const c = p % cols;
    const out: number[] = [];
    if (r > 0) out.push(p - cols);
    if (r < rows - 1) out.push(p + cols);
    if (c > 0) out.push(p - 1);
    if (c < cols - 1) out.push(p + 1);
    return out;
  };
  const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) <= snap;

  /** Joins `other` into `g`; the one in place stays put, otherwise the dropped one (`g`) moves to the other. */
  function join(g: MutableGroup, other: MutableGroup) {
    if (g.locked) {
      other.x = g.x;
      other.y = g.y;
    } else {
      g.x = other.x;
      g.y = other.y;
    }
    for (const p of other.pieces) {
      g.pieces.push(p);
      groupIdOf[p] = g.id;
    }
    g.locked = g.locked || other.locked;
    groups.delete(other.id);
  }

  /** Joins every group that touches `g` at a fitting edge and is close enough; again after each join. */
  function joinNeighbours(g: MutableGroup): boolean {
    let joined = false;
    for (let again = true; again; ) {
      again = false;
      outer: for (const p of g.pieces) {
        for (const q of neighbours(p)) {
          const other = groups.get(groupIdOf[q])!;
          if (other === g || !near(g, other)) continue;
          join(g, other);
          joined = again = true;
          break outer;
        }
      }
    }
    return joined;
  }

  const view = (g: MutableGroup): Group => ({ id: g.id, pieces: [...g.pieces], x: g.x, y: g.y, locked: g.locked });
  const isComplete = () => groups.size === 1 && [...groups.values()][0].locked;

  return {
    count,
    get complete() {
      return isComplete();
    },
    get placed() {
      let n = 0;
      for (const g of groups.values()) if (g.locked) n += g.pieces.length;
      return n;
    },
    groupOf: (piece) => view(groups.get(groupIdOf[piece])!),
    groups: () => [...groups.values()].map(view),
    positionOf(piece) {
      const g = groups.get(groupIdOf[piece])!;
      return { x: g.x + homeX(piece), y: g.y + homeY(piece) };
    },
    moveBy(groupId, dx, dy) {
      const g = groups.get(groupId);
      if (!g || g.locked) return;
      g.x += dx;
      g.y += dy;
    },
    drop(groupId) {
      const g = groups.get(groupId);
      if (!g || g.locked) return { joined: false, placed: false, complete: isComplete() };
      let joined = joinNeighbours(g);
      if (!g.locked && near(g, board)) {
        g.x = board.x;
        g.y = board.y;
        g.locked = true;
      }
      // in place now: the pieces already in place next to it join it (distance 0)
      if (g.locked) joined = joinNeighbours(g) || joined;
      // all pieces in one group: the photo is done, wherever it was dropped
      if (groups.size === 1 && !g.locked) {
        g.x = board.x;
        g.y = board.y;
        g.locked = true;
      }
      return { joined, placed: g.locked, complete: isComplete() };
    },
  };
}
