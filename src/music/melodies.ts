// F15: the tunes. Only public-domain compositions, written out here note by note from the
// traditional melodies (no arrangement, no recording): we play them with our own synth (./synth.ts).
//
// - Jingle Bells: James Lord Pierpont, published 1857 (the chorus).
// - Deck the Halls: traditional Welsh melody ("Nos Galan"), 16th century or older.
// - Silent Night: Franz Xaver Gruber, 1818.
// - We Wish You a Merry Christmas: traditional English (West Country) carol.
//
// Beats: Silent Night counts eighth notes (6/8), the others quarter notes.
import { parseMelody, type NoteEvent } from './notes.ts';

export interface Melody {
  title: string;
  /** Beats per minute (of the beat the notes are written in). */
  bpm: number;
  notes: string;
}

export const MELODIES: readonly Melody[] = [
  {
    title: 'Jingle Bells',
    bpm: 132,
    notes:
      'B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:0.5 | B4:4 | ' +
      'C5:1 C5:1 C5:1.5 C5:0.5 | C5:1 B4:1 B4:1 B4:0.5 B4:0.5 | B4:1 A4:1 A4:1 B4:1 | A4:2 D5:2 | ' +
      'B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:0.5 | B4:4 | ' +
      'C5:1 C5:1 C5:1.5 C5:0.5 | C5:1 B4:1 B4:1 B4:0.5 B4:0.5 | D5:1 D5:1 C5:1 A4:1 | G4:4',
  },
  {
    title: 'Deck the Halls',
    bpm: 120,
    notes:
      'G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 | C4:1 B3:1 C4:2 | ' +
      'G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 | C4:1 B3:1 C4:2 | ' +
      'D4:1.5 E4:0.5 F4:1 D4:1 | E4:1.5 F4:0.5 G4:1 D4:1 | E4:0.5 F#4:0.5 G4:1 A4:0.5 B4:0.5 C5:1 | B4:1 A4:1 G4:2 | ' +
      'G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | A4:0.5 A4:0.5 A4:0.5 A4:0.5 G4:1.5 F4:0.5 | E4:1 D4:1 C4:2',
  },
  {
    title: 'Stille nacht',
    bpm: 150,
    notes:
      'G4:3 A4:1 G4:2 | E4:6 | G4:3 A4:1 G4:2 | E4:6 | D5:4 D5:2 | B4:6 | C5:4 C5:2 | G4:6 | ' +
      'A4:4 A4:2 | C5:3 B4:1 A4:2 | G4:3 A4:1 G4:2 | E4:6 | A4:4 A4:2 | C5:3 B4:1 A4:2 | G4:3 A4:1 G4:2 | E4:6 | ' +
      'D5:4 D5:2 | F5:3 D5:1 B4:2 | C5:6 | E5:6 | C5:2 G4:2 E4:2 | G4:3 F4:1 D4:2 | C4:6',
  },
  {
    title: 'We Wish You a Merry Christmas',
    bpm: 144,
    notes:
      'G4:1 | C5:1 C5:0.5 D5:0.5 C5:0.5 B4:0.5 | A4:1 A4:1 A4:1 | D5:1 D5:0.5 E5:0.5 D5:0.5 C5:0.5 | B4:1 G4:1 G4:1 | ' +
      'E5:1 E5:0.5 F5:0.5 E5:0.5 D5:0.5 | C5:1 A4:1 G4:0.5 G4:0.5 | A4:1 D5:1 B4:1 | C5:3',
  },
];

/** A melody as events, its seconds per beat and its length in seconds. */
export function compile(m: Melody): { events: NoteEvent[]; spb: number; seconds: number } {
  const events = parseMelody(m.notes);
  const spb = 60 / m.bpm;
  return { events, spb, seconds: events.reduce((s, e) => s + e.beats, 0) * spb };
}
