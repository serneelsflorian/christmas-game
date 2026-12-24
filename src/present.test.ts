import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPresent, WRAPPING_MESSAGE } from './present.ts';
import { WISH_MESSAGE } from './wishes.ts';
import { PhotoError } from './photoError.ts';
import type { LevelData } from './levelConfig.ts';

const base: LevelData = { name: 'Anna', greeting: '', difficulty: 'normal' as LevelData['difficulty'], scene: 'living-room' };

test('photo-only present shows no message block', () => {
  const p = createPresent({ ...base, present: { hasPhoto: true } }, null, false);
  assert.equal(p.text.message, '');
});

test('no present at all shows the wrapping placeholder, the demo shows nothing', () => {
  assert.equal(createPresent(base, null, false).text.message, WRAPPING_MESSAGE);
  assert.equal(createPresent(base, null, true).text.message, '');
});

test('F28: without a present there is always a wish: their own, or the standard one, also with a photo', () => {
  const text = (present?: LevelData['present']) => createPresent({ ...base, noPresent: true, ...(present ? { present } : {}) }, null, false).text.message;
  assert.equal(text(), WISH_MESSAGE);
  assert.equal(text({ hasPhoto: true }), WISH_MESSAGE);
  assert.equal(text({ message: 'Dag\nAnna', hasPhoto: true }), 'Dag\nAnna');
});

test('a message is kept', () => {
  const p = createPresent({ ...base, present: { message: 'Hi', hasPhoto: false } }, null, false);
  assert.equal(p.text.message, 'Hi');
});

test('a waiting reveal gets one fresh fetch when the early load fails with a network error', async () => {
  let calls = 0;
  let failFirst!: () => void;
  const fetchPhoto = () => {
    calls++;
    if (calls === 1) return new Promise<Blob>((_, reject) => (failFirst = () => reject(new PhotoError('network'))));
    return Promise.reject(new PhotoError('broken'));
  };
  const p = createPresent({ ...base, present: { hasPhoto: true } }, fetchPhoto, false);
  const a = p.load();
  const b = p.load();
  failFirst();
  await assert.rejects(a, (e: unknown) => e instanceof PhotoError && e.kind === 'broken');
  await assert.rejects(b, (e: unknown) => e instanceof PhotoError && e.kind === 'broken');
  assert.equal(calls, 2);
});

test('a broken photo is not refetched while waiting', async () => {
  let calls = 0;
  const fetchPhoto = () => {
    calls++;
    return Promise.reject(new PhotoError('broken'));
  };
  const p = createPresent({ ...base, present: { hasPhoto: true } }, fetchPhoto, false);
  await assert.rejects(p.load(), (e: unknown) => e instanceof PhotoError && e.kind === 'broken');
  assert.equal(calls, 1);
});
