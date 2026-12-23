// F15: the pure parts of the music: note names to frequencies, the melody data, and the remembered
// on/off choice (with a fake storage). The synth itself runs in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { midiToFrequency, noteToFrequency, noteToMidi, parseMelody, totalBeats } from './notes.ts';
import { MELODIES, compile } from './melodies.ts';
import { MUSIC_KEY, readMusicPref, uniqueSvgIds, writeMusicPref } from './music.ts';
import { readFileSync } from 'node:fs';

const close = (a: number, b: number, eps = 0.01) => Math.abs(a - b) < eps;

test('note names to MIDI numbers and frequencies (equal temperament, A4 = 440 Hz)', () => {
  assert.equal(noteToMidi('C4'), 60);
  assert.equal(noteToMidi('A4'), 69);
  assert.equal(noteToMidi('F#4'), 66);
  assert.equal(noteToMidi('Bb3'), 58);
  assert.equal(noteToMidi('B3'), 59);
  assert.equal(noteToMidi('C5'), 72);
  assert.equal(midiToFrequency(69), 440);
  assert.ok(close(noteToFrequency('C4'), 261.63));
  assert.ok(close(noteToFrequency('E5'), 659.26));
  assert.ok(close(noteToFrequency('A3'), 220));
  for (const bad of ['H4', 'C', 'c4', 'C#', '4C', 'C##4']) assert.throws(() => noteToMidi(bad), bad);
});

test('melodies parse: pitch:beats tokens, R for a rest, bar lines ignored', () => {
  assert.deepEqual(parseMelody('C4:1 | R:0.5 G4:1.5'), [
    { midi: 60, beats: 1 },
    { midi: null, beats: 0.5 },
    { midi: 67, beats: 1.5 },
  ]);
  assert.equal(totalBeats(parseMelody('C4:1 D4:2 | E4:1')), 4);
  for (const bad of ['C4', 'C4:0', 'C4:-1', 'C4:x', 'X9:1']) assert.throws(() => parseMelody(bad), bad);
});

test('every melody is valid, public-domain by title, singable and of a sensible length', () => {
  assert.ok(MELODIES.length >= 3);
  const titles = MELODIES.map((m) => m.title);
  assert.deepEqual(titles, ['Jingle Bells', 'Deck the Halls', 'Stille nacht', 'We Wish You a Merry Christmas']);
  assert.equal(new Set(titles).size, titles.length);
  for (const m of MELODIES) {
    const { events, spb, seconds } = compile(m);
    assert.ok(events.length >= 20, `${m.title}: ${events.length} notes`);
    assert.ok(m.bpm >= 60 && m.bpm <= 200, `${m.title}: bpm`);
    assert.ok(seconds >= 10 && seconds <= 60, `${m.title}: ${seconds.toFixed(1)} s`);
    assert.ok(Math.abs(spb - 60 / m.bpm) < 1e-12);
    for (const e of events) {
      assert.ok(e.beats > 0 && e.beats <= 8, `${m.title}: note length ${e.beats}`);
      // in a gentle, phone-speaker-friendly range: B3 .. G5
      if (e.midi !== null) assert.ok(e.midi >= 59 && e.midi <= 79, `${m.title}: midi ${e.midi}`);
    }
    // every tune ends on its home note, held
    const last = events.at(-1)!;
    assert.ok(last.midi !== null && last.beats >= 2, `${m.title} ends on a held note`);
  }
  // spot checks of the tunes themselves
  const jingle = parseMelody(MELODIES[0].notes).slice(0, 6).map((e) => e.midi);
  assert.deepEqual(jingle, [71, 71, 71, 71, 71, 71], 'Jingle Bells: B B B, B B B');
  const silent = parseMelody(MELODIES[2].notes).slice(0, 4).map((e) => [e.midi, e.beats]);
  assert.deepEqual(silent, [[67, 3], [69, 1], [67, 2], [64, 6]], 'Silent Night: G. A G E.');
});

/** A fake localStorage. */
function fakeStore(init: Record<string, string> = {}) {
  const data = new Map(Object.entries(init));
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

test('music is on by default (F21) and remembers on/off per device', () => {
  assert.equal(MUSIC_KEY, 'cg-music');
  const store = fakeStore();
  assert.equal(readMusicPref(store), true, 'nothing stored: on');
  writeMusicPref(store, false);
  assert.equal(store.data.get(MUSIC_KEY), 'off');
  assert.equal(readMusicPref(store), false, 'a stored "off" wins over the default');
  writeMusicPref(store, true);
  assert.equal(store.data.get(MUSIC_KEY), 'on');
  assert.equal(readMusicPref(store), true);
  assert.equal(readMusicPref(fakeStore({ [MUSIC_KEY]: 'off' })), false, 'stored off stays off on a later visit');
  assert.equal(readMusicPref(fakeStore({ [MUSIC_KEY]: 'on' })), true);
  // junk is not a choice the game wrote: treated as nothing stored, so the default (on)
  for (const junk of ['ON', 'OFF', 'true', 'false', '0', '1', '', 'yes']) assert.equal(readMusicPref(fakeStore({ [MUSIC_KEY]: junk })), true, junk);
});

test('storage that is missing or throws (private mode) means on, and never throws', () => {
  assert.equal(readMusicPref(null), true);
  const broken = {
    getItem: (): string | null => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  assert.equal(readMusicPref(broken), true);
  assert.doesNotThrow(() => writeMusicPref(broken, false));
  assert.doesNotThrow(() => writeMusicPref(null, false));
});

test('each painted copy of the off icon gets its own mask id (a hidden copy must not hide a visible one)', () => {
  const raw = readFileSync(new URL('../../design/assets/ui/icon-music-off.svg', import.meta.url), 'utf8');
  const a = uniqueSvgIds(raw, 1);
  const b = uniqueSvgIds(raw, 2);
  assert.match(a, /id="cg-music-off-cut-1"/);
  assert.match(a, /mask="url\(#cg-music-off-cut-1\)"/);
  assert.match(b, /id="cg-music-off-cut-2"/);
  assert.doesNotMatch(a + b, /cg-music-off-cut"|cg-music-off-cut\)/);
  assert.equal(uniqueSvgIds('<svg><path d="M0 0"/></svg>', 3), '<svg><path d="M0 0"/></svg>');
});
