// F26 (#101): the race's times on the server. No DOM. Every answer is one of three: saved, refused (this time will never be
// taken) or later (no connection, too many calls, the server has a problem). A time that waits is kept on this device and
// goes along with the next call by itself; the server keeps the best one, so sending one twice does no harm.
import { deviceKey } from '../jigsaw/solved.ts';
import { readKey, writeKey, type KeyValueStore } from '../storage.ts';
import type { BoardRow } from './time.ts';

export const UNSENT_PREFIX = 'cg-race-unsent:';
export const RACE_TIMEOUT_MS = 6000;

export type Post = (name: 'race' | 'race/time', token: string, timeoutMs: number, signal?: AbortSignal, more?: object) => Promise<Response>;

export type Saved = { kind: 'saved'; best: number; rows: BoardRow[] } | { kind: 'refused' } | { kind: 'later' };

export interface Scores {
  /** The scoreboard, or null when it did not load. Sends a waiting time first. */
  board(): Promise<BoardRow[] | null>;
  /** Sends this time, or a better one that still waits. */
  save(ms: number): Promise<Saved>;
  /** Sends a waiting time, if there is one: then the board, else null. */
  flush(): Promise<BoardRow[] | null>;
}

/** The rows of an answer, field by field; null when it is something else. */
export function rowsOf(body: unknown): BoardRow[] | null {
  const rows = (body as { rows?: unknown } | null)?.rows;
  if (!Array.isArray(rows)) return null;
  return rows.flatMap((r: Partial<BoardRow> | null): BoardRow[] =>
    typeof r?.name === 'string' && typeof r.ms === 'number' && Number.isFinite(r.ms) ? [{ name: r.name, ms: r.ms, ...(r.me === true ? { me: true } : {}) }] : [],
  );
}

export function createScores(o: { post: Post; token: string; store: KeyValueStore | null; signal?: AbortSignal }): Scores {
  let waiting: number | null = null;
  const key = deviceKey(UNSENT_PREFIX, o.token);
  const kept = key.then((k) => {
    const v = k === null ? null : readKey(o.store, k);
    if (v && /^\d+$/.test(v)) keep(Number(v));
  });
  /** The best of the waiting times is the only one that counts. */
  function keep(ms: number) {
    waiting = waiting === null ? ms : Math.min(waiting, ms);
  }
  const write = async () => {
    const k = await key;
    if (k !== null) writeKey(o.store, k, waiting === null ? '' : String(waiting));
  };

  /** The answer's JSON, or its status when it is not a 200 (an error can be plain text); null: no usable answer. */
  async function ask(name: 'race' | 'race/time', more?: object): Promise<{ body: unknown } | { status: number } | null> {
    try {
      const res = await o.post(name, o.token, RACE_TIMEOUT_MS, o.signal, more);
      return res.status === 200 ? { body: await res.json() } : { status: res.status };
    } catch {
      return null;
    }
  }

  async function send(): Promise<Saved> {
    const ms = waiting;
    if (ms === null) return { kind: 'refused' };
    const a = await ask('race/time', { ms });
    let out: Saved = { kind: 'later' };
    if (a && 'body' in a) {
      const rows = rowsOf(a.body);
      const best = (a.body as { best?: unknown } | null)?.best;
      if (rows && typeof best === 'number') out = { kind: 'saved', best, rows };
    } else if (a && (a.status === 400 || a.status === 404)) out = { kind: 'refused' };
    if (out.kind !== 'later' && waiting === ms) {
      waiting = null;
      await write();
    }
    return out;
  }

  const scores: Scores = {
    async board() {
      await kept;
      if (waiting !== null) {
        const sent = await send();
        if (sent.kind === 'saved') return sent.rows;
        if (sent.kind === 'later') return null;
      }
      const a = await ask('race');
      return a && 'body' in a ? rowsOf(a.body) : null;
    },
    async save(ms) {
      await kept;
      keep(Math.round(ms));
      await write(); // before the send: the page may be closed meanwhile
      return send();
    },
    async flush() {
      await kept;
      return waiting === null ? null : scores.board();
    },
  };
  return scores;
}
