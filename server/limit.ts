// A sliding-window counter per key, with a ceiling for all keys together. In memory only.
// Memory is bounded: calls over a limit are not counted, so there are never more than `total` times in it.

export interface LimitOptions {
  windowMs: number;
  /** Calls per key and window. */
  perKey: number;
  /** Calls of all keys together per window. */
  total: number;
}

export class RateLimit {
  private readonly o: LimitOptions;
  private readonly hits = new Map<string, number[]>();
  private readonly all: number[] = [];

  constructor(options: LimitOptions) {
    this.o = options;
  }

  private recent(list: number[], now: number): number[] {
    let old = 0;
    while (old < list.length && list[old] < now - this.o.windowMs) old++;
    if (old > 0) list.splice(0, old);
    return list;
  }

  /** The seconds to wait when `key` is over a limit, else 0. Counts nothing. */
  wait(key: string, now = Date.now()): number {
    const until = (oldest: number) => Math.max(1, Math.ceil((oldest + this.o.windowMs - now) / 1000));
    if (this.recent(this.all, now).length >= this.o.total) return until(this.all[0]);
    const list = this.recent(this.hits.get(key) ?? [], now);
    return list.length >= this.o.perKey ? until(list[0]) : 0;
  }

  /** Counts one call; returns the seconds to wait when over a limit (then it is not counted), else 0. */
  hit(key: string, now = Date.now()): number {
    const wait = this.wait(key, now);
    if (wait > 0) return wait;
    const list = this.hits.get(key);
    if (list) list.push(now);
    else this.hits.set(key, [now]);
    this.all.push(now);
    return 0;
  }

  /** Forgets the keys without recent calls; call it now and then. */
  sweep(now = Date.now()): void {
    this.recent(this.all, now);
    for (const [key, list] of this.hits) if (this.recent(list, now).length === 0) this.hits.delete(key);
  }

  /** How many keys are held (for the tests). */
  get size(): number {
    return this.hits.size;
  }
}
