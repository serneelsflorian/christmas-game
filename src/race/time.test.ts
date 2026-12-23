import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ranked, resultLine, spokenTime, timeText, type BoardRow } from './time.ts';

const rows: BoardRow[] = [
  { name: 'Lotte', ms: 110_240 },
  { name: 'Sofie', ms: 98_200 },
  { name: 'Anna', ms: 110_190, me: true },
  { name: 'Bram', ms: 114_100 },
];
const mine = (ms: number): BoardRow[] => rows.map((r) => (r.me ? { ...r, ms } : r));

test('times are written the Dutch way, in tenths', () => {
  assert.deepEqual([0, 9_950, 59_949, 59_960, 112_300, 754_000].map(timeText), ['0:00,0', '0:10,0', '0:59,9', '1:00,0', '1:52,3', '12:34,0']);
  assert.equal(spokenTime(112_300), '1 minuut 52,3 seconden');
  assert.equal(spokenTime(48_000), '48 seconden');
});

test('equal times share a rank and the next one skips', () => {
  assert.deepEqual(ranked(rows).map((r) => [r.name, r.rank, r.shared]), [['Sofie', 1, false], ['Anna', 2, true], ['Lotte', 2, true], ['Bram', 4, false]]);
  assert.deepEqual(ranked([]), []);
});

test('the line under the own time', () => {
  const line = (ms: number, before: number | null, best = ms, all = mine(best)) => resultLine({ ms, added: 0, before }, all);
  assert.equal(line(90_000, null), 'Sneller dan de 3 anderen!');
  assert.equal(line(112_000, null), '3e van\u00A0de\u00A04!');
  assert.equal(line(110_200, null), 'Gedeeld 2e van\u00A0de\u00A04!');
  assert.equal(line(90_000, 99_000), 'Je nieuwe beste tijd!');
  assert.equal(line(120_000, 99_000, 99_000), 'Je beste tijd blijft 1:39,0');
  assert.equal(line(120_000, null), '4e van\u00A0de\u00A04. Nog\u00A0eens\u00A0proberen?');
  assert.equal(line(112_000, 130_000), 'Je nieuwe beste: 3e van\u00A0de\u00A04!');
  const alone = [{ name: 'Anna', ms: 90_000, me: true }];
  assert.equal(line(90_000, null, 90_000, alone), 'De eerste tijd op het bord!');
  assert.equal(line(90_000, 95_000, 90_000, alone), 'Je nieuwe beste tijd!');
  assert.equal(resultLine({ ms: 90_000, added: 0, before: null }, rows.filter((r) => !r.me)), '');
});
