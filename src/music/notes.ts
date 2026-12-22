// F15: notes as data, pure and DOM-free (the node tests run it as is). A melody is written as a
// string of "pitch:beats" tokens, e.g. "G4:1.5 A4:0.5 G4:1 E4:3", with "R" for a rest and "|" as
// an optional bar line (ignored, it only helps reading).

export interface NoteEvent {
  /** MIDI note number (60 = middle C), or null for a rest. */
  midi: number | null;
  /** Length in beats. */
  beats: number;
}

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C4" -> 60, "F#4" -> 66, "Bb3" -> 58. Throws on anything else. */
export function noteToMidi(name: string): number {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`not a note: ${name}`);
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + STEPS[m[1]] + acc;
}

/** Equal temperament, A4 = 440 Hz. */
export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function noteToFrequency(name: string): number {
  return midiToFrequency(noteToMidi(name));
}

/** Parses "pitch:beats" tokens (R = rest, | = bar line). Throws on a bad token. */
export function parseMelody(text: string): NoteEvent[] {
  const out: NoteEvent[] = [];
  for (const token of text.trim().split(/\s+/)) {
    if (token === '|' || token === '') continue;
    const [pitch, len] = token.split(':');
    const beats = Number(len);
    if (!(beats > 0) || !Number.isFinite(beats)) throw new Error(`bad length in ${token}`);
    out.push({ midi: pitch === 'R' ? null : noteToMidi(pitch), beats });
  }
  return out;
}

/** Total length of a melody in beats. */
export function totalBeats(events: readonly NoteEvent[]): number {
  return events.reduce((s, e) => s + e.beats, 0);
}
