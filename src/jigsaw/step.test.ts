// F14: the jigsaw step at F7's gate, under node (no DOM): a jigsaw photo that is not ready at the
// gate, or failed, is skipped silently (no interlude, the present opens at once) and never waited
// for (docs/design/jigsaw.md sections 3.1 and 8.1); reset() ("Play again") lets the next win ask again.
// The interlude itself (puzzle card, jigsaw, hand-over) runs in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JIGSAW_PLAY } from './config.ts';
import { createJigsawStep, type GateContext, type JigsawSource } from './step.ts';
import type { JigsawImage } from './view.ts';

const icons = { peek: '', piece: '', check: '', sparkle: '', lock: '' };
const ctx = {} as GateContext; // never touched on the skip paths
const source = (current: () => JigsawImage | null): JigsawSource => ({ load: async () => current(), current, dispose: () => {} });

test('the present is never held for the jigsaw photo', () => {
  assert.equal(JIGSAW_PLAY.loadWaitMs, 0);
});

test('no jigsaw photo (or it failed): no interlude, the present opens at once', () => {
  const step = createJigsawStep(source(() => null), { difficulty: 'normal', token: null, icons });
  assert.equal(step.interlude(ctx), null);
  assert.equal(step.interlude(ctx), null, 'and again on the next opening');
  assert.equal(step.toast('♪ Now playing: Jingle Bells', 2500), false, 'no jigsaw showing: the room gets the toast');
});

test('a photo that arrives after the gate is not used in this play; after "Play again" it is', () => {
  let image: JigsawImage | null = null;
  const step = createJigsawStep(source(() => image), { difficulty: 'easy', token: null, icons });
  assert.equal(step.interlude(ctx), null, 'still loading at the gate: skipped silently');
  image = { url: 'blob:x', width: 900, height: 1200, sourceShort: 900 };
  assert.equal(step.interlude(ctx), null, 'skipped for this play: reopening goes straight to the present');
  step.reset();
  assert.throws(() => step.interlude(ctx), 'after a restart the ready photo starts the jigsaw (it needs the DOM, absent here)');
  step.destroy();
});

test('the jigsaw photo has its own fetch timeout, longer than the present photo\'s 15 s', () => {
  assert.ok(JIGSAW_PLAY.fetchTimeoutMs > 15_000);
});
