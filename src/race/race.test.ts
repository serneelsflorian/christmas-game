// F26 (#101): the parts of a race that need no page: the room's rules, what costs seconds, the present that was opened on
// this device, and a time that waits for a connection.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { createGuide } from '../guide/guide.ts';
import { centre, isWrongSpot, landing, levelPlan, spotsFor, type SceneLayout, type SpotState } from '../rules.ts';
import { isCardSceneId, SCENES } from '../sceneList.ts';
import type { KeyValueStore } from '../storage.ts';
import { createPresentMemory, PRESENT_PREFIX, raceOn } from './config.ts';
import { raceLayout } from './scene.ts';
import { afterRace, bestBefore, createScores, UNSENT_PREFIX, type Post } from './scores.ts';
import { resultLine } from './time.ts';

const TOKEN = 'q8KxZ0vR3mTfLw9JpYc2aA';
const json = (file: string): SceneLayout => JSON.parse(readFileSync(new URL(`../../design/${file}`, import.meta.url), 'utf8'));

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}
const blocked: KeyValueStore = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

describe('the switch', () => {
  it('?race shows it before it is live', () => {
    assert.equal(raceOn('', false), false);
    assert.equal(raceOn('?coach&look=new', false), false);
    for (const q of ['?race', '?look=new&race', '?race=1']) assert.equal(raceOn(q, false), true, q);
    assert.equal(raceOn('', true), true);
  });
});

describe('the room of the race', () => {
  for (const { id } of SCENES) {
    it(`${id}: 24 things in normal, the present one of them and free from the start`, () => {
      const own = (json(`scenes/${id}/render/render.json`) as { layout?: string }).layout; // a race is played in the rendered room
      const layout = json(own ? `scenes/${id}/render/${own}` : id === 'living-room' ? 'targets.json' : `scenes/${id}/targets.json`);
      const before = structuredClone(layout);
      const plan = levelPlan(raceLayout(layout), undefined, 'normal');
      assert.equal(layout.items.some((i) => i.last), isCardSceneId(id), 'only a card has a present');
      const card = levelPlan(layout, undefined, 'normal');
      assert.equal(plan.items.length, 24);
      assert.ok(plan.items.every((p) => !p.def.locked && !p.def.last && !p.def.lockBadge && !p.def.bubble));
      assert.deepEqual(plan.items.map((p) => [p.def.id, p.start, p.key, p.snapRadius]), card.items.map((p) => [p.def.id, p.start, p.key, p.snapRadius]));
      assert.equal(spotsFor(plan).reduce((n, s) => n + (s.slots?.length ?? 1), 0) >= 24, true, 'a place for each');
      assert.deepEqual([...plan.help!.order].sort(), plan.items.map((p) => p.def.id).sort(), 'a tip can name each of them');
      assert.deepEqual(layout, before, 'the card keeps its own layout');
    });
  }
});

describe('what costs seconds', () => {
  const plan = levelPlan(raceLayout(json('targets.json')), undefined, 'normal');
  const item = plan.items.find((p) => !p.def.decoy && plan.items.some((o) => o !== p && o.def.group === p.def.group && !o.def.decoy))!;
  const twin = plan.items.find((o) => o !== item && o.def.group === item.def.group && !o.def.decoy)!;
  const from = centre({ ...item.def, ...item.start, width: item.def.width, height: item.def.height });
  const drop = (at: { x: number; y: number }, spots = spotsFor(plan)) =>
    isWrongSpot(from, at, landing(plan.matching, { key: item.key, group: item.def.group, snapRadius: item.snapRadius }, at, spots), at, spots);

  it('a drop on the place of another thing, also of a look-alike and on the basket', () => {
    assert.equal(drop(centre(twin.def.target)), true);
    assert.equal(drop(centre(plan.basket!)), true);
  });
  it('not on its own place, not beside every place, not on one that is taken, and not a tap', () => {
    assert.equal(drop(centre(item.def.target)), false);
    assert.equal(drop({ x: 5, y: 5 }), false);
    const taken = spotsFor(plan).map((s) => (s.key === twin.key ? { ...s, filled: 1 } : s)).filter((s) => s.key === twin.key || s.key === item.key);
    assert.equal(drop(centre(twin.def.target), taken), false);
    const all = spotsFor(plan);
    assert.equal(isWrongSpot(from, { x: from.x + 10, y: from.y }, { spot: null, mark: all.find((s) => s.key === twin.key)! }, from, all), false);
  });
  it('a taken place is free on a small phone too, also with an empty one in the 44 px around it', () => {
    const shop = levelPlan(raceLayout(json('scenes/workshop/targets.json')), undefined, 'normal');
    const things = shop.items.filter((i) => !i.def.decoy);
    let near = 0;
    for (const scale of [1, 0.82, 0.67, 0.6]) {
      for (const it of things) {
        const ref = { key: it.key, group: it.def.group, snapRadius: it.snapRadius };
        for (const other of things.filter((o) => o !== it)) {
          const at = centre(other.def.target);
          const touch = { finger: at, min: 44 / scale };
          const wrong = (spots: SpotState[]) => {
            const land = landing(shop.matching, ref, at, spots, touch);
            return { land, wrong: isWrongSpot({ x: -99, y: -99 }, at, land, at, spots) };
          };
          const taken = wrong(spotsFor(shop).map((s) => (s.key === other.key ? { ...s, filled: 1 } : s)));
          if (taken.land.mark && !taken.land.spot) near++;
          assert.equal(taken.wrong, false, `${it.def.id} on ${other.def.id}, scale ${scale}`);
          const empty = wrong(spotsFor(shop));
          assert.equal(empty.wrong, !empty.land.spot, `${it.def.id} on the empty ${other.def.id}, scale ${scale}`);
        }
      }
    }
    assert.ok(near > 0, 'the case exists');
  });

  it('each tip that shows, the second level of the same thing too; not the bulb, the end of a tip or a tip that stays', () => {
    let shown = 0;
    const guide = createGuide({
      scheduler: { set: () => 0, clear: () => {} },
      nudgeMs: 1,
      stuckToast: true,
      twoLevels: true,
      order: () => ['a', 'b'],
      loose: () => true,
      present: () => null,
      slotFree: () => true,
      onNudge: () => {},
      onTip: (tip) => void (tip && shown++), // as GameOptions.race.onTip in src/game.ts
      onStuck: () => {},
    });
    guide.begin();
    guide.bulb(); // opens the bubble
    assert.equal(shown, 0);
    guide.giveTip();
    assert.equal(shown, 1, 'tip 1');
    guide.grab('a');
    guide.wrongDrop('a');
    assert.equal(shown, 1, 'the light stays');
    assert.equal(guide.bulb(), 'tip2');
    assert.equal(shown, 2, 'tip 2: the exact place');
    assert.equal(guide.bulb(), 'bubble');
    assert.equal(shown, 2, 'the bulb ends it');
    guide.giveTip();
    assert.equal(guide.tip?.level, 2);
    assert.equal(shown, 3, 'the same thing asked for again');
    guide.grab('b');
    guide.correctDrop('b');
    assert.equal(shown, 3);
  });
});

describe('"the present was opened on this device"', () => {
  it('per card, across visits, and never with the token in clear', async () => {
    const store = memoryStore();
    const first = createPresentMemory(store, TOKEN);
    assert.equal(await first.opened(), false);
    first.markOpened();
    assert.equal(await first.opened(), true);
    assert.equal(await createPresentMemory(store, TOKEN).opened(), true);
    assert.equal(await createPresentMemory(store, 'Zm9vYmFyYmF6cXV4MTIzNA').opened(), false);
    const [[key, value]] = [...store.data];
    assert.match(key, new RegExp(`^${PRESENT_PREFIX}[0-9a-f]{8}$`));
    assert.equal(value, '1');
  });
  it('without storage this page still knows', async () => {
    for (const store of [null, blocked]) {
      const m = createPresentMemory(store, TOKEN);
      assert.equal(await m.opened(), false);
      m.markOpened();
      assert.equal(await m.opened(), true);
    }
  });
});

describe('saving a time', () => {
  const answer = (status: number, body: unknown, type = 'application/json') => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': type } });
  /** A server that keeps the best, or gives what `next` says. */
  function server() {
    let best: number | null = null;
    const calls: string[] = [];
    const s = {
      calls,
      next: null as (() => Response) | null,
      post: (async (name, token, _timeout, _signal, more) => {
        assert.equal(token, TOKEN);
        const ms = (more as { ms?: number } | undefined)?.ms;
        calls.push(ms === undefined ? name : `${name} ${ms}`);
        if (s.next) return s.next();
        if (ms !== undefined) best = Math.min(best ?? Infinity, ms);
        const rows = best === null ? [] : [{ name: 'Anna', ms: best, me: true }];
        return answer(200, name === 'race' ? { rows } : { best, rows });
      }) as Post,
    };
    return s;
  }
  const down = () => {
    throw new TypeError('Failed to fetch');
  };
  const waitingIn = (store: ReturnType<typeof memoryStore>) => [...store.data].filter(([k, v]) => k.startsWith(UNSENT_PREFIX) && v).map(([, v]) => v);

  it('sends whole milliseconds and gives the best and the board', async () => {
    const s = server();
    const store = memoryStore();
    const scores = createScores({ post: s.post, token: TOKEN, store });
    assert.deepEqual(await scores.save(60_000.4), { kind: 'saved', best: 60_000, rows: [{ name: 'Anna', ms: 60_000, me: true }] });
    assert.deepEqual(await scores.save(70_000), { kind: 'saved', best: 60_000, rows: [{ name: 'Anna', ms: 60_000, me: true }] });
    assert.deepEqual(s.calls, ['race/time 60000', 'race/time 70000']);
    assert.deepEqual(waitingIn(store), []);
  });

  it('a time that could not be saved waits on this device, the best of them, and goes along at the next visit', async () => {
    const s = server();
    const store = memoryStore();
    const scores = createScores({ post: s.post, token: TOKEN, store });
    for (const next of [down, () => answer(502, '<html>Bad gateway', 'text/html'), () => answer(500, 'Er ging iets mis.', 'text/plain'), () => answer(429, { error: 'too_many_requests' }), () => answer(200, 'no json'), () => answer(200, { rows: 1 })]) {
      s.next = next;
      assert.deepEqual(await scores.save(60_000), { kind: 'later' });
    }
    await scores.save(65_000);
    assert.deepEqual(waitingIn(store), ['60000']);
    assert.ok([...store.data.keys()].every((k) => !k.includes(TOKEN)));
    assert.equal(await scores.board(), null);

    s.next = null;
    s.calls.length = 0;
    const later = createScores({ post: s.post, token: TOKEN, store });
    assert.equal((await later.flush())?.[0].ms, 60_000);
    assert.equal(await later.flush(), null, 'only once');
    assert.deepEqual(s.calls, ['race/time 60000']);
    assert.deepEqual(waitingIn(store), []);
  });

  it("a time the game's own server never takes is let go", async () => {
    for (const [status, error] of [[400, 'bad_time'], [404, 'not_found']] as const) {
      const s = server();
      const store = memoryStore();
      const scores = createScores({ post: s.post, token: TOKEN, store });
      s.next = () => answer(status, { error });
      assert.deepEqual(await scores.save(60_000), { kind: 'refused' });
      assert.deepEqual(waitingIn(store), []);
      s.next = null;
      assert.deepEqual(await scores.board(), []);
      assert.deepEqual(s.calls, ['race/time 60000', 'race']);
    }
  });

  it('any other 400 or 404 is a server that is not ours, or not ready: the time waits', async () => {
    const s = server();
    const store = memoryStore();
    const scores = createScores({ post: s.post, token: TOKEN, store });
    for (const next of [
      () => answer(404, '404 page not found', 'text/plain'),
      () => answer(400, 'Bad Request', 'text/plain'),
      () => answer(404, '<html>not_found', 'text/html'),
      () => answer(404, { error: 'no_route' }),
      () => answer(400, { error: 'bad_json' }),
      () => answer(404, null),
    ]) {
      s.next = next;
      assert.deepEqual(await scores.save(60_000), { kind: 'later' });
      assert.equal(scores.waiting, 60_000);
      assert.deepEqual(waitingIn(store), ['60000']);
    }
    s.next = null;
    assert.equal((await scores.flush())?.[0].ms, 60_000);
    assert.equal(scores.waiting, null);
  });

  it('without storage it waits in this page', async () => {
    for (const store of [null, blocked]) {
      const s = server();
      const scores = createScores({ post: s.post, token: TOKEN, store });
      s.next = down;
      assert.deepEqual(await scores.save(60_000), { kind: 'later' });
      s.next = null;
      assert.equal((await scores.board())?.[0].ms, 60_000);
    }
  });

  it('takes of a row only its name, time and "me"', async () => {
    const s = server();
    s.next = () => answer(200, { rows: [{ name: 'Bo', ms: 5000, token: 'x' }, { name: 1, ms: 2 }, null, { name: 'Al', ms: 'x' }, { name: 'Me', ms: 6000, me: true }] });
    assert.deepEqual(await createScores({ post: s.post, token: TOKEN, store: null }).board(), [{ name: 'Bo', ms: 5000 }, { name: 'Me', ms: 6000, me: true }]);
  });
});

describe('the scoreboard after a race', () => {
  const bo = { name: 'Bo', ms: 90_000 };
  const me = (ms: number) => ({ name: 'Anna', ms, me: true });

  it('the best before counts a time that still waits', () => {
    assert.equal(bestBefore(null, null), null);
    assert.equal(bestBefore([bo], null), null);
    assert.equal(bestBefore([bo, me(70_000)], null), 70_000);
    assert.equal(bestBefore([bo], 60_000), 60_000);
    assert.equal(bestBefore([bo, me(70_000)], 60_000), 60_000);
    assert.equal(bestBefore([bo, me(50_000)], 60_000), 50_000);
  });

  it('a worse time after a better one that was not saved is no new best, whether this one is saved or not', () => {
    const race = { ms: 65_000, added: 0, before: bestBefore([bo], 60_000), name: 'Anna' };
    const later = afterRace({ kind: 'later' }, [bo], race);
    assert.equal(later.saved, false);
    assert.equal(resultLine(later.result, [bo, me(60_000)]), 'Je beste tijd blijft 1:00,0');
    const saved = afterRace({ kind: 'saved', best: 60_000, rows: [bo, me(60_000)] }, [bo], race);
    assert.equal(resultLine(saved.result, saved.rows!), 'Je beste tijd blijft 1:00,0');
  });

  it('a better one is, and a first one has nothing before it', () => {
    const answer = { kind: 'saved', best: 55_000, rows: [bo, me(55_000)] } as const;
    assert.equal(afterRace({ ...answer, rows: [...answer.rows] }, null, { ms: 55_000, added: 0, before: 60_000 }).result.before, 60_000);
    assert.equal(afterRace({ ...answer, rows: [...answer.rows] }, null, { ms: 55_000, added: 0, before: null }).result.before, null);
    assert.equal(afterRace({ ...answer, rows: [...answer.rows] }, null, { ms: 65_000, added: 0, before: null }).result.before, 55_000, 'raced on another device');
  });

  it('refused: only the time, no row, no line, no name to make a row of', () => {
    const { rows, result, saved } = afterRace({ kind: 'refused' }, [bo], { ms: 60_000, added: 10, before: null, name: 'Anna' });
    assert.deepEqual({ rows, result, saved }, { rows: [], result: { ms: 60_000, added: 10, before: null }, saved: true });
    assert.equal(resultLine(result, rows!), '');
  });
});
