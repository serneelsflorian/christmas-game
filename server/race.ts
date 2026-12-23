// F26 (#101): the best race time per recipient, in race.json next to recipients.json, and the scoreboard made of it.
// Losing this file loses times and nothing else: it must never stop a card from opening, so no error of it stops the server.

import { readdir, readFile, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import type { BoardRow } from '../src/race/time.ts';
import { ID_PATTERN, raceOf, type Recipient, writeAtomic } from './store.ts';

/** What the server takes as a race time, in ms. A sanity check, not a cheat check. */
export const RACE_MIN_MS = 5_000;
export const RACE_MAX_MS = 24 * 60 * 60 * 1000;

export interface RaceTime {
  ms: number;
  /** When it was set, ISO. */
  at: string;
}

export const isRaceMs = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= RACE_MIN_MS && v <= RACE_MAX_MS;

/** race.json: { version: 1, times: { "<recipient id>": { ms, at } } }. Throws on anything else. */
export function parseRaceFile(text: string): Map<string, RaceTime> {
  const data = JSON.parse(text) as { version?: unknown; times?: unknown } | null;
  if (typeof data !== 'object' || data === null || data.version !== 1) throw new Error('not a version 1 race file');
  if (typeof data.times !== 'object' || data.times === null || Array.isArray(data.times)) throw new Error('no times');
  const times = new Map<string, RaceTime>();
  for (const [id, t] of Object.entries(data.times as Record<string, Partial<RaceTime> | null>)) {
    if (!ID_PATTERN.test(id) || !isRaceMs(t?.ms) || typeof t.at !== 'string' || Number.isNaN(Date.parse(t.at))) throw new Error(`a bad time for "${id}"`);
    times.set(id, { ms: t.ms, at: t.at });
  }
  return times;
}

export class RaceStore {
  readonly file: string;
  private times: ReadonlyMap<string, RaceTime> = new Map();
  private queue: Promise<unknown> = Promise.resolve();
  /** A file that could not be read is still in the way: nothing is written over it. */
  private bad = false;

  constructor(dir: string) {
    this.file = path.join(dir, 'race.json');
  }

  /** Loads race.json. Never throws: no file is an empty board, and a bad one is kept aside as race.bad-<time>.json. */
  async init(): Promise<void> {
    await this.sweep();
    try {
      this.times = parseRaceFile(await readFile(this.file, 'utf8'));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return;
      console.error(`race: ${this.file} cannot be used (${(err as Error).message}); the board starts empty.`);
      this.bad = true;
      await this.setAside().catch((e: Error) => console.error(`race: the bad file could not be moved (${e.message}); times are not saved until it can.`));
    }
  }

  /** Takes away the temp files (writeAtomic) of a server that stopped in the middle of a write. */
  private async sweep(): Promise<void> {
    const dir = path.dirname(this.file);
    const left = (await readdir(dir).catch(() => [])).filter((f) => f.startsWith(`${path.basename(this.file)}.tmp-`));
    for (const f of left) await unlink(path.join(dir, f)).catch((e: Error) => console.error(`race: ${f} is left over and could not be removed (${e.message}).`));
  }

  private async setAside(): Promise<void> {
    const aside = path.join(path.dirname(this.file), `race.bad-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    await rename(this.file, aside).catch((err: NodeJS.ErrnoException) => {
      if (err.code !== 'ENOENT') throw err; // gone by hand meanwhile: nothing left to keep
    });
    this.bad = false;
    console.error(`race: the bad file is kept as ${aside}.`);
  }

  get(id: string): RaceTime | undefined {
    return this.times.get(id);
  }

  /** Stores a time when it is better than the one there is; returns the best. Throws when it could not be written. */
  record(id: string, ms: number): Promise<number> {
    if (!isRaceMs(ms)) throw new RangeError('not a race time');
    return this.serial(async () => {
      const best = this.times.get(id);
      if (best && best.ms <= ms) return best.ms;
      await this.save(new Map(this.times).set(id, { ms, at: new Date().toISOString() }));
      return ms;
    });
  }

  remove(id: string): Promise<void> {
    return this.serial(async () => {
      if (!this.times.has(id)) return;
      const next = new Map(this.times);
      next.delete(id);
      await this.save(next);
    });
  }

  clear(): Promise<void> {
    return this.serial(async () => {
      if (this.times.size > 0) await this.save(new Map());
    });
  }

  /** One change at a time, each on top of the one before, so sends at the same moment cannot lose one. */
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn);
    this.queue = run.catch(() => {});
    return run;
  }

  private async save(next: ReadonlyMap<string, RaceTime>): Promise<void> {
    if (this.bad) await this.setAside();
    await writeAtomic(this.file, JSON.stringify({ version: 1, times: Object.fromEntries(next) }, null, 2) + '\n');
    this.times = next;
  }
}

/**
 * The scoreboard as a player gets it: everybody who takes part and has a time, fastest first. Built field by field:
 * a name, a time and "this is you", nothing else of a recipient.
 */
export function boardFor(me: string, recipients: readonly Recipient[], times: Pick<RaceStore, 'get'>): BoardRow[] {
  return recipients
    .flatMap((r): BoardRow[] => {
      const time = raceOf(r) ? times.get(r.id) : undefined;
      return time ? [{ name: r.name, ms: time.ms, ...(r.id === me ? { me: true } : {}) }] : [];
    })
    .sort((a, b) => a.ms - b.ms || a.name.localeCompare(b.name));
}
