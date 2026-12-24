// F26 (#101): times and ranks of the christmas race, as text. Pure, so the node tests can read it.

export interface BoardRow {
  /** As typed in the admin. */
  name: string;
  /** Best time with the added seconds, in milliseconds. */
  ms: number;
  /** The player of this card. */
  me?: boolean;
}

export interface RankedRow extends BoardRow {
  /** 1 is the fastest. Equal times share a rank, the next one skips: 1, 2, 2, 4. */
  rank: number;
  shared: boolean;
}

const tenths = (ms: number) => Math.round(Math.max(0, ms) / 100);

/** "1:52,3" */
export function timeText(ms: number): string {
  const t = tenths(ms);
  const s = Math.floor(t / 10);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')},${t % 10}`;
}

/** "1 minuut 52,3 seconden", for screen readers. */
export function spokenTime(ms: number): string {
  const t = tenths(ms);
  const m = Math.floor(t / 600);
  const s = `${String((t % 600) / 10).replace('.', ',')} seconden`;
  return m ? `${m} ${m === 1 ? 'minuut' : 'minuten'} ${s}` : s;
}

/** Faster to the eye: in tenths. */
export const faster = (a: number, b: number): boolean => tenths(a) < tenths(b);

/** Fastest first. Times count as equal when they look equal: in tenths of a second. */
export function ranked<R extends BoardRow>(rows: readonly R[]): (R & RankedRow)[] {
  const by = [...rows].sort((a, b) => tenths(a.ms) - tenths(b.ms) || a.name.localeCompare(b.name));
  return by.map((r) => {
    const same = by.filter((o) => tenths(o.ms) === tenths(r.ms));
    return { ...r, rank: by.indexOf(same[0]) + 1, shared: same.length > 1 };
  });
}

export interface RaceResult {
  /** This race's time, added seconds included. */
  ms: number;
  /** Seconds added for tips and wrong spots. */
  added: number;
  /** The best time before this race; null: none yet. */
  before: number | null;
  /** The player's name, for a board that does not have the player yet. */
  name?: string;
}

/** The line under the own time. `rows` holds the player's best, this race included. */
export function resultLine(result: RaceResult, rows: readonly BoardRow[]): string {
  const all = ranked(rows);
  const mine = all.find((r) => r.me);
  if (!mine) return '';
  if (result.before !== null && !faster(result.ms, result.before)) return `Je beste tijd blijft ${timeText(result.before)}`;
  if (all.length === 1) return result.before === null ? 'De eerste tijd op het bord!' : 'Je nieuwe beste tijd!';
  const others = all.filter((r) => !r.me);
  // the card's title says "Jij bent de snelste!"
  if (mine.rank === 1 && !mine.shared) return result.before !== null ? 'Je nieuwe beste tijd!' : others.length === 1 ? `Sneller dan ${others[0].name}!` : `Sneller dan de ${others.length} anderen!`;
  const of = `${mine.shared ? 'gedeeld ' : ''}${mine.rank}e van\u00A0de\u00A0${all.length}`;
  if (result.before !== null) return `Je nieuwe beste: ${of}!`;
  const line = of[0].toUpperCase() + of.slice(1);
  return mine.rank <= 3 || mine.rank <= all.length / 2 ? `${line}!` : `${line}. Nog\u00A0eens\u00A0proberen?`;
}
