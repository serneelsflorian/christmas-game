// Run with `npm test`. The counter behind the limits of the game API (server/limit.ts).

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { RateLimit } from './limit.ts';

const T = 1_000_000;

it('counts per key in a sliding window and says how long to wait', () => {
  const l = new RateLimit({ windowMs: 10_000, perKey: 2, total: 100 });
  assert.equal(l.hit('a', T), 0);
  assert.equal(l.hit('a', T + 4000), 0);
  assert.equal(l.hit('a', T + 5000), 5, 'free again 10 s after the first call');
  assert.equal(l.hit('b', T + 5000), 0, 'another key has its own count');
  assert.equal(l.wait('a', T + 10_001), 0, 'the first call is out of the window; a refused call did not count');
  assert.equal(l.hit('a', T + 10_001), 0);
  assert.equal(l.hit('a', T + 10_002), 4);
});

it('wait() counts nothing', () => {
  const l = new RateLimit({ windowMs: 10_000, perKey: 1, total: 100 });
  for (let i = 0; i < 5; i++) assert.equal(l.wait('a', T), 0);
  assert.equal(l.size, 0);
  assert.equal(l.hit('a', T), 0);
});

it('has a ceiling for all keys together, so its memory is bounded, and forgets idle keys', () => {
  const l = new RateLimit({ windowMs: 10_000, perKey: 5, total: 50 });
  for (let i = 0; i < 10_000; i++) l.hit(`k${i}`, T);
  assert.equal(l.size, 50, 'refused calls leave nothing behind');
  assert.equal(l.hit('new', T + 1), 10);
  l.sweep(T + 10_001);
  assert.equal(l.size, 0);
  assert.equal(l.hit('new', T + 10_001), 0);
});
