// V1 (#72): which version of a scene shows, and which images a level needs (pure parts; the files themselves are
// checked in server/rendered.test.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelPlan, type ItemDef, type SceneLayout, type StartDef } from '../rules.ts';
import { RENDERED_LIVE, SCENES } from '../sceneList.ts';
import { flameOrigin, flameScale, imagesFor, looseImage, renderedConfig, shadowImage, type ItemArt, type RenderManifest } from './manifest.ts';
import { wantsNewUi, wantsRendered } from './look.ts';

const live = (on: boolean) => ({ ...RENDERED_LIVE, 'living-room': on });

test('a scene shows its rendered version when it is live, or for ?look=new', () => {
  for (const search of ['', '?coach', '?look', '?look=', '?look=old', '?look=NEW']) {
    assert.equal(wantsRendered('living-room', search, live(false)), false, search);
    assert.equal(wantsRendered('living-room', search, live(true)), true, search);
  }
  for (const search of ['?look=new', '?coach&look=new', '?look=new&coach=1']) assert.equal(wantsRendered('living-room', search, live(false)), true, search);
});

test('the new UI shows when it is live, or for ?look=new', () => {
  for (const search of ['', '?coach', '?look=old']) {
    assert.equal(wantsNewUi(search, false), false, search);
    assert.equal(wantsNewUi(search, true), true, search);
  }
  for (const search of ['?look=new', '?coach&look=new']) assert.equal(wantsNewUi(search, false), true, search);
});

test('every scene has a live flag', () => {
  assert.deepEqual(Object.keys(RENDERED_LIVE), SCENES.map((s) => s.id));
});

const img = (src: string) => ({ src, rect: [0, 0, 20, 30] as [number, number, number, number] });
const def = (id: string, o: Partial<ItemDef> = {}): ItemDef => ({
  id,
  group: 'g',
  key: id,
  art: '',
  width: 20,
  height: 30,
  target: { spot: id, x: 0, y: 0, width: 20, height: 30 },
  snapRadius: 30,
  start: { x: 0, y: 0, rotation: 90 },
  modes: ['normal'],
  ...o,
});
const play = (d: ItemDef, start: StartDef) => ({ def: d, key: d.id, start, snapRadius: 30, back: false });

test('the loose image fits the start: its rotation is baked in', () => {
  const d = def('a', { easy: { start: { x: 5, y: 5, rotation: 20 } } });
  const art: ItemArt = { upright: img('up'), loose: img('loose') };
  assert.equal(looseImage(art, play(d, d.start))?.src, 'loose');
  assert.equal(looseImage(art, play(d, d.easy!.start!)), null, 'another rotation: the upright image, turned');
  assert.equal(looseImage(art, play(d, { x: 5, y: 5, rotation: 90 }))?.src, 'loose', 'only the place differs');
  assert.equal(looseImage({ ...art, looseEasy: img('easy') }, play(d, d.easy!.start!))?.src, 'easy');
  assert.equal(looseImage({ ...art, looseEasy: img('easy') }, play(d, d.start))?.src, 'loose');
  assert.equal(looseImage({ upright: img('up') }, play(d, d.start)), null);
  assert.equal(shadowImage({ ...art, shadow: img('s') }, d)?.src, 's');
  assert.equal(shadowImage({ ...art, shadow: img('s') }, def('b', { decoy: true })), null, 'nothing in the basket');
});

test('a flame burns from its progress on, and grows to full size', () => {
  const candle = { from: 0.5 };
  assert.deepEqual([0, 0.49, 0.5, 1].map((p) => flameScale(candle, p)), [0, 0, 1, 1]);
  const fire = { from: 0.04, grow: true };
  assert.deepEqual([0, 0.039].map((p) => flameScale(fire, p)), [0, 0]);
  assert.equal(flameScale(fire, 0.04), 0.35);
  assert.ok(Math.abs(flameScale(fire, 0.52) - 0.675) < 1e-9, 'half way');
  assert.equal(flameScale(fire, 1), 1);
  assert.equal(flameScale({ from: 1, grow: true }, 1), 1, 'only in the tidy room: at full size');
  assert.equal(flameScale({ from: 0, grow: true }, 0), 0.35, 'burning from the start');
});

test('a flame grows from its foot', () => {
  assert.deepEqual(flameOrigin({ rect: [100, 200, 60, 80] }), [30, 80], 'bottom centre');
  assert.deepEqual(flameOrigin({ rect: [100, 200, 60, 80], origin: [120, 270] }), [20, 70]);
});

test('a level fetches exactly the images it shows', () => {
  const mode = { matching: 'key' as const, ghosts: 'never' as const, help: null };
  const layout: SceneLayout = {
    version: 2,
    viewBox: [0, 0, 390, 844],
    modes: { normal: mode, easy: { ...mode, matching: 'group', ghosts: 'always', otherItems: 'decor' } },
    items: [
      def('candle', { easy: { decor: true }, target: { spot: 'c', x: 0, y: 0, width: 20, height: 30, lit: 'flame' } }),
      def('ball', { decoy: true, key: 'basket' }),
      def('book', { ghost: 'g', modes: ['normal', 'easy'], easy: { start: { x: 0, y: 0, rotation: 10 } } }),
      def('gift', { ghost: 'g', modes: ['normal', 'easy'], last: true }),
    ],
    basket: { key: 'basket', x: 0, y: 0, width: 40, height: 40, slots: [{ x: 0, y: 0, width: 20, height: 20 }] },
  };
  const art = (id: string, extra: Partial<ItemArt> = {}): ItemArt => ({ upright: img(id), loose: img(`${id}-loose`), shadow: img(`${id}-shadow`), ...extra });
  const pair = (n: string) => ({ off: `${n}-off`, on: `${n}-on`, rect: [0, 0, 390, 844] as [number, number, number, number] });
  const m: RenderManifest = {
    room: pair('room'),
    front: pair('front'),
    edge: '#ffffff',
    lit: { flame: img('flame') },
    items: { candle: art('candle'), ball: art('ball'), book: art('book', { ghost: img('book-ghost') }), gift: art('gift', { open: img('gift-open'), ghost: img('gift') }) },
    thumb: 'thumb.webp',
  };
  const base = ['room-off', 'front-off', 'room-on', 'front-on'];
  assert.deepEqual(
    imagesFor({ ...m, flames: [{ ...img('fire'), from: 0.04 }, { ...img('candle-flame'), from: 0.5 }, { ...img('candle-flame'), from: 0.6 }] }, levelPlan(layout, undefined, 'normal')).slice(0, 6),
    [...base, 'fire', 'candle-flame'],
    'flames too, each file once',
  );
  const got = (d: 'normal' | 'easy') => imagesFor(m, levelPlan(layout, undefined, d));
  assert.deepEqual(got('normal').slice(0, 4), base, 'the room first');
  assert.deepEqual(
    got('normal').sort(),
    [...base, 'candle', 'candle-loose', 'candle-shadow', 'ball', 'ball-loose', 'book', 'book-loose', 'book-shadow', 'gift', 'gift-loose', 'gift-shadow', 'gift-open', 'flame'].sort(),
  );
  // easy: the candle is decor (no loose pose), no decoy, the book lies at another angle, ghosts
  assert.deepEqual(got('easy').sort(), [...base, 'candle', 'candle-shadow', 'book', 'book-shadow', 'book-ghost', 'gift', 'gift-loose', 'gift-shadow', 'gift-open', 'flame'].sort());
});

test('render.json replaces texts of scene.json, and leaves the flat ones for the fallback', () => {
  const flat = {
    id: 'office',
    roomLabel: 'flat room',
    defaultGreeting: 'flat greeting',
    presentPlace: 'by the tree',
    glow: { x: 1, y: 2 },
    startThumbs: ['a'],
    labels: { a: 'A', b: 'B' },
  };
  const before = structuredClone(flat);
  assert.deepEqual(renderedConfig(flat, {}), { ...flat, basketWord: undefined, cardTitle: undefined, cardEyebrow: undefined }, 'nothing of its own');
  const own = { roomLabel: 'r', defaultGreeting: 'g', cardTitle: 't', cardEyebrow: 'e', presentPlace: 'p', basketWord: 'bin', glow: { x: 3, y: 4 }, startThumbs: ['c'], labels: { b: 'B2', c: 'C' } };
  assert.deepEqual(renderedConfig(flat, own), { id: 'office', ...own, labels: { a: 'A', b: 'B2', c: 'C' } });
  assert.deepEqual(flat, before);
});
