// F11: the game's side of scenes that runs under node (no Vite imports): the shared scene list and
// how the level answer's "scene" is read. The registry itself (src/scenes.ts) imports art through
// Vite; server/scene.test.ts checks every scene's files instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SCENE, isSceneId, SCENES, sceneIdOf, sceneName } from './sceneList.ts';
import { DEMO_LEVEL, parseLevel } from './level.ts';

test('the living room is scene 1 and the default', () => {
  assert.equal(SCENES[0].id, 'living-room');
  assert.equal(DEFAULT_SCENE, 'living-room');
  assert.equal(sceneName('living-room'), 'Living room');
  assert.equal(DEMO_LEVEL.scene, 'living-room');
});

test('scene ids are unique and safe in a URL path and a folder name', () => {
  const ids = SCENES.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test('only listed ids are scenes; anything else maps to the living room', () => {
  assert.equal(isSceneId('living-room'), true);
  for (const v of [undefined, null, '', 'Living-Room', 'moon-base', '../living-room', 42, {}, ['living-room']]) {
    assert.equal(isSceneId(v), false, String(v));
    assert.equal(sceneIdOf(v), 'living-room', String(v));
  }
});

test('a level answer without a scene (older server) or with an unknown one plays the living room', () => {
  const base = { found: true, name: 'Anna', greeting: '', difficulty: 'easy' };
  assert.equal(parseLevel(base)?.scene, 'living-room');
  assert.equal(parseLevel({ ...base, scene: 'moon-base' })?.scene, 'living-room');
  assert.equal(parseLevel({ ...base, scene: 7 })?.scene, 'living-room');
  assert.deepEqual(parseLevel({ ...base, scene: 'living-room' }), { name: 'Anna', greeting: '', difficulty: 'easy', scene: 'living-room' });
});

test('the start card title and small line of a level answer are optional, trimmed and cut to their limits (F22)', () => {
  const base = { found: true, name: 'Anna', greeting: '', difficulty: 'easy', scene: 'living-room' };
  for (const odd of [undefined, null, '', '  ', 7, {}]) {
    const lv = parseLevel({ ...base, cardTitle: odd, cardEyebrow: odd });
    assert.equal(lv !== null && ('cardTitle' in lv || 'cardEyebrow' in lv), false, String(odd));
  }
  const lv = parseLevel({ ...base, cardTitle: ' Hi {name} ', cardEyebrow: '🎄'.repeat(50) });
  assert.equal(lv?.cardTitle, 'Hi {name}');
  assert.equal(lv?.cardEyebrow, '🎄'.repeat(40));
});

test('F26: whether the card takes part in the race changes nothing else in the level', () => {
  const answer = { found: true, name: 'Anna', greeting: '', difficulty: 'normal', scene: 'attic' };
  for (const race of [true, false]) assert.deepEqual({ ...parseLevel({ ...answer, race }), race: null }, { ...parseLevel(answer), race: null });
  assert.equal(parseLevel({ ...answer, race: true })?.race, true);
  for (const race of [false, 'true', 1, null, undefined]) assert.equal(parseLevel({ ...answer, race })?.race, undefined, 'only an explicit true');
});
