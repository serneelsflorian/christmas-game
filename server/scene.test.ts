// Run with `npm test`. F11: scenes per recipient. The scene list and every scene's files, the
// store (old files load unchanged, a scene is written only when set, unknown ids refused), and
// against a real server process: the level API, the admin picker and its thumbnails.

import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CARD_SCENES, type CardSceneId, DEFAULT_SCENE, RACE_ONLY_SCENES, RENDERED_LIVE, SCENES, thingsOf } from '../src/sceneList.ts';
import { itemIdsFor, type SceneLayout } from '../src/rules.ts';
import { difficultyLabel } from './html.ts';
import { sceneThumb } from './sceneThumb.ts';
import { levelOf, RecipientStore, sceneOf, validateScene, ValidationError, type Recipient } from './store.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCENES_DIR = path.join(ROOT, 'design', 'scenes');
const TOKEN = 'q8KxZ0vR3mTfLw9JpYc2aA';
const OTHER = 'Zm9vYmFyYmF6cXV4MTIzNA';

describe('scene folders (design/scenes/<id>/)', () => {
  const folders = readdirSync(SCENES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  it('has exactly one folder per listed scene, and one registry entry per scene of a card', () => {
    assert.deepEqual(folders, SCENES.map((s) => s.id).sort());
    const registry = readFileSync(path.join(ROOT, 'src', 'scenes.ts'), 'utf8');
    for (const { id } of CARD_SCENES) assert.match(registry, new RegExp(`'${id}': \\{\\n    id: '${id}',`), id);
  });

  it('keeps a room for the race only out of the first load of a card (F26)', () => {
    const eager = ['src/scenes.ts', 'src/render/registry.ts'].map((f) => readFileSync(path.join(ROOT, f), 'utf8'));
    const lazy = readFileSync(path.join(ROOT, 'src', 'race', 'room.ts'), 'utf8');
    for (const id of RACE_ONLY_SCENES) {
      assert.equal(eager[0].split(`'!../design/scenes/${id}/**'`).length - 1, eager[0].split('import.meta.glob(').length - 1, 'src/scenes.ts');
      assert.equal(eager[1].split(`'!../../design/scenes/${id}/**'`).length - 1, eager[1].split('import.meta.glob(').length - 1, 'src/render/registry.ts');
      assert.ok(lazy.includes(`design/scenes/${id}/render/*.json`), 'src/race/room.ts');
    }
  });

  // a room for the race only has a rendered version and nothing else: check-layout below has its rules
  for (const { id } of CARD_SCENES) {
    it(`${id}: config, layout, art, labels, dropped items and thumbnail fit together`, () => {
      const dir = path.join(SCENES_DIR, id);
      const cfg = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
      assert.equal(cfg.id, id);
      const layout = JSON.parse(readFileSync(path.join(dir, cfg.layout), 'utf8')) as SceneLayout;
      for (const f of [cfg.room, cfg.roomLit]) assert.ok(existsSync(path.join(dir, f)), f);
      const art = (p: string) => path.join(dir, cfg.artRoot, p);
      const ids = layout.items.map((i) => i.id);
      const v2 = layout.version === 2;
      assert.equal(layout.items.filter((i) => i.last).length, 1, 'one last item (the big present)');
      for (const it of layout.items) {
        assert.ok(existsSync(art(it.art)), `${it.id} art`);
        // F12: ghosts are an easy-mode feature in a v2 layout (every easy item has one, no other item);
        // in a v1 layout every item has one.
        const wantsGhost = !v2 || !!it.modes?.includes('easy');
        if (wantsGhost) assert.ok(it.ghost && existsSync(art(it.ghost)), `${it.id} ghost`);
        else assert.equal(it.ghost, undefined, `${it.id} is not in easy and has no ghost`);
        assert.equal(typeof cfg.labels[it.id], 'string', `${it.id} label`);
      }
      assert.ok(existsSync(art(cfg.openArt)), 'openArt');
      for (const t of cfg.startThumbs) assert.ok(ids.includes(t), `startThumbs ${t}`);
      if (v2) {
        // The per-item modes decide; the front layer is found by layers.front, room and lit match scene.json.
        assert.ok(existsSync(art(layout.layers!.front)), 'layers.front');
        assert.equal(path.resolve(art(layout.layers!.room)), path.resolve(dir, cfg.room), 'layers.room');
        assert.equal(path.resolve(art(layout.layers!.lit)), path.resolve(dir, cfg.roomLit), 'layers.lit');
        for (const it of layout.items) {
          assert.ok(it.modes?.includes('normal') || it.modes?.includes('easy'), `${it.id} is in a mode`);
          if (it.last) assert.deepEqual([...it.modes!].sort(), ['easy', 'normal'], 'the big present is in every mode');
        }
      }
      for (const d of ['normal', 'easy']) {
        if (v2 && !cfg.dropped) continue; // v2 needs no "dropped" (check-layout compares one that is left)
        assert.ok(Array.isArray(cfg.dropped[d]), `dropped.${d}`);
        for (const x of cfg.dropped[d]) {
          assert.ok(ids.includes(x), `dropped.${d} ${x}`);
          assert.notEqual(layout.items.find((i) => i.id === x)?.last, true, `dropped.${d} ${x} is the big present`);
        }
      }
      for (const k of ['roomLabel', 'defaultGreeting', 'presentPlace']) assert.ok(typeof cfg[k] === 'string' && cfg[k].trim(), k);
      const thumb = readFileSync(path.join(dir, 'thumb.svg'), 'utf8');
      assert.match(thumb, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
      assert.doesNotMatch(thumb, /<script|on[a-z]+=|href="(?!#)/i, 'no script, handlers or outside links');
    });
  }

  it('imports in the game registry exactly the layout and room art each scene.json names (one source for game and thumbnail)', () => {
    const registry = readFileSync(path.join(ROOT, 'src', 'scenes.ts'), 'utf8');
    const imports = new Set([...registry.matchAll(/^import \w+ from '(\.\.\/design\/[^']+)';$/gm)].map((m) => m[1]));
    const fromSrc = (p: string) => path.relative(path.join(ROOT, 'src'), p).split(path.sep).join('/');
    const expected = new Set<string>();
    for (const { id } of CARD_SCENES) {
      const dir = path.join(SCENES_DIR, id);
      const cfg = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
      expected.add(fromSrc(path.join(dir, 'scene.json')));
      expected.add(fromSrc(path.join(dir, cfg.layout)));
      expected.add(`${fromSrc(path.join(dir, cfg.room))}?raw`);
      expected.add(`${fromSrc(path.join(dir, cfg.roomLit))}?raw`);
      // F12/F13: a version 2 layout also needs its front furniture layer, imported by the path layers.front names
      const layout = JSON.parse(readFileSync(path.join(dir, cfg.layout), 'utf8')) as SceneLayout;
      if (layout.version === 2) expected.add(`${fromSrc(path.join(dir, cfg.artRoot, layout.layers!.front))}?raw`);
    }
    assert.deepEqual([...imports].sort(), [...expected].sort());
  });

  it('lists the number of things per difficulty that each layout really has, and labels them', () => {
    for (const sc of SCENES) {
      const dir = path.join(SCENES_DIR, sc.id);
      const cfg = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
      const layout = JSON.parse(readFileSync(path.join(dir, cfg.layout), 'utf8')) as SceneLayout;
      for (const d of ['normal', 'easy'] as const) {
        // the game's own item list (src/rules.ts): v2 per-item modes, v1 items minus scene.json dropped
        assert.equal(sc.things[d], itemIdsFor(layout, cfg.dropped, d).length, `${sc.id} ${d}`);
      }
    }
    // With one item count across all scenes the label shows it (F12: normal 24 things, about 3 minutes).
    // A live rendered scene with another count (V1, RENDERED_THINGS) drops the number from the label.
    const same = (d: 'normal' | 'easy') => new Set(CARD_SCENES.map((sc) => thingsOf(sc.id)[d])).size === 1;
    assert.equal(difficultyLabel('normal'), same('normal') ? 'Normal (24 things, about 3 min)' : 'Normal (about 3 min)');
    assert.equal(difficultyLabel('easy'), same('easy') ? 'Easy (8 things)' : 'Easy (fewer things)');
  });

  it('keeps the living room on its original files (the rendering does not change)', () => {
    const cfg = JSON.parse(readFileSync(path.join(SCENES_DIR, 'living-room', 'scene.json'), 'utf8'));
    assert.equal(path.join(SCENES_DIR, 'living-room', cfg.layout), path.join(ROOT, 'design', 'targets.json'));
    assert.equal(path.join(SCENES_DIR, 'living-room', cfg.room), path.join(ROOT, 'design', 'assets', 'room.svg'));
    // F12: the layout's modes decide. Easy is exactly the v1 easy set (the 8 items easy players had before);
    // normal is every item of the layout (24, the 4 decoys and the present included).
    const layout = JSON.parse(readFileSync(path.join(ROOT, 'design', 'targets.json'), 'utf8')) as SceneLayout;
    assert.equal(layout.version, 2);
    assert.equal(cfg.dropped, undefined, 'no dropped: the build reads modes');
    assert.deepEqual(itemIdsFor(layout, cfg.dropped, 'easy').sort(), ['bauble-gold', 'bauble-red', 'book-green', 'book-red', 'gift-final', 'gift-small', 'mug-cocoa', 'stocking-red']);
    assert.deepEqual(itemIdsFor(layout, cfg.dropped, 'normal'), layout.items.map((i) => i.id));
    assert.equal(layout.items.filter((i) => i.decoy).length, 4);
  });

  it('passes check-layout for every scene (design/tools/check-layout.mjs, no argument = all scenes)', () => {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'design', 'tools', 'check-layout.mjs')], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    for (const { id } of SCENES) assert.match(r.stdout, new RegExp(`check-layout ${id}: ok \\(v2, `), id);
  });

  it('has the kitchen as scene 2 (F13): 24 things in normal, the v1 eight-sized easy set, cropped thumbnail', () => {
    assert.deepEqual(SCENES[1], { id: 'kitchen', name: 'Christmas kitchen', things: { normal: 24, easy: 8 } });
    const dir = path.join(SCENES_DIR, 'kitchen');
    const layout = JSON.parse(readFileSync(path.join(dir, 'targets.json'), 'utf8')) as SceneLayout;
    assert.equal(layout.version, 2);
    // easy keeps generous radii (PR 36): every easy item has easy.snapRadius, never below its normal radius
    for (const it of layout.items.filter((i) => i.modes?.includes('easy'))) {
      assert.ok(typeof it.easy?.snapRadius === 'number' && it.easy.snapRadius >= it.snapRadius, `${it.id} easy.snapRadius`);
    }
    assert.match(readFileSync(path.join(dir, 'thumb.svg'), 'utf8'), /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 84 390 580" width="128" height="190">/);
  });

  it('has the attic as scene 3 (F13): 24 things in normal, 8 in easy, the designer\'s calls kept, cropped thumbnail', () => {
    assert.deepEqual(SCENES[2], { id: 'attic', name: 'Christmas attic', things: { normal: 24, easy: 8 } });
    const dir = path.join(SCENES_DIR, 'attic');
    const layout = JSON.parse(readFileSync(path.join(dir, 'targets.json'), 'utf8')) as SceneLayout;
    const cfg = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
    assert.equal(layout.version, 2);
    assert.equal(layout.layers?.front, 'room-front.svg');
    for (const it of layout.items.filter((i) => i.modes?.includes('easy'))) {
      assert.ok(typeof it.easy?.snapRadius === 'number' && it.easy.snapRadius >= it.snapRadius, `${it.id} easy.snapRadius`);
    }
    // the designer's two calls (PR 39): the present sits on the trunk lid, the label names the nutcracker
    assert.equal(layout.items.find((i) => i.id === 'gift-final')?.target.spot, 'trunk-lid');
    assert.equal(cfg.labels.nutcracker, 'de notenkraker');
    assert.equal(layout.items.filter((i) => i.decoy).length, 4);
    assert.match(readFileSync(path.join(dir, 'thumb.svg'), 'utf8'), /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 96 390 580" width="128" height="190">/);
  });

  it('has the porch as scene 4 (F13): 24 things in normal, 8 in easy, the designer\'s calls kept, cropped thumbnail', () => {
    assert.deepEqual(SCENES[3], { id: 'porch', name: 'Snowy porch', things: { normal: 24, easy: 8 } });
    const dir = path.join(SCENES_DIR, 'porch');
    const layout = JSON.parse(readFileSync(path.join(dir, 'targets.json'), 'utf8')) as SceneLayout;
    const cfg = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
    assert.equal(layout.version, 2);
    assert.equal(layout.layers?.front, 'room-front.svg');
    for (const it of layout.items.filter((i) => i.modes?.includes('easy'))) {
      assert.ok(typeof it.easy?.snapRadius === 'number' && it.easy.snapRadius >= it.snapRadius, `${it.id} easy.snapRadius`);
    }
    // F13 tester (PR 44): the carrot, the smallest easy drop, gets 32 instead of its floor 24 (still short of the top hat's spot)
    assert.equal(layout.items.find((i) => i.id === 'carrot')?.easy?.snapRadius, 32);
    // the designer's calls (PR 43): the present on the doormat, the shovel's snap covers its whole length, the
    // lantern lights its glow group, the finale glow on the fanlight, the welly labels name their pattern
    assert.equal(layout.items.find((i) => i.id === 'gift-final')?.target.spot, 'doormat');
    assert.equal(layout.items.find((i) => i.id === 'shovel')?.snapRadius, 56);
    assert.equal(layout.items.find((i) => i.id === 'lantern')?.target.lit, 'lit-lantern');
    assert.match(readFileSync(path.join(dir, 'room-lit.svg'), 'utf8'), /<g id="lit-lantern">/);
    assert.deepEqual([cfg.glow.x, cfg.glow.y], [195, 190]);
    assert.deepEqual([cfg.labels['welly-big'], cfg.labels['welly-mid'], cfg.labels['welly-small']], ['de groene laarzen met druppels', 'de blauwe laarzen met zigzag', 'de rode laarsjes met blokjes']);
    assert.equal(layout.items.filter((i) => i.decoy).length, 4);
    assert.match(readFileSync(path.join(dir, 'thumb.svg'), 'utf8'), /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 100 390 580" width="128" height="190">/);
  });

  it('has the kids\' bedroom as scene 5 (F13): 24 things in normal, 8 in easy, the designer\'s calls kept, cropped thumbnail', () => {
    assert.deepEqual(SCENES[4], { id: 'bedroom', name: "Kids' bedroom", things: { normal: 24, easy: 8 } });
    const dir = path.join(SCENES_DIR, 'bedroom');
    const layout = JSON.parse(readFileSync(path.join(dir, 'targets.json'), 'utf8')) as SceneLayout;
    const cfg = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
    assert.equal(layout.version, 2);
    assert.equal(layout.layers?.front, 'room-front.svg');
    for (const it of layout.items.filter((i) => i.modes?.includes('easy'))) {
      assert.ok(typeof it.easy?.snapRadius === 'number' && it.easy.snapRadius >= it.snapRadius, `${it.id} easy.snapRadius`);
    }
    // the designer's calls (PR 45, docs/design/scenes/bedroom.md): the present on its plain rug at the foot of the bed,
    // the dressing gown's snap covers its length, the nightlight lights its glow group, the finale glow on the little
    // tree in the window, the toast rule (no target top above room y 142), the room label and the greeting
    assert.equal(layout.items.find((i) => i.id === 'gift-final')?.target.spot, 'gift-rug');
    assert.equal(layout.items.find((i) => i.id === 'gown')?.snapRadius, 40);
    assert.equal(layout.items.find((i) => i.id === 'nightlight')?.target.lit, 'lit-nightlight');
    assert.match(readFileSync(path.join(dir, 'room-lit.svg'), 'utf8'), /<g id="lit-nightlight">/);
    assert.deepEqual([cfg.glow.x, cfg.glow.y], [195, 240]);
    for (const it of layout.items) if (!it.decoy) assert.ok(it.target.y >= 142, `${it.id}: target top below the toasts`);
    assert.equal(cfg.roomLabel, 'Een gezellige kinderkamer op kerstavond. Zet alles terug waar het hoort.');
    assert.match(cfg.defaultGreeting, /aan het voeteneinde van het bed\.$/);
    assert.deepEqual([cfg.labels['orn-cone'], cfg.labels['orn-bird'], cfg.labels['orn-bell']], ['de besneeuwde dennenappel', 'het rode vogeltje', 'het gouden belletje']);
    assert.deepEqual(layout.items.filter((i) => i.decoy).map((i) => i.id).sort(), ['balloon', 'crayon', 'paper-ball', 'wrapper']);
    assert.match(readFileSync(path.join(dir, 'thumb.svg'), 'utf8'), /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 96 390 579" width="128" height="190">/);
  });

  it('has the christmas office as scene 6 (F20): 24 things in normal, 8 in easy, the designer\'s calls kept, cropped thumbnail', () => {
    assert.deepEqual(SCENES[5], { id: 'office', name: 'Christmas office', things: { normal: 24, easy: 8 } });
    const dir = path.join(SCENES_DIR, 'office');
    const layout = JSON.parse(readFileSync(path.join(dir, 'targets.json'), 'utf8')) as SceneLayout;
    const cfg = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
    assert.equal(layout.version, 2);
    assert.equal(layout.layers?.front, 'room-front.svg');
    for (const it of layout.items.filter((i) => i.modes?.includes('easy'))) {
      assert.ok(typeof it.easy?.snapRadius === 'number' && it.easy.snapRadius >= it.snapRadius, `${it.id} easy.snapRadius`);
    }
    // the designer's calls (PR 61, docs/design/scenes/office.md): the present on its plain blue rug by the office tree,
    // the keyboard's snap covers its mat (review A19), the desk lamp lights its glow group, the finale glow on the tree,
    // the easy radii (santa hat 36, keyboard 34), the toast rule (no target top above room y 142), the copy
    assert.equal(layout.items.find((i) => i.id === 'gift-final')?.target.spot, 'gift-rug');
    assert.equal(layout.items.find((i) => i.id === 'keyboard')?.snapRadius, 34);
    assert.equal(layout.items.find((i) => i.id === 'desk-lamp')?.target.lit, 'lit-lamp');
    assert.match(readFileSync(path.join(dir, 'room-lit.svg'), 'utf8'), /<g id="lit-lamp">/);
    assert.deepEqual([cfg.glow.x, cfg.glow.y], [60, 400]);
    assert.deepEqual([layout.items.find((i) => i.id === 'santa-hat')?.easy?.snapRadius, layout.items.find((i) => i.id === 'keyboard')?.easy?.snapRadius], [36, 34]);
    for (const it of layout.items) if (!it.decoy) assert.ok(it.target.y >= 142, `${it.id}: target top below the toasts`);
    assert.equal(cfg.roomLabel, 'Een gezellig kantoor op de laatste werkdag voor kerst. Zet alles terug waar het hoort.');
    assert.equal(cfg.presentPlace, 'bij de kerstboom');
    // the flat office is only the fallback now: its start card says the same as the rendered one
    const render = JSON.parse(readFileSync(path.join(dir, 'render', 'render.json'), 'utf8'));
    for (const k of ['cardEyebrow', 'cardTitle', 'defaultGreeting']) assert.equal(cfg[k], render[k], k);
    assert.deepEqual([cfg.labels['mug-flake'], cfg.labels['mug-fir'], cfg.labels['mug-waves']], ['de blauwe mok met een sneeuwvlok', 'de oranje mok met een dennenboom', 'de grijze mok met golfjes']);
    assert.deepEqual(layout.items.filter((i) => i.decoy).map((i) => i.id).sort(), ['cracker', 'crisp-packet', 'dry-pen', 'memo-ball']);
    assert.match(readFileSync(path.join(dir, 'thumb.svg'), 'utf8'), /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 240 280 416" width="128" height="190">/);
  });

  it('keeps easy snap zones from reaching another easy spot, and apart within a group (F13 scenes)', () => {
    for (const sc of SCENES) {
      const dir = path.join(SCENES_DIR, sc.id);
      const cfg = JSON.parse(readFileSync(path.join(dir, 'scene.json'), 'utf8'));
      const layout = JSON.parse(readFileSync(path.join(dir, cfg.layout), 'utf8')) as SceneLayout;
      const ids = new Set(itemIdsFor(layout, cfg.dropped, 'easy'));
      const easy = layout.items.filter((i) => ids.has(i.id) && i.target.spot !== 'basket');
      const centre = (i: (typeof easy)[number]) => [i.target.x + i.target.width / 2, i.target.y + i.target.height / 2];
      const radius = (i: (typeof easy)[number]) => i.easy?.snapRadius ?? i.snapRadius;
      for (const a of easy) for (const b of easy) {
        if (a === b) continue;
        const [ax, ay] = centre(a);
        const [bx, by] = centre(b);
        const d = Math.hypot(ax - bx, ay - by);
        assert.ok(radius(a) < d, `${sc.id}: ${a.id}'s easy radius ${radius(a)} reaches ${b.id}'s spot (${d.toFixed(1)})`);
        // the living room keeps its v1 easy radii (PR 36), whose two baubles overlap; the generated scenes may not
        if (sc.id !== 'living-room' && a.group === b.group) assert.ok(radius(a) + radius(b) <= d, `${sc.id}: ${a.id}/${b.id} easy zones overlap`);
      }
    }
  });

  it('ships the scene list and the thumbnails in the runner image', () => {
    const docker = readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8');
    assert.match(docker, /^COPY src\/tokenFormat\.ts src\/levelConfig\.ts src\/sceneList\.ts src\/wishes\.ts \.\/src\/$/m);
    // V1: only the thumbnails and the texts (sceneTexts.ts), not the game's art or the images of rendered scenes (those are in dist/)
    assert.match(docker, /^RUN find design\/scenes -type f ! -name thumb\.svg ! -name scene\.json ! -path '\*\/render\/thumb\.webp' ! -path '\*\/render\/render\.json' -delete$/m);
    assert.match(docker, /^COPY --from=build \/app\/design\/scenes \.\/design\/scenes$/m);
  });
});

describe('scene field of a recipient (server/store.ts)', () => {
  const r: Recipient = { id: '0a1b2c3d', name: 'Anna', token: TOKEN, createdAt: '' };

  it('reads a missing, unknown or malformed scene as the living room', () => {
    assert.equal(DEFAULT_SCENE, 'living-room');
    for (const scene of [undefined, null, '', 'moon-base', 42, { id: 'living-room' }]) {
      assert.equal(sceneOf({ ...r, scene }), 'living-room', String(scene));
      assert.equal(levelOf({ ...r, scene }).scene, 'living-room', String(scene));
    }
    assert.equal(levelOf({ ...r, scene: 'living-room' }).scene, 'living-room');
  });

  it('accepts only listed scene ids', () => {
    assert.equal(validateScene('living-room'), 'living-room');
    for (const bad of ['', 'Living-Room', 'moon-base', '../living-room', 'living-room ']) {
      assert.throws(() => validateScene(bad), ValidationError, bad);
    }
  });

  describe('on disk', () => {
    let dir: string;
    const file = () => path.join(dir, 'recipients.json');
    // A recipients.json as written before F11: version 1, no scene keys.
    const OLD_FILE =
      JSON.stringify(
        { version: 1, recipients: [{ id: '0a1b2c3d', name: 'Anna', token: TOKEN, createdAt: '2026-12-20T10:00:00.000Z', difficulty: 'easy' }] },
        null,
        2,
      ) + '\n';

    before(() => {
      dir = mkdtempSync(path.join(tmpdir(), 'scene-store-'));
      writeFileSync(file(), OLD_FILE);
    });
    after(() => rmSync(dir, { recursive: true, force: true }));

    it('loads a pre-F11 file unchanged: no migration, no rewrite, the living room', async () => {
      const store = new RecipientStore(dir, 'https://card.example/play/');
      await store.init();
      assert.equal(readFileSync(file(), 'utf8'), OLD_FILE, 'the file is not touched');
      const anna = store.get('0a1b2c3d')!;
      assert.equal(anna.scene, undefined);
      assert.deepEqual(levelOf(anna), { name: 'Anna', greeting: '', difficulty: 'easy', scene: 'living-room', race: true });
    });

    it('writes the scene key only when one is set, and keeps version 1', async () => {
      const store = new RecipientStore(dir, 'https://card.example/play/');
      await store.init();
      await store.updateLevel('0a1b2c3d', { greeting: '', difficulty: 'easy', message: '', from: '' });
      let data = JSON.parse(readFileSync(file(), 'utf8'));
      assert.equal(data.version, 1);
      assert.equal('scene' in data.recipients[0], false, 'no scene in the form: none written');
      assert.equal(data.recipients[0].token, TOKEN);

      const plain = await store.add('Bram');
      assert.equal('scene' in plain, false);
      const picked = await store.add('Cas', 'living-room');
      assert.equal(picked.scene, 'living-room');
      await assert.rejects(store.add('Dirk', 'moon-base'), /Unknown scene/);
      await assert.rejects(store.updateLevel('0a1b2c3d', { greeting: '', difficulty: 'easy', message: '', from: '', scene: 'moon-base' }), /Unknown scene/);
      data = JSON.parse(readFileSync(file(), 'utf8'));
      assert.deepEqual(data.recipients.map((x: Recipient) => x.name), ['Anna', 'Bram', 'Cas'], 'a refused scene adds nobody');
      assert.equal('scene' in data.recipients[0], false, 'a refused scene changes nothing');
      assert.equal(data.recipients[2].scene, 'living-room');

      await store.updateLevel('0a1b2c3d', { greeting: '', difficulty: 'easy', message: '', from: '', scene: 'living-room' });
      // A later save without a scene (an older form, or an older build: it spreads the stored record) keeps it.
      await store.updateLevel('0a1b2c3d', { greeting: 'Hi', difficulty: 'normal', message: '', from: '' });
      data = JSON.parse(readFileSync(file(), 'utf8'));
      assert.equal(data.recipients[0].scene, 'living-room');
      assert.equal(data.recipients[0].greeting, 'Hi');
    });

    it('loads a file with a scene this build does not know, and plays the living room', async () => {
      const data = JSON.parse(readFileSync(file(), 'utf8'));
      data.recipients[1].scene = 'moon-base'; // written by a newer build, then rolled back
      writeFileSync(file(), JSON.stringify(data, null, 2) + '\n');
      const store = new RecipientStore(dir, 'https://card.example/play/');
      await store.init();
      assert.equal(levelOf(store.get(data.recipients[1].id)!).scene, 'living-room');
      await store.updateLevel(data.recipients[1].id, { greeting: '', difficulty: 'normal', message: '', from: '' });
      assert.equal(JSON.parse(readFileSync(file(), 'utf8')).recipients[1].scene, 'moon-base', 'kept until the admin picks one');
    });
  });
});

// ---------- against a real server ----------

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });

describe('scenes on a running server', () => {
  const PUBLIC = 'card.example';
  const password = 'test-password-for-scenes-1234';
  const ID = '0a1b2c3d';
  let child: ChildProcess;
  let base: string;
  let host: string;
  let dataDir: string;
  let cookie = '';
  let csrf = '';
  let ipCounter = 0;

  before(async () => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'scene-test-'));
    writeFileSync(
      path.join(dataDir, 'recipients.json'),
      JSON.stringify({
        version: 1,
        recipients: [
          { id: ID, name: 'Anna', token: TOKEN, createdAt: '2026-12-20T10:00:00.000Z' },
          { id: 'ffff0000', name: 'Bram', token: OTHER, createdAt: '2026-12-20T10:00:00.000Z', scene: 'moon-base' },
        ],
      }),
    );
    const port = await freePort();
    host = `127.0.0.1:${port}`;
    base = `http://${host}`;
    child = spawn(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', 'server/index.ts'], {
      cwd: ROOT,
      env: {
        PATH: process.env.PATH,
        ADMIN_PASSWORD: password,
        DATA_DIR: dataDir,
        PORT: String(port),
        HOST: '127.0.0.1',
        PUBLIC_BASE_URL: `https://${PUBLIC}/play/`,
        PUBLIC_HOST: PUBLIC,
        TRUST_PROXY: '1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    await new Promise<void>((resolve, reject) => {
      let out = '';
      child.stdout!.on('data', (d: Buffer) => {
        out += d;
        if (out.includes('listening')) resolve();
      });
      child.stderr!.on('data', (d: Buffer) => (out += d));
      child.on('exit', (code) => reject(new Error(`server exited ${code}: ${out}`)));
    });
    const login = await fetch(`${base}/admin/login`, {
      method: 'POST',
      redirect: 'manual',
      headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ password }),
    });
    assert.equal(login.status, 303);
    cookie = login.headers.get('set-cookie')!.split(';')[0];
    const index = await (await fetch(`${base}/admin`, { headers: { Cookie: cookie } })).text();
    csrf = /name="csrf" value="([^"]+)"/.exec(index)![1];
  });

  after(() => {
    child?.kill('SIGTERM');
    rmSync(dataDir, { recursive: true, force: true });
  });

  const raw = (method: string, p: string, headers: Record<string, string>, body?: string): Promise<{ status: number; headers: Record<string, unknown>; body: Buffer }> =>
    new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port: new URL(base).port, method, path: p, headers: { Host: host, ...headers } }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (d: Buffer) => chunks.push(d));
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body: Buffer.concat(chunks) }));
      });
      req.on('error', reject);
      req.end(body);
    });
  const level = async (token: string) => {
    const r = await raw('POST', '/play/api/level', { 'Content-Type': 'application/json', 'CF-Connecting-IP': `198.51.100.${++ipCounter}` }, JSON.stringify({ token }));
    return r.body.toString('utf8');
  };
  const adminForm = (p: string, fields: Record<string, string>) =>
    fetch(`${base}${p}`, {
      method: 'POST',
      redirect: 'manual',
      headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields),
    });
  const recipientsFile = () => JSON.parse(readFileSync(path.join(dataDir, 'recipients.json'), 'utf8'));

  it('sends the scene in the level answer; unknown tokens still get exactly {"found":false}', async () => {
    assert.deepEqual(JSON.parse(await level(TOKEN)), { found: true, name: 'Anna', greeting: '', difficulty: 'normal', scene: 'living-room', race: true });
    assert.equal(JSON.parse(await level(OTHER)).scene, 'living-room', 'a stored id this build does not know');
    for (const t of ['AAAAAAAAAAAAAAAAAAAAAA', 'short', '']) assert.equal(await level(t), '{"found":false}');
  });

  it('shows a scene picker with thumbnails in the add form and on the edit page', async () => {
    for (const p of ['/admin', `/admin/recipients/${ID}`]) {
      const html = await (await fetch(`${base}${p}`, { headers: { Cookie: cookie } })).text();
      assert.match(html, /<legend>Scene<\/legend>/, p);
      // the picture follows the version that is live (V1: thumb.svg, or render/thumb.webp)
      const names: Record<CardSceneId, string> = {
        'living-room': 'Living room',
        'kitchen': 'Christmas kitchen',
        'attic': 'Christmas attic',
        'porch': 'Snowy porch',
        'bedroom': 'Kids&#39; bedroom', // its apostrophe escaped in the label
        'office': 'Christmas office',
      };
      for (const { id } of CARD_SCENES) {
        const option = `<label><input type="radio" name="scene" value="${id}"${id === 'living-room' ? ' checked' : ''}> <img src="${sceneThumb(id).href}" alt="" width="64"> <span>${names[id]}</span></label>`;
        assert.ok(html.replace(/\s+/g, ' ').includes(option), `${p}: ${id}`);
      }
      assert.equal(html.match(/name="scene" value="/g)?.length, 6, `${p}: six scenes`);
      assert.match(html, /\.scenes img \{ display: block; width: 64px; height: auto;/, p);
    }
    const index = await (await fetch(`${base}/admin`, { headers: { Cookie: cookie } })).text();
    assert.match(index, /Living room · normal · no message · no photo/);
  });

  it('serves the thumbnails behind the login, only for listed scenes', async () => {
    for (const { id } of CARD_SCENES) {
      const { href, file, type } = sceneThumb(id);
      const res = await fetch(`${base}${href}`, { headers: { Cookie: cookie } });
      assert.equal(res.status, 200, id);
      assert.equal(res.headers.get('content-type'), type, id);
      assert.match(res.headers.get('content-security-policy') ?? '', /^default-src 'none'/);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.deepEqual(Buffer.from(await res.arrayBuffer()), readFileSync(path.join(SCENES_DIR, file)), id);
      assert.equal((await fetch(`${base}${href}`)).status, 401, `${id}: needs the login`);
    }
    for (const p of ['/admin/scenes/moon-base.svg', '/admin/scenes/README.svg', '/admin/scenes/living-room.svg/', '/admin/scenes/living-room%2fscene.json', '/admin/scenes/..%2fliving-room.svg']) {
      assert.equal((await fetch(`${base}${p}`, { headers: { Cookie: cookie } })).status, 404, p);
    }
  });

  it('has no .webp picture for a scene whose rendered version is not live (V1)', async () => {
    for (const { id } of SCENES) {
      if (RENDERED_LIVE[id]) continue;
      assert.equal((await fetch(`${base}/admin/scenes/${id}.webp`, { headers: { Cookie: cookie } })).status, 404, id);
      assert.equal((await fetch(`${base}/admin/scenes/${id}.webp`)).status, 401, id);
    }
  });

  it('does not expose the thumbnails on the public name', async () => {
    for (const p of ['/admin/scenes/living-room.svg', '/play/../admin/scenes/living-room.svg', '/design/scenes/living-room/thumb.svg', '/play/design/scenes/living-room/thumb.svg']) {
      const r = await raw('GET', p, { Host: PUBLIC, Cookie: cookie });
      assert.equal(r.status, 404, p);
      assert.doesNotMatch(r.body.toString('utf8'), /<svg/, p);
    }
  });

  it('adds a recipient with the picked scene and refuses an unknown one', async () => {
    const ok = await adminForm('/admin/recipients', { csrf, name: 'Cas', scene: 'living-room' });
    assert.equal(ok.status, 303);
    const cas = recipientsFile().recipients.find((r: Recipient) => r.name === 'Cas');
    assert.equal(cas.scene, 'living-room');

    const plain = await adminForm('/admin/recipients', { csrf, name: 'Dirk' });
    assert.equal(plain.status, 303);
    assert.equal('scene' in recipientsFile().recipients.find((r: Recipient) => r.name === 'Dirk'), false, 'no scene in the form: none stored');

    const bad = await adminForm('/admin/recipients', { csrf, name: 'Eva <3', scene: 'moon-base' });
    assert.equal(bad.status, 400);
    const html = await bad.text();
    assert.match(html, /Unknown scene/);
    assert.match(html, /value="Eva &lt;3"/, 'the name is shown again, escaped');
    assert.equal(recipientsFile().recipients.some((r: Recipient) => r.name === 'Eva <3'), false);
  });

  it('saves the scene from the edit page, refuses an unknown one, and the game sees it', async () => {
    const fields = { csrf, greeting: '', difficulty: 'normal', message: '', from: '' };
    const bad = await adminForm(`/admin/recipients/${ID}`, { ...fields, greeting: 'Changed', scene: '../living-room' });
    assert.equal(bad.status, 400);
    assert.match(await bad.text(), /Unknown scene/);
    const before = recipientsFile().recipients[0];
    assert.equal('scene' in before, false);
    assert.equal(before.greeting, undefined, 'nothing was saved');

    const ok = await adminForm(`/admin/recipients/${ID}`, { ...fields, scene: 'living-room' });
    assert.equal(ok.status, 303);
    const anna = recipientsFile().recipients[0];
    assert.equal(anna.scene, 'living-room');
    assert.equal(anna.token, TOKEN, 'the token never changes');
    assert.equal(JSON.parse(await level(TOKEN)).scene, 'living-room');
    assert.equal(recipientsFile().version, 1);

    // F13: set to the kitchen, the level API answers scene "kitchen"; back to the living room after
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, difficulty: 'easy', scene: 'kitchen' })).status, 303);
    assert.equal(recipientsFile().recipients[0].scene, 'kitchen');
    assert.deepEqual(JSON.parse(await level(TOKEN)), { found: true, name: 'Anna', greeting: '', difficulty: 'easy', scene: 'kitchen', race: true });
    const edit = await (await fetch(`${base}/admin/recipients/${ID}`, { headers: { Cookie: cookie } })).text();
    assert.match(edit, /name="scene" value="kitchen" checked/);
    // F13: and the attic
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, scene: 'attic' })).status, 303);
    assert.equal(recipientsFile().recipients[0].scene, 'attic');
    assert.equal(JSON.parse(await level(TOKEN)).scene, 'attic');
    // F13: and the porch
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, scene: 'porch' })).status, 303);
    assert.equal(recipientsFile().recipients[0].scene, 'porch');
    assert.equal(JSON.parse(await level(TOKEN)).scene, 'porch');
    // F13: and the kids' bedroom; the recipient list names it with its apostrophe escaped
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, scene: 'bedroom' })).status, 303);
    assert.equal(recipientsFile().recipients[0].scene, 'bedroom');
    assert.equal(JSON.parse(await level(TOKEN)).scene, 'bedroom');
    assert.match(await (await fetch(`${base}/admin`, { headers: { Cookie: cookie } })).text(), /<small>Kids&#39; bedroom · normal · /);
    // F20: and the christmas office
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, scene: 'office' })).status, 303);
    assert.equal(recipientsFile().recipients[0].scene, 'office');
    assert.equal(JSON.parse(await level(TOKEN)).scene, 'office');
    assert.match(await (await fetch(`${base}/admin`, { headers: { Cookie: cookie } })).text(), /<small>Christmas office · normal · /);
    assert.equal((await adminForm(`/admin/recipients/${ID}`, { ...fields, scene: 'living-room' })).status, 303);
    assert.equal(JSON.parse(await level(TOKEN)).scene, 'living-room');
  });

  it('keeps a stored scene this build does not know when the edit form is saved without touching the picker', async () => {
    const page = await (await fetch(`${base}/admin/recipients/ffff0000`, { headers: { Cookie: cookie } })).text();
    assert.doesNotMatch(page, /name="scene" value="[^"]*" checked/, 'no scene radio is checked');
    // The note is inside the scene picker fieldset, right under its legend.
    assert.match(page, /<fieldset>\s*<legend>Scene<\/legend>\s*<p class="hint">Scene not available in this version, saving keeps it\.<\/p>\s*<div class="scenes">/);
    // What a browser submits for this page: the text fields and the checked difficulty, no scene radio.
    const fields: Record<string, string> = { csrf, greeting: 'Hi Bram', message: '', from: '' };
    fields.difficulty = /name="difficulty" value="([^"]+)" checked/.exec(page)![1];
    const res = await adminForm('/admin/recipients/ffff0000', fields);
    assert.equal(res.status, 303);
    const bram = recipientsFile().recipients.find((r: Recipient) => r.id === 'ffff0000');
    assert.equal(bram.scene, 'moon-base', 'kept');
    assert.equal(bram.greeting, 'Hi Bram', 'the rest was saved');
    assert.equal(JSON.parse(await level(OTHER)).scene, 'living-room');
    // Picking a scene replaces it.
    assert.equal((await adminForm('/admin/recipients/ffff0000', { ...fields, scene: 'living-room' })).status, 303);
    assert.equal(recipientsFile().recipients.find((r: Recipient) => r.id === 'ffff0000').scene, 'living-room');
    assert.doesNotMatch(await (await fetch(`${base}/admin/recipients/ffff0000`, { headers: { Cookie: cookie } })).text(), /Scene not available/);
  });
});
