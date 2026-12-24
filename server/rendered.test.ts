// V1 (#72): the files of rendered scenes (design/scenes/<id>/render/), the checker itself, and the admin's picture.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import { checkRender, renderedScenes, SCENES as DIR, TEXTS, webpInfo } from '../design/tools/rendered.mjs';
import { CARD_SCENES, RENDERED_LIVE, SCENES, thingsOf, type SceneId } from '../src/sceneList.ts';
import { CARD_EYEBROW_MAX_LENGTH, CARD_TITLE_MAX_LENGTH, GREETING_MAX_LENGTH } from '../src/levelConfig.ts';
import { scenePicker } from './html.ts';
import { standardTexts } from './sceneTexts.ts';
import { sceneThumb } from './sceneThumb.ts';

describe('rendered scenes in the repo', () => {
  const found = renderedScenes();

  for (const id of found) {
    it(`${id}: the render passes every check, and the admin counts its things`, () => {
      const r = checkRender(id);
      assert.deepEqual(r.errors, []);
      assert.deepEqual(r.things, thingsOf(id as SceneId, true), `RENDERED_THINGS of ${id}`);
    });
  }

  it('shows no missing or placeholder render to recipients', () => {
    for (const { id } of SCENES) {
      if (!RENDERED_LIVE[id]) continue;
      assert.ok(found.includes(id), `${id} is live but has no design/scenes/${id}/render/`);
      assert.equal(checkRender(id).placeholder, false, `${id} is live but its render is a placeholder`);
      assert.ok(existsSync(path.join(DIR, sceneThumb(id).file)), `${id} thumbnail`);
    }
  });
});

describe('the admin picture of a scene', () => {
  it('is the SVG, and the rendered WebP once that version is live', () => {
    const live = (on: boolean) => Object.fromEntries(SCENES.map((s) => [s.id, on])) as Record<SceneId, boolean>;
    assert.deepEqual(sceneThumb('office', live(false)), { href: '/admin/scenes/office.svg', file: path.join('office', 'thumb.svg'), type: 'image/svg+xml; charset=utf-8' });
    assert.deepEqual(sceneThumb('office', live(true)), { href: '/admin/scenes/office.webp', file: path.join('office', 'render', 'thumb.webp'), type: 'image/webp' });
    for (const { id } of CARD_SCENES) assert.ok(scenePicker(null).includes(`<img src="${sceneThumb(id).href}"`), id);
  });
});

/** A WebP header with this size (extended format), padded to `bytes`. */
function webp(width: number, height: number, alpha: boolean, bytes = 30): Buffer {
  const b = Buffer.alloc(bytes);
  b.write('RIFF', 0, 'latin1');
  b.writeUInt32LE(bytes - 8, 4);
  b.write('WEBPVP8X', 8, 'latin1');
  b[20] = alpha ? 0x10 : 0;
  b.writeUIntLE(width - 1, 24, 3);
  b.writeUIntLE(height - 1, 27, 3);
  return b;
}

describe('the checker (design/tools/rendered.mjs)', () => {
  it('reads the size and alpha of every WebP kind', () => {
    assert.deepEqual(webpInfo(webp(945, 1446, false)), { width: 945, height: 1446, alpha: false });
    assert.deepEqual(webpInfo(webp(80, 90, true)), { width: 80, height: 90, alpha: true });
    const lossless = Buffer.alloc(30);
    lossless.write('RIFF', 0, 'latin1');
    lossless.write('WEBPVP8L', 8, 'latin1');
    lossless[20] = 0x2f;
    lossless.writeUInt32LE((99 | (199 << 14) | (1 << 28)) >>> 0, 21);
    assert.deepEqual(webpInfo(lossless), { width: 100, height: 200, alpha: true });
    const lossy = Buffer.alloc(30);
    lossy.write('RIFF', 0, 'latin1');
    lossy.write('WEBPVP8 ', 8, 'latin1');
    lossy.set([0x9d, 0x01, 0x2a], 23);
    lossy.writeUInt16LE(300, 26);
    lossy.writeUInt16LE(400, 28);
    assert.deepEqual(webpInfo(lossy), { width: 300, height: 400, alpha: false });
    assert.equal(webpInfo(webp(80, 90, true, 200).subarray(0, 199)), null, 'cut off');
    assert.equal(webpInfo(Buffer.from('not an image, but long enough to look at')), null);
  });

  // a complete made-up render of the kitchen's layout, broken in one way per test
  const id = 'kitchen';
  let scenes: string;
  let render: string;
  let m: any;
  const layout = JSON.parse(readFileSync(path.join(DIR, id, 'targets.json'), 'utf8'));
  const put = (src: string, b: Buffer) => writeFileSync(path.join(render, src), b);
  const run = () => {
    writeFileSync(path.join(render, 'render.json'), JSON.stringify(m));
    return checkRender(id, scenes);
  };
  const fails = (re: RegExp) => {
    const { errors } = run();
    assert.equal(errors.length, 1, errors.join('\n'));
    assert.match(errors[0], re);
  };

  before(() => {
    scenes = mkdtempSync(path.join(tmpdir(), 'render-test-'));
    cpSync(path.join(DIR, id), path.join(scenes, id), { recursive: true, filter: (p) => !p.includes(`${path.sep}render`) });
    render = path.join(scenes, id, 'render');
  });
  after(() => rmSync(scenes, { recursive: true, force: true }));
  beforeEach(() => {
    rmSync(render, { recursive: true, force: true });
    mkdirSync(render);
    const items: Record<string, unknown> = {};
    for (const it of layout.items) {
      const rect = [0, 0, it.width, it.height];
      const e: Record<string, unknown> = { upright: { src: `${it.id}.webp`, rect } };
      put(`${it.id}.webp`, webp(it.width * 2, it.height * 2, true));
      if (it.last) e.open = { src: `${it.id}.webp`, rect };
      items[it.id] = e;
    }
    m = { room: { off: 'a.webp', on: 'b.webp', rect: [-120, -60, 630, 964] }, edge: '#caa57f', front: { off: 'c.webp', on: 'd.webp', rect: [-120, 104, 630, 800] }, lit: {}, items, thumb: 'thumb.webp' };
    for (const f of ['a.webp', 'b.webp']) put(f, webp(1260, 1928, false));
    for (const f of ['c.webp', 'd.webp']) put(f, webp(1260, 1600, true));
    put('thumb.webp', webp(256, 380, false));
  });

  it('accepts a good one, and warns about missing loose images', () => {
    const r = run();
    assert.deepEqual(r.errors, []);
    assert.equal(r.placeholder, false);
    assert.ok(r.warnings.some((w) => w.includes('.loose is missing')));
    assert.ok(r.warnings.some((w) => w.includes('.looseEasy is missing: easy shows the upright image')));
  });
  it('a missing image', () => {
    rmSync(path.join(render, 'b.webp'));
    fails(/^room\.on: render\/b\.webp is missing$/);
  });
  it('off and on of another size', () => {
    put('b.webp', webp(945, 1446, false));
    fails(/^room: off is 1260 x 1928 px and on is 945 x 1446 px/);
  });
  it('the wrong shape for its rect', () => {
    put('gift-final.webp', webp(144, 144, true));
    delete m.items['gift-final'].open;
    const { errors } = run();
    assert.ok(errors.some((e) => /items\.gift-final\.upright: .* not the shape of its rect 72 x 64/.test(e)), errors.join('\n'));
  });
  it('alpha where the room must be opaque, none where an item needs it', () => {
    put('a.webp', webp(1260, 1928, true));
    fails(/^room\.off: .* must be opaque/);
    put('a.webp', webp(1260, 1928, false));
    put('c.webp', webp(1260, 1600, false));
    fails(/^front\.off: .* must have an alpha channel/);
  });
  it('an item without an image, or an unknown one', () => {
    const first = layout.items[0].id;
    const keep = m.items[first];
    delete m.items[first];
    fails(new RegExp(`^items: ${first} is missing$`));
    m.items[first] = keep;
    m.items['moon-rock'] = keep;
    fails(/^items: "moon-rock" is not an item of the layout$/);
  });
  it('a rect that misses its box, and a lit id the layout does not have', () => {
    m.items['gift-final'].upright.rect = [200, 500, 72, 64];
    fails(/^items\.gift-final\.upright: its rect covers only 0 %/);
    m.items['gift-final'].upright.rect = [0, 0, 72, 64];
    m.lit.nothing = { src: 'c.webp', rect: [-120, 104, 630, 800] };
    fails(/^lit: "nothing" is not a target\.lit id/);
  });
  it('flames: a missing file, no alpha, or a rect, from, origin or grow that makes no sense', () => {
    put('fire.webp', webp(120, 160, true));
    const flame = { src: 'fire.webp', rect: [100, 200, 60, 80], origin: [130, 275], from: 0.04, grow: true };
    m.flames = [flame, { src: 'fire.webp', rect: [100, 200, 60, 80], from: 0.5 }];
    const good = run();
    assert.deepEqual(good.errors, []);
    assert.ok(!good.warnings.some((w: string) => w.includes('fire.webp')), 'used');
    const cases: [object, RegExp][] = [
      [{ src: 'none.webp' }, /flames\[0\]: render\/none\.webp is missing/],
      [{ rect: [900, 200, 60, 80], origin: undefined }, /flames\[0\]: its rect must lie inside the room/],
      [{ rect: [100, 200, 60, 60], origin: undefined }, /flames\[0\]: .*not the shape of its rect/],
      [{ from: 4 }, /flames\[0\]: from must be a number from 0 to 1/],
      [{ from: undefined }, /flames\[0\]: from must be/],
      [{ origin: [30, 75] }, /flames\[0\]: origin 30 75 must lie in its rect/],
      [{ origin: [130] }, /flames\[0\]: origin must be \[x, y\]/],
      [{ grow: 'yes' }, /flames\[0\]: grow must be true or false/],
      [{ form: 0.5 }, /flames\[0\]: unknown field "form"/],
    ];
    for (const [change, re] of cases) {
      m.flames = [{ ...flame, ...change }];
      fails(re);
    }
    m.flames = flame;
    fails(/flames: must be a list/);
    m.flames = [flame];
    put('fire.webp', webp(120, 160, false));
    fails(/flames\[0\]: render\/fire\.webp must have an alpha channel/);
  });

  it('low resolution is a warning', () => {
    for (const f of ['a.webp', 'b.webp']) put(f, webp(630, 964, false));
    const r = run();
    assert.deepEqual(r.errors, []);
    assert.ok(r.warnings.some((w) => /room\.off: .* only 1\.00 px per room unit/.test(w)));
  });
  it('more than 1.5 MB together', () => {
    put('a.webp', webp(1260, 1928, false, 1_600_000));
    fails(/MB together \(max 1\.5\)$/);
  });
  it('a cut off file', () => {
    put('a.webp', webp(1260, 1928, false, 5000).subarray(0, 4000));
    fails(/^room\.off: render\/a\.webp is not a whole WebP image$/);
  });
  it('a thing without alpha is only a warning (it may fill its image)', () => {
    const first = layout.items.find((i: { last?: boolean }) => !i.last);
    put(`${first.id}.webp`, webp(first.width * 2, first.height * 2, false));
    const r = run();
    assert.deepEqual(r.errors, []);
    assert.ok(r.warnings.some((w) => w.startsWith(`items.${first.id}.upright:`) && w.includes('no alpha channel')));
    m.items[first.id].shadow = m.items[first.id].upright;
    fails(/\.shadow: .* must have an alpha channel/);
  });
  it('a path outside render/', () => {
    m.room.off = '../thumb.webp';
    fails(/^room\.off: .* must be the path of a \.webp file inside render\/$/);
  });
  it('an own layout with other items, their labels and start card items', () => {
    const thumb = JSON.parse(readFileSync(path.join(DIR, id, 'scene.json'), 'utf8')).startThumbs[0];
    const own = structuredClone(layout);
    const item = own.items.find((i: { id: string }) => i.id === thumb);
    item.id = 'new-thing';
    writeFileSync(path.join(render, 'targets.json'), JSON.stringify(own));
    m.layout = 'targets.json';
    m.items['new-thing'] = m.items[thumb];
    delete m.items[thumb];
    const { errors } = run();
    assert.equal(errors.length, 2, errors.join('\n'));
    assert.match(errors[0], /^labels: new-thing has no label/);
    assert.match(errors[1], new RegExp(`^startThumbs: "${thumb}" is not an item`));
    m.labels = { 'new-thing': 'New thing' };
    m.startThumbs = ['new-thing'];
    const r = run();
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.things, thingsOf(id));
    own.items.find((i: { last?: boolean }) => i.last).last = false;
    writeFileSync(path.join(render, 'targets.json'), JSON.stringify(own));
    assert.ok(run().errors.some((e) => /exactly one item must be "last"/.test(e)));
  });

  it('own texts and glow, checked', () => {
    Object.assign(m, { defaultGreeting: 'x'.repeat(200), presentPlace: 'next to the sofa', roomLabel: 'A room.', basketWord: 'bin', glow: { x: 0, y: 844 } });
    assert.deepEqual(run().errors, []);
    const good = structuredClone(m);
    const cases: [object, RegExp][] = [
      [{ defaultGreeting: 'x'.repeat(201) }, /^defaultGreeting: 201 characters, at most 200$/],
      [{ defaultGreeting: 'Two\nlines' }, /^defaultGreeting: must be one line/],
      [{ presentPlace: ' ' }, /^presentPlace: must be a text/],
      [{ roomLabel: 7 }, /^roomLabel: must be a text/],
      [{ basketWord: 'a very long basket word' }, /^basketWord: 23 characters, at most 16$/],
      [{ glow: { x: 391, y: 10 } }, /^glow: 391 10 must lie in the room/],
      [{ glow: { x: 10 } }, /^glow: must be/],
      [{ glow: [10, 10] }, /^glow: must be/],
      [{ startThumbs: [] }, /^startThumbs: must name at least one/],
    ];
    for (const [change, re] of cases) {
      m = { ...structuredClone(good), ...change };
      fails(re);
    }
  });

  it('allows the start card texts the length the admin allows', () => {
    assert.equal(TEXTS.defaultGreeting, GREETING_MAX_LENGTH);
    assert.equal(TEXTS.cardTitle, CARD_TITLE_MAX_LENGTH);
    assert.equal(TEXTS.cardEyebrow, CARD_EYEBROW_MAX_LENGTH);
  });

  it('an own layout keeps the size of the present', () => {
    const own = structuredClone(layout);
    own.items.find((i: { last?: boolean }) => i.last).width = 76;
    writeFileSync(path.join(render, 'targets.json'), JSON.stringify(own));
    m.layout = 'targets.json';
    fails(/^layout: gift-final is 76 x 64, it must stay 72 x 64/);
  });

  it("the admin's hint has the standard greeting of the live version", () => {
    const live = (on: boolean) => Object.fromEntries(SCENES.map((s) => [s.id, on])) as Record<SceneId, boolean>;
    const flat = JSON.parse(readFileSync(path.join(DIR, id, 'scene.json'), 'utf8')).defaultGreeting;
    m.defaultGreeting = 'Another room.';
    run();
    assert.equal(standardTexts(id, false, live(false), scenes).defaultGreeting, flat);
    assert.equal(standardTexts(id, false, live(true), scenes).defaultGreeting, 'Another room.');
    Object.assign(m, { cardTitle: 'Hi {name}!', cardEyebrow: 'A card for you' });
    run();
    assert.equal(standardTexts(id, false, live(false), scenes).cardTitle, undefined);
    assert.deepEqual(standardTexts(id, false, live(true), scenes), { defaultGreeting: 'Another room.', cardTitle: 'Hi {name}!', cardEyebrow: 'A card for you' });
    assert.equal(standardTexts(id, false, live(true), path.join(scenes, 'nowhere')).defaultGreeting, '');
    delete m.defaultGreeting;
    run();
    assert.equal(standardTexts(id, false, live(true), scenes).defaultGreeting, flat);
  });
});
