// F14: the jigsaw step's waiting logic under node (no DOM): a jigsaw photo that is not there skips
// the step, a slow one is given JIGSAW_PLAY.loadWaitMs with a loading note, reset() cancels a wait.
// Only the paths that never build the SVG view are covered here; the view runs in the browser.
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { JIGSAW_PLAY, JIGSAW_TEXT } from './config.ts';
import { createJigsawStep, type JigsawSource } from './step.ts';
import type { JigsawImage } from './view.ts';
import type { Game } from '../game.ts';

/** A stand-in for the game root: records what is appended and what is still there. */
function fakeRoot() {
  const shown: { className: string; textContent: string; attrs: Record<string, string>; removed: boolean }[] = [];
  const root = {
    ownerDocument: {
      createElement: () => {
        const el = {
          className: '',
          textContent: '',
          attrs: {} as Record<string, string>,
          removed: false,
          setAttribute(k: string, v: string) {
            el.attrs[k] = v;
          },
          remove() {
            el.removed = true;
          },
        };
        return el;
      },
    },
    append: (el: (typeof shown)[number]) => shown.push(el),
  };
  return { root: root as unknown as HTMLElement, notes: () => shown.filter((e) => !e.removed), shown };
}

const game = { setInert: () => {} } as unknown as Game;
const source = (load: () => Promise<JigsawImage | null>): JigsawSource => ({ load, dispose: () => {} });
const never = () => new Promise<JigsawImage | null>(() => {});
/** Lets pending promise callbacks run. */
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
afterEach(() => mock.timers.reset());

test('no jigsaw image: the present opens at once, and from then on without waiting', async () => {
  const { root, shown } = fakeRoot();
  const step = createJigsawStep(root, game, source(async () => null), 'normal');
  let opened = 0;
  step.open(() => opened++);
  await flush();
  assert.equal(opened, 1);
  step.open(() => opened++);
  assert.equal(opened, 2, 'passed: synchronous');
  assert.ok(shown.every((e) => e.removed), 'the note is gone');
});

test('a photo still loading shows a status note; after loadWaitMs the step is skipped', async () => {
  const { root, notes } = fakeRoot();
  const step = createJigsawStep(root, game, source(never), 'easy');
  let opened = 0;
  step.open(() => opened++);
  step.open(() => opened++); // a second tap while waiting does nothing more
  assert.equal(notes().length, 1);
  assert.equal(notes()[0].className, 'loading-note');
  assert.equal(notes()[0].attrs.role, 'status');
  assert.equal(notes()[0].textContent, JIGSAW_TEXT.loading);
  mock.timers.tick(JIGSAW_PLAY.loadWaitMs - 1);
  await flush();
  assert.equal(opened, 0, 'still waiting');
  mock.timers.tick(1);
  await flush();
  assert.equal(opened, 1, 'skipped once, not twice');
  assert.equal(notes().length, 0);
});

test('reset() during the wait cancels it: nothing opens, and the next tap waits again', async () => {
  const { root, notes } = fakeRoot();
  const step = createJigsawStep(root, game, source(never), 'normal');
  let opened = 0;
  step.open(() => opened++);
  step.reset();
  assert.equal(notes().length, 0, 'the note goes with the reset');
  mock.timers.tick(JIGSAW_PLAY.loadWaitMs);
  await flush();
  assert.equal(opened, 0, 'the old wait does not open the present');
  step.open(() => opened++);
  assert.equal(notes().length, 1, 'a new wait');
  mock.timers.tick(JIGSAW_PLAY.loadWaitMs);
  await flush();
  assert.equal(opened, 1);
});

test('destroy() during the wait: nothing opens', async () => {
  const { root, notes } = fakeRoot();
  const step = createJigsawStep(root, game, source(never), 'normal');
  let opened = 0;
  step.open(() => opened++);
  step.destroy();
  mock.timers.tick(JIGSAW_PLAY.loadWaitMs);
  await flush();
  assert.equal(opened, 0);
  assert.equal(notes().length, 0);
});
