// F17: the iOS audio session switch, with fake navigators.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUSIC_SESSION_TYPE, usePlaybackSession } from './session.ts';

test("asks for 'playback' (plays with the silent switch on), never 'ambient'", () => {
  assert.equal(MUSIC_SESSION_TYPE, 'playback');
  const nav = { audioSession: { type: 'auto' } };
  assert.equal(usePlaybackSession(nav), true);
  assert.equal(nav.audioSession.type, 'playback');
});

test('no audioSession API (older iOS, other browsers): nothing to set, no error', () => {
  assert.equal(usePlaybackSession({}), false);
  assert.equal(usePlaybackSession(undefined), false);
  assert.equal(usePlaybackSession(null), false);
});

test('a session that refuses the type (throws or keeps its own) reports false', () => {
  const throwing = {
    audioSession: {
      get type() {
        return 'auto';
      },
      set type(_v: string) {
        throw new Error('not allowed');
      },
    },
  };
  assert.equal(usePlaybackSession(throwing), false);
  const ignoring = {
    audioSession: {
      get type() {
        return 'auto';
      },
      set type(_v: string) {},
    },
  };
  assert.equal(usePlaybackSession(ignoring), false);
});

test("releasePlaybackSession: 'playback' back to 'auto'; any other type, no API or a throwing setter left alone", async () => {
  const { releasePlaybackSession } = await import('./session.ts');
  const nav = { audioSession: { type: 'playback' } };
  releasePlaybackSession(nav);
  assert.equal(nav.audioSession.type, 'auto');
  const other = { audioSession: { type: 'ambient' } };
  releasePlaybackSession(other);
  assert.equal(other.audioSession.type, 'ambient');
  releasePlaybackSession({});
  releasePlaybackSession(undefined);
  const throwing = {
    audioSession: {
      get type() {
        return 'playback';
      },
      set type(_v: string) {
        throw new Error('not allowed');
      },
    },
  };
  assert.doesNotThrow(() => releasePlaybackSession(throwing));
});
