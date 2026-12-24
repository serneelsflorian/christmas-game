// F28 (#109): with "No present, only christmas wishes" on, no text of any room says "cadeau"; with it off, all is as before.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { GUIDE_TEXT, guideText } from './guide/config.ts';
import { JIGSAW_TEXT, jigsawText } from './jigsaw/config.ts';
import { parseLevel } from './level.ts';
import { DIFFICULTIES, startCardTexts } from './levelConfig.ts';
import { createPresent } from './present.ts';
import { renderedConfig, type SceneTexts } from './render/manifest.ts';
import { itemIdsFor, type SceneLayout } from './rules.ts';
import { isCardSceneId, SCENES } from './sceneList.ts';
import { boxTexts, revealTexts, sceneTextsFor, WISH_MESSAGE } from './wishes.ts';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const json = (file: string) => JSON.parse(read(file));
const GIFT = /cadeau|kado|geschenk/i;

/** Every room as it can be played, flat and rendered; the workshop is there for the race. */
const rooms = SCENES.flatMap(({ id }) => {
  const dir = `design/scenes/${id}/`;
  const flat = json(`${dir}scene.json`) as SceneTexts & { layout: string };
  const m = json(`${dir}render/render.json`);
  const layout = (id === 'living-room' ? json('design/targets.json') : json(dir + flat.layout)) as SceneLayout;
  return [
    { id, what: `${id} (flat)`, config: flat as SceneTexts, layout },
    { id, what: `${id} (rendered)`, config: renderedConfig(flat as SceneTexts, m), layout: (m.layout ? json(`${dir}render/${m.layout}`) : layout) as SceneLayout },
  ];
});

/** Every text made from the tables, with the names and the place of a room. */
function said(room: (typeof rooms)[number], noPresent: boolean): string[] {
  const { config } = sceneTextsFor(room, noPresent);
  const names = [...new Set(DIFFICULTIES.flatMap((d) => (room.id === 'workshop' && d === 'easy' ? [] : itemIdsFor(room.layout, undefined, d))))].map((id) => config.labels[id]);
  const all = [config.roomLabel, ...Object.values(config.labels), ...names.map((n) => `${GUIDE_TEXT.tipOne[0]}${n}${GUIDE_TEXT.tipOne[1]}`)];
  if (!isCardSceneId(room.id)) return all;
  const [box, guide, jigsaw, reveal] = [boxTexts(noPresent), guideText(noPresent), jigsawText(noPresent), revealTexts(noPresent)];
  const start = startCardTexts({ name: 'Zoë', greeting: '' }, config);
  const level = { name: 'Zoë', greeting: '', difficulty: 'normal', scene: room.id, ...(noPresent ? { noPresent } : {}) } as const;
  return [
    ...all,
    start.eyebrow,
    start.title,
    start.body,
    ...Object.values(box).map((t) => (typeof t === 'string' ? t : t(config.presentPlace))),
    `${config.labels['gift-final']} mag nu ${config.presentPlace}`,
    ...[1, 2, 24].flatMap((n) => [guide.thingsLeft(n, true), guide.thingsLeft(n, false)]),
    ...Object.values({ ...GUIDE_TEXT, ...guide }).flat().filter((t) => typeof t === 'string'),
    ...Object.values({ ...JIGSAW_TEXT, ...jigsaw }).filter((t) => typeof t === 'string'),
    ...Object.values(reveal).map((t) => (typeof t === 'string' ? t : t('Florian'))),
    createPresent(level, null, false).text.message,
  ];
}

describe('F28: a card with only christmas wishes', () => {
  for (const room of rooms) {
    it(`${room.what}: nothing says there is a present, and nothing else changes`, () => {
      const [off, on] = [said(room, false), said(room, true)];
      assert.ok(off.some((t) => GIFT.test(t)), 'the search does find them on a normal card');
      assert.deepEqual(on.filter((t) => GIFT.test(t)), []);
      assert.equal(on.length, off.length);
      for (const [i, t] of off.entries()) if (!GIFT.test(t)) assert.equal(on[i], t);
      for (const t of on) assert.doesNotMatch(t, /[–—]|het (grote )?kerstverrassing|undefined/);
      assert.equal(sceneTextsFor(room, false), room, 'a normal card gets the very same room');
      const names = Object.values(sceneTextsFor(room, true).config.labels);
      assert.equal(new Set(names).size, new Set(Object.values(room.config.labels)).size, 'no two things with one name');
      if (!isCardSceneId(room.id)) return;
      const { config } = sceneTextsFor(room, true);
      assert.match(config.defaultGreeting, /Ruim jij alles op\? Dan staat er een kerstverrassing voor je klaar[^.]*\.$/);
      assert.ok([...config.defaultGreeting].length <= 200);
      assert.equal(config.labels['gift-final'], 'de grote kerstverrassing');
    });
  }

  it('the sentences about the big box', () => {
    const [box, guide] = [boxTexts(true), guideText(true)];
    assert.equal(guide.lock, 'Eerst de rest opruimen, dan pas de grote kerstverrassing.');
    assert.deepEqual([1, 2].map((n) => guide.thingsLeft(n, true)), ['Nog 1 ding, dan de kerstverrassing', 'Nog 2 dingen, dan de kerstverrassing']);
    assert.ok(guide.thingsLeft(23, true).length <= GUIDE_TEXT.thingsLeft(23, true).length, 'fits in the help bubble');
    assert.equal(box.mayNow('onder de boom'), 'De grote kerstverrassing mag nu onder de boom');
    assert.equal(revealTexts(true).title, 'Een kerstwens voor jou');
    assert.equal(WISH_MESSAGE, 'Fijne kerst en een prachtig nieuwjaar, vol geluk en met elkaar!');
  });

  it('a normal card says what it always said', () => {
    assert.deepEqual(Object.values(boxTexts()).map((t) => (typeof t === 'string' ? t : t('onder de boom'))), [
      'Het grote cadeau, op slot tot de rest is opgeruimd',
      'Tik op het cadeau om het te openen.',
      'Het grote cadeau mag nu onder de boom',
      'Open je cadeautje',
      'Bekijk je cadeautje',
    ]);
    assert.deepEqual(Object.values(revealTexts()).map((t) => (typeof t === 'string' ? t : t('Florian'))), [
      'Je cadeautje',
      'Je cadeautje van Florian',
      'Je cadeautje wordt uitgepakt…',
      'Foto van je cadeautje',
      'Je cadeautje wil nog niet open. Kijk je internetverbinding na en probeer het opnieuw.',
    ]);
    assert.equal(guideText(), GUIDE_TEXT);
    assert.equal(jigsawText(), JIGSAW_TEXT);
  });

  it('no other code of the game names a present', () => {
    // where a normal text may be: these have a wish next to them, or are for the demo and for no present at all
    const known = ['src/wishes.ts', 'src/guide/config.ts', 'src/jigsaw/config.ts', 'src/level.ts', 'src/present.ts'];
    const root = new URL('../', import.meta.url).pathname;
    const files = globSync('src/**/*.ts', { cwd: root }).filter((f) => !f.endsWith('.test.ts'));
    assert.ok(files.length > 30);
    const code = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\/|(?<=^|\s)\/\/.*$/gm, '');
    assert.deepEqual(files.filter((f) => GIFT.test(code(f))).sort(), known.sort());
    assert.doesNotMatch(read('index.html'), GIFT);
  });

  it('only an explicit true turns it on', () => {
    const v = { name: 'Anna', greeting: '', difficulty: 'normal', scene: 'porch' };
    assert.equal(parseLevel({ ...v, noPresent: true })?.noPresent, true);
    for (const noPresent of [undefined, false, 'true', 1, null]) assert.ok(!('noPresent' in parseLevel({ ...v, noPresent })!));
  });
});
