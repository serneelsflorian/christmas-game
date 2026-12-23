// Run with `npm test`. F26 (#101): the race on the server: race.json, who takes part, the scoreboard, and against a real
// server process the game API (POST <game>/api/race and /api/race/time), its limits and the admin.

import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import { fileURLToPath } from 'node:url';
import { cardScenes, isCardSceneId, SCENES } from '../src/sceneList.ts';
import { scenePicker } from './html.ts';
import { boardFor, isRaceMs, parseRaceFile, RaceStore } from './race.ts';
import { levelOf, raceOf, type Recipient, sceneOf, validateScene, ValidationError } from './store.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rec = (id: string, name: string, more: object = {}): Recipient => ({ id, name, token: `${id}${'A'.repeat(14)}`, createdAt: '2026-12-20T10:00:00.000Z', ...more });

describe('who takes part (raceOf)', () => {
  it('a record without the field: on, and off on the steven-card host', () => {
    assert.equal(raceOf(rec('00000001', 'A')), true);
    assert.equal(raceOf(rec('00000001', 'A', { cardHost: 'christmas-card' })), true);
    assert.equal(raceOf(rec('00000001', 'A', { cardHost: 'steven-card' })), false);
    assert.equal(raceOf(rec('00000001', 'A', { cardHost: 'moon' })), true, 'an unknown card host is the default one');
  });
  it('a stored true or false wins on both hosts; anything else counts as not set', () => {
    for (const cardHost of ['christmas-card', 'steven-card']) {
      assert.equal(raceOf(rec('00000001', 'A', { cardHost, race: true })), true);
      assert.equal(raceOf(rec('00000001', 'A', { cardHost, race: false })), false);
      assert.equal(raceOf(rec('00000001', 'A', { cardHost, race: 'yes' })), cardHost === 'christmas-card');
    }
  });
  it('is a boolean in the level, and the only difference with the level before F26', () => {
    const { race, ...rest } = levelOf(rec('00000001', 'A', { from: 'B', message: 'Hi' }));
    assert.equal(race, true);
    assert.deepEqual(rest, { name: 'A', greeting: '', difficulty: 'normal', scene: 'living-room', present: { message: 'Hi', hasPhoto: false }, from: 'B' });
    assert.equal(levelOf(rec('00000001', 'A', { race: false })).race, false);
  });
});

describe('the scoreboard (boardFor)', () => {
  const at = '2026-12-24T10:00:00.000Z';
  const board = (me: string, recipients: Recipient[], times: Record<string, number>) => boardFor(me, recipients, { get: (id) => (id in times ? { ms: times[id], at } : undefined) });
  it('is sorted by time, marks the own row and holds nothing but name, time and me', () => {
    const all = [
      rec('00000001', 'Zoë', { message: 'SECRET', from: 'SECRET', photo: { ext: 'jpg' }, greeting: 'SECRET' }),
      rec('00000002', 'Bo'),
      rec('00000003', 'No time'),
      rec('00000004', 'Off', { race: false }),
      rec('00000005', 'Al'),
    ];
    const rows = board('00000001', all, { '00000001': 90_000, '00000002': 80_000, '00000004': 10_000, '00000005': 90_000, '0000dead': 6000 });
    assert.deepEqual(rows, [
      { name: 'Bo', ms: 80_000 },
      { name: 'Al', ms: 90_000 }, // equal times: by name
      { name: 'Zoë', ms: 90_000, me: true },
    ]);
  });
  it('is empty without times', () => assert.deepEqual(board('00000001', [rec('00000001', 'A')], {}), []));
});

describe('race.json (RaceStore)', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'race-store-'));
    mock.method(console, 'error', () => {});
  });
  afterEach(() => {
    mock.restoreAll();
    rmSync(dir, { recursive: true, force: true });
  });
  const open = async () => {
    const s = new RaceStore(dir);
    await s.init();
    return s;
  };
  const file = () => path.join(dir, 'race.json');

  it('starts empty without a file, and writes none before there is a time', async () => {
    const s = await open();
    assert.equal(s.get('00000001'), undefined);
    await s.remove('00000001');
    await s.clear();
    assert.deepEqual(readdirSync(dir), []);
  });

  it('keeps only a better time, and a restart keeps it', async () => {
    const s = await open();
    assert.equal(await s.record('00000001', 60_000), 60_000);
    const { at } = s.get('00000001')!;
    assert.equal(await s.record('00000001', 70_000), 60_000);
    assert.equal(await s.record('00000001', 60_000), 60_000);
    assert.deepEqual(s.get('00000001'), { ms: 60_000, at }, 'an equal time does not move the date');
    assert.equal(await s.record('00000001', 50_000), 50_000);
    assert.equal(statSync(file()).mode & 0o777, 0o600);
    const again = await open();
    assert.deepEqual(again.get('00000001'), s.get('00000001'));
    await again.remove('00000001');
    assert.equal((await open()).get('00000001'), undefined);
  });

  it('loses nothing when many send at the same moment', async () => {
    const s = await open();
    const id = (i: number) => i.toString(16).padStart(8, '0');
    const answers = await Promise.all(Array.from({ length: 60 }, (_, i) => s.record(id(i % 20), 60_000 - i)));
    assert.equal(answers.length, 60);
    const saved = parseRaceFile(readFileSync(file(), 'utf8'));
    assert.equal(saved.size, 20);
    for (let i = 0; i < 20; i++) assert.equal(saved.get(id(i))!.ms, 60_000 - 40 - i, 'the best of three');
    assert.deepEqual(readdirSync(dir), ['race.json'], 'no temp file left');
  });

  it('puts a bad file aside, unchanged, and goes on with an empty board', async () => {
    const bad = [
      '{"version":1,"times":{"0000',
      '',
      'null',
      '[]',
      '{"version":2,"times":{}}',
      '{"version":1}',
      '{"version":1,"times":[]}',
      '{"version":1,"times":{"x":{"ms":60000,"at":"2026-12-24T10:00:00.000Z"}}}',
      '{"version":1,"times":{"00000001":{"ms":"60000","at":"2026-12-24T10:00:00.000Z"}}}',
      '{"version":1,"times":{"00000001":{"ms":60000,"at":"soon"}}}',
      '{"version":1,"times":{"00000001":null}}',
    ];
    for (const text of bad) {
      for (const f of readdirSync(dir)) rmSync(path.join(dir, f));
      writeFileSync(file(), text);
      const s = await open();
      assert.equal(s.get('00000001'), undefined, text);
      await s.record('00000001', 60_000);
      const kept = readdirSync(dir).filter((f) => f.startsWith('race.bad-'));
      assert.equal(kept.length, 1, text);
      assert.equal(readFileSync(path.join(dir, kept[0]), 'utf8'), text);
      assert.equal((await open()).get('00000001')!.ms, 60_000);
    }
  });

  it('a bad file that cannot be moved at the start is not written over, and is moved at the next save that can', async () => {
    const text = '{"version":1,"times":{"0000';
    writeFileSync(file(), text);
    // it cannot be moved at the start, nor at the first save
    const refuse = mock.method(RaceStore.prototype as unknown as { setAside(): Promise<void> }, 'setAside', async () => {
      throw new Error('EACCES');
    });
    const s = await open();
    assert.equal(refuse.mock.callCount(), 1);
    await assert.rejects(s.record('00000001', 60_000), /EACCES/);
    assert.equal(refuse.mock.callCount(), 2);
    assert.equal(s.get('00000001'), undefined);
    assert.equal(readFileSync(file(), 'utf8'), text, 'still there, unchanged');
    refuse.mock.restore();
    assert.equal(await s.record('00000001', 61_000), 61_000);
    const kept = readdirSync(dir).filter((f) => f !== 'race.json');
    assert.equal(kept.length, 1);
    assert.match(kept[0], /^race\.bad-/);
    assert.equal(readFileSync(path.join(dir, kept[0]), 'utf8'), text);
    assert.equal(await s.record('00000001', 60_500), 60_500, 'and only once');
    assert.equal((await open()).get('00000001')!.ms, 60_500);
    assert.equal(readdirSync(dir).length, 2);
  });

  it('takes away the temp files of a write that was cut off, and nothing else', async () => {
    await (await open()).record('00000001', 60_000);
    const others = ['race.bad-2026.json', 'recipients.json.tmp-1-ab', 'race.json.old'];
    for (const f of ['race.json.tmp-12-0a1b2c3d', 'race.json.tmp-7-ffffffff', ...others]) writeFileSync(path.join(dir, f), 'x');
    const s = await open();
    assert.deepEqual(readdirSync(dir).sort(), ['race.json', ...others].sort());
    assert.equal(s.get('00000001')!.ms, 60_000);
  });

  it('survives a race.json that cannot be read at all', async () => {
    mkdirSync(file());
    const s = await open();
    await s.record('00000001', 60_000);
    assert.equal((await open()).get('00000001')!.ms, 60_000);
  });

  it('a failed write is an error for that send only, and the board keeps what is on disk', async () => {
    const s = await open();
    await s.record('00000001', 60_000);
    rmSync(dir, { recursive: true });
    await assert.rejects(s.record('00000001', 50_000));
    assert.equal(s.get('00000001')!.ms, 60_000);
    mkdirSync(dir);
    assert.equal(await s.record('00000001', 40_000), 40_000);
  });

  it('takes whole ms from 5 seconds to 24 hours', () => {
    for (const v of [5000, 60_000, 86_400_000]) assert.equal(isRaceMs(v), true, String(v));
    for (const v of [4999, 86_400_001, 60_000.5, -60_000, NaN, Infinity, '60000', null, undefined, [60_000], true]) assert.equal(isRaceMs(v), false, String(v));
  });
});

describe('a scene for the race only', () => {
  const withWorkshop = [...SCENES, { id: 'workshop', name: "Santa's workshop" }];
  it('is never a scene of a card, also once it is in SCENES', () => {
    assert.deepEqual(cardScenes(withWorkshop).map((s) => s.id), SCENES.map((s) => s.id).filter((id) => (id as string) !== 'workshop'));
    assert.equal(isCardSceneId('workshop'), false);
    assert.equal(isCardSceneId('office'), true);
    assert.throws(() => validateScene('workshop'), ValidationError);
    assert.equal(sceneOf(rec('00000001', 'A', { scene: 'workshop' })), 'living-room', 'a hand-edited record');
    assert.doesNotMatch(scenePicker(null), /workshop/);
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

interface Raw {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  text: string;
}

describe('the race on a running server', () => {
  const HOSTS = ['card.example', 'steven.example'];
  const password = 'test-password-for-the-race-1234';
  const ANNA = { id: '0a1b2c3d', name: 'Anna <3', token: 'q8KxZ0vR3mTfLw9JpYc2aA' };
  const BRAM = { id: 'ffff0000', name: 'Bram', token: 'Zm9vYmFyYmF6cXV4MTIzNA' };
  const STEVEN = { id: '5eeee5e5', name: 'Steven', token: 'c3RldmVuc3RldmVuMTIzNA', cardHost: 'steven-card' };
  const UNKNOWN = 'AAAAAAAAAAAAAAAAAAAAAA';
  const createdAt = '2026-12-20T10:00:00.000Z';
  let child: ChildProcess;
  let port: number;
  let base: string;
  let dataDir: string;
  let cookie = '';
  let csrf = '';
  let ips = 0;
  const nextIp = () => `198.51.100.${++ips}`;
  const saved = (name: string) => JSON.parse(readFileSync(path.join(dataDir, name), 'utf8'));
  const original = () => ({ version: 1, recipients: [ANNA, BRAM, STEVEN].map((r) => ({ ...r, createdAt, message: 'TOP-SECRET' })) });

  async function start(): Promise<void> {
    port = await freePort();
    base = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', 'server/index.ts'], {
      cwd: ROOT,
      env: {
        PATH: process.env.PATH,
        ADMIN_PASSWORD: password,
        DATA_DIR: dataDir,
        PORT: String(port),
        HOST: '127.0.0.1',
        PUBLIC_BASE_URL: `https://${HOSTS[0]}/play/`,
        PUBLIC_HOST: HOSTS[0],
        PUBLIC_ALIASES: HOSTS[1],
        CARD_HOSTS: `steven-card=${HOSTS[1]}`,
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
    cookie = login.headers.get('set-cookie')!.split(';')[0];
    csrf = /name="csrf" value="([^"]+)"/.exec(await page('/admin'))![1];
  }
  const stop = () =>
    new Promise<void>((resolve) => {
      child.once('exit', () => resolve());
      child.kill('SIGTERM');
    });

  const page = async (p: string) => (await fetch(`${base}${p}`, { headers: { Cookie: cookie } })).text();
  const post = (p: string, fields: Record<string, string> | [string, string][], headers: Record<string, string> = {}) =>
    fetch(`${base}${p}`, {
      method: 'POST',
      redirect: 'manual',
      headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
      body: new URLSearchParams(fields),
    });
  const raw = (method: string, p: string, headers: Record<string, string>, body?: string): Promise<Raw> =>
    new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port, method, path: p, headers: { Host: HOSTS[0], ...headers } }, (res) => {
        let text = '';
        res.on('data', (d: Buffer) => (text += d));
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, text }));
      });
      req.on('error', reject);
      req.end(body);
    });
  const api = (endpoint: string, body: unknown, headers: Record<string, string> = {}) =>
    raw('POST', `/play/api/${endpoint}`, { 'Content-Type': 'application/json', 'CF-Connecting-IP': nextIp(), ...headers }, typeof body === 'string' ? body : JSON.stringify(body));
  const board = async (token: string) => JSON.parse((await api('race', { token })).text).rows;
  const send = async (token: string, ms: number) => JSON.parse((await api('race/time', { token, ms })).text);
  /** Saves the level form the way the browser does: the hidden 0, and the 1 only when checked. */
  const saveRace = (id: string, on: boolean | null) =>
    post(`/admin/recipients/${id}`, [['csrf', csrf], ['difficulty', 'normal'], ...(on === null ? [] : [['race', '0']]), ...(on ? [['race', '1']] : [])] as [string, string][]);

  before(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'race-test-'));
  });
  after(async () => {
    await stop();
    rmSync(dataDir, { recursive: true, force: true });
  });
  beforeEach(async () => {
    if (child) await stop();
    for (const f of readdirSync(dataDir)) rmSync(path.join(dataDir, f), { recursive: true });
    writeFileSync(path.join(dataDir, 'recipients.json'), JSON.stringify(original()));
    await start();
  });

  it('gives the board and takes a time, on both public card hosts, never cached', async () => {
    for (const Host of HOSTS) {
      const r = await api('race', { token: ANNA.token }, { Host, Origin: `https://${Host}`, 'Sec-Fetch-Site': 'same-origin' });
      assert.equal(r.status, 200, Host);
      assert.equal(r.text, '{"rows":[]}');
      assert.equal(r.headers['cache-control'], 'no-store');
      assert.equal(r.headers['access-control-allow-origin'], undefined);
      assert.match(String(r.headers['content-type']), /^application\/json/);
    }
    const first = await api('race/time', { token: ANNA.token, ms: 80_000 }, { Host: HOSTS[1] });
    assert.equal(first.status, 200);
    assert.equal(first.headers['cache-control'], 'no-store');
    assert.deepEqual(JSON.parse(first.text), { best: 80_000, rows: [{ name: 'Anna <3', ms: 80_000, me: true }] });
    assert.deepEqual(await send(BRAM.token, 70_000), { best: 70_000, rows: [{ name: 'Bram', ms: 70_000, me: true }, { name: 'Anna <3', ms: 80_000 }] });
    assert.equal((await send(BRAM.token, 90_000)).best, 70_000, 'a slower time changes nothing');
    assert.deepEqual((await send(ANNA.token, 70_000)).rows, [{ name: 'Anna <3', ms: 70_000, me: true }, { name: 'Bram', ms: 70_000 }], 'equal times are both there');
    const text = (await api('race', { token: BRAM.token })).text;
    for (const secret of [ANNA.token, BRAM.token, ANNA.id, BRAM.id, 'SECRET', createdAt.slice(0, 10)]) assert.ok(!text.includes(secret), secret);
  });

  it('the admin of the race does not exist on a public name', async () => {
    for (const Host of HOSTS) {
      for (const p of ['/admin/race/clear', `/admin/race/${ANNA.id}/remove`, '/admin', '/race', '/api/race']) {
        for (const method of ['GET', 'POST']) {
          const r = await raw(method, p, { Host, Cookie: cookie });
          assert.deepEqual([r.status, r.text], [404, ''], `${method} ${Host}${p}`);
        }
      }
    }
  });

  it('keeps every time when all send at once, and after a restart', async () => {
    const sends = Array.from({ length: 40 }, (_, i) => send(i % 2 ? ANNA.token : BRAM.token, 100_000 - i));
    await Promise.all(sends);
    const want = [{ name: 'Anna <3', ms: 99_961, me: true }, { name: 'Bram', ms: 99_962 }];
    assert.deepEqual(await board(ANNA.token), want);
    await stop();
    await start();
    assert.deepEqual(await board(ANNA.token), want);
  });

  it('opens cards as before with a corrupt race.json', async () => {
    await stop();
    writeFileSync(path.join(dataDir, 'race.json'), '{"version":1,"times":{');
    await start();
    assert.equal(JSON.parse((await api('level', { token: ANNA.token })).text).found, true);
    assert.deepEqual(await board(ANNA.token), []);
    assert.equal((await send(ANNA.token, 60_000)).best, 60_000);
    const kept = readdirSync(dataDir).filter((f) => f.startsWith('race.bad-'));
    assert.equal(kept.length, 1);
    assert.equal(readFileSync(path.join(dataDir, kept[0]), 'utf8'), '{"version":1,"times":{');
  });

  it('answers an unknown token and a card that does not take part the same', async () => {
    const answers = [];
    for (const endpoint of ['race', 'race/time']) {
      for (const token of [UNKNOWN, STEVEN.token, 'short', 5, undefined]) {
        for (const ms of [60_000, 'x']) {
          const { status, text, headers } = await api(endpoint, { token, ms });
          answers.push([status, text, headers['content-type'], headers['cache-control'], headers['content-length']]);
        }
      }
    }
    for (const a of answers) assert.deepEqual(a, [404, '{"error":"not_found"}', 'application/json; charset=utf-8', 'no-store', '21']);
    assert.ok(!readdirSync(dataDir).includes('race.json'));
  });

  it('checks the input', async () => {
    const token = ANNA.token;
    for (const ms of [4999, 86_400_001, 60_000.5, -1, '60000', null, undefined, [60_000], {}]) {
      const r = await api('race/time', { token, ms });
      assert.deepEqual([r.status, r.text], [400, '{"error":"bad_time"}'], String(ms));
    }
    assert.equal((await api('race/time', '{oops')).status, 400);
    assert.equal((await api('race/time', '[]')).status, 404);
    assert.equal((await api('race/time', { token, ms: 60_000, pad: 'x'.repeat(1100) })).status, 413);
    assert.equal((await api('race/time', { token, ms: 60_000 }, { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await api('race/time', { token, ms: 60_000 }, { Origin: 'https://evil.example' })).status, 403);
    assert.equal((await api('race', { token }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    for (const endpoint of ['race', 'race/time']) {
      for (const method of ['GET', 'PUT', 'DELETE', 'HEAD']) {
        const r = await raw(method, `/play/api/${endpoint}`, {});
        assert.deepEqual([r.status, r.headers.allow], [405, 'POST'], `${method} ${endpoint}`);
      }
    }
    assert.deepEqual(await board(token), []);
  });

  it('many races behind one address leave the opening of cards alone, and the other way round', async () => {
    const ip = { 'CF-Connecting-IP': nextIp() };
    for (let i = 0; i < 100; i++) assert.equal((await api('race', { token: i % 2 ? ANNA.token : BRAM.token }, ip)).status, 200);
    for (let i = 0; i < 60; i++) assert.equal((await api('level', { token: ANNA.token }, ip)).status, 200, `level ${i}`);
    assert.equal((await api('level', { token: ANNA.token }, ip)).status, 429, 'the limit of before F26');
    assert.equal((await api('race/time', { token: ANNA.token, ms: 60_000 }, ip)).status, 200, 'racing goes on');
  });

  it('has a limit per card, whatever the address, that leaves the other players alone', async () => {
    const calls = await Promise.all(Array.from({ length: 125 }, () => api('race', { token: ANNA.token })));
    assert.equal(calls.filter((r) => r.status === 200).length, 120);
    const refused = calls.find((r) => r.status === 429)!;
    assert.equal(refused.text, '{"error":"too_many_requests"}');
    assert.ok(Number(refused.headers['retry-after']) > 0);
    assert.equal((await api('race', { token: BRAM.token })).status, 200);
    assert.equal((await api('level', { token: ANNA.token })).status, 200);
  });

  it('has a limit per address', async () => {
    const ip = { 'CF-Connecting-IP': nextIp() };
    const calls = await Promise.all(Array.from({ length: 605 }, () => api('race', '{oops', ip)));
    assert.equal(calls.filter((r) => r.status === 400).length, 600);
    assert.equal(calls.filter((r) => r.status === 429).length, 5);
    assert.equal((await api('level', { token: ANNA.token }, ip)).status, 200);
  });

  it('does not make guessing tokens easier: 60 wrong ones per address, race and level together', async () => {
    const guess = async (first: string, second: string) => {
      const ip = { 'CF-Connecting-IP': nextIp() };
      // all at once: calls that are on their way together must not slip through either
      const a = await Promise.all(Array.from({ length: 40 }, () => api(first, { token: UNKNOWN, ms: 60_000 }, ip)));
      const b = await Promise.all(Array.from({ length: 100 }, () => api(second, { token: UNKNOWN, ms: 60_000 }, ip)));
      assert.equal([...a, ...b].filter((r) => r.status !== 429).length, 60, `${first} then ${second}`);
      for (const e of ['race', 'race/time', 'level']) assert.equal((await api(e, { token: ANNA.token, ms: 60_000 }, ip)).status, 429, `a right token on ${e} is not given away`);
    };
    await guess('race', 'level');
    await guess('level', 'race/time');
    await guess('race/time', 'race');
    // also when the budget for cards was used up by right tokens first
    const ip = { 'CF-Connecting-IP': nextIp() };
    for (let i = 0; i < 60; i++) await api('level', { token: ANNA.token }, ip);
    for (let i = 0; i < 60; i++) assert.equal((await api('race', { token: UNKNOWN }, ip)).status, 429);
    assert.equal((await api('race', { token: ANNA.token }, ip)).status, 429);
  });

  it('does not touch recipients.json for the defaults, and shows them in the level and the admin', async () => {
    assert.deepEqual(saved('recipients.json'), original());
    assert.equal(JSON.parse((await api('level', { token: ANNA.token })).text).race, true);
    assert.equal(JSON.parse((await api('level', { token: STEVEN.token })).text).race, false);
    assert.equal((await api('level', { token: UNKNOWN })).text, '{"found":false}');
    const checked = '<input type="checkbox" name="race" value="1" checked> Takes part in the race';
    assert.ok((await page('/admin')).includes(checked), 'the add form: on');
    assert.ok((await page(`/admin/recipients/${ANNA.id}`)).includes(checked));
    assert.ok((await page(`/admin/recipients/${STEVEN.id}`)).includes('name="race" value="1"> Takes part in the race'));
    // a form from before F26 (no checkbox at all) stores nothing about the race
    assert.equal((await saveRace(STEVEN.id, null)).status, 303);
    for (const r of saved('recipients.json').recipients) assert.equal('race' in r, false, r.name);
  });

  it('checkbox off and on again: off the board in between, the time is kept', async () => {
    await send(ANNA.token, 60_000);
    await send(BRAM.token, 70_000);
    assert.equal((await saveRace(ANNA.id, false)).status, 303);
    assert.deepEqual(await board(BRAM.token), [{ name: 'Bram', ms: 70_000, me: true }]);
    assert.equal((await api('race', { token: ANNA.token })).status, 404);
    assert.equal(JSON.parse((await api('level', { token: ANNA.token })).text).race, false);
    assert.match(await page('/admin'), /Anna &lt;3<br><small>does not take part/);
    assert.equal((await saveRace(ANNA.id, true)).status, 303);
    assert.deepEqual(await board(BRAM.token), [{ name: 'Anna <3', ms: 60_000 }, { name: 'Bram', ms: 70_000, me: true }]);
    // and the recipient on the second card host can be let in
    await saveRace(STEVEN.id, true);
    assert.equal((await send(STEVEN.token, 50_000)).rows[0].name, 'Steven');
  });

  it('a new recipient takes part on both card hosts, unless the box is off', async () => {
    await post('/admin/recipients', { csrf, name: 'Old form', cardHost: 'steven-card' });
    await post('/admin/recipients', [['csrf', csrf], ['name', 'On'], ['cardHost', 'steven-card'], ['race', '0'], ['race', '1']]);
    await post('/admin/recipients', { csrf, name: 'Off', race: '0' });
    const race = Object.fromEntries(saved('recipients.json').recipients.map((r: Recipient) => [r.name, r.race]));
    assert.deepEqual([race['Old form'], race.On, race.Off], [true, true, false]);
    const again = await (await post('/admin/recipients', { csrf, name: '', race: '0' })).text();
    assert.ok(again.includes('name="race" value="1"> Takes part'), 'the box stays off after an error');
  });

  it('refuses the workshop as a scene of a card', async () => {
    assert.equal((await post('/admin/recipients', { csrf, name: 'W', scene: 'workshop' })).status, 400);
    assert.equal((await post(`/admin/recipients/${ANNA.id}`, { csrf, difficulty: 'normal', scene: 'workshop' })).status, 400);
    assert.equal((await fetch(`${base}/admin/scenes/workshop.webp`, { headers: { Cookie: cookie } })).status, 404);
  });

  it('admin: shows the times, removes one, clears all, each after a confirm page', async () => {
    assert.match(await page('/admin'), /No times yet\./);
    await send(ANNA.token, 112_340);
    await send(BRAM.token, 70_000);
    const index = (await page('/admin')).replace(/\s+/g, ' ');
    assert.match(index, /<td>1<\/td> <td>Bram<\/td> <td>1:10\.0<\/td> <td>\d+ \w+ \d{4}, \d\d:\d\d<\/td>/);
    assert.match(index, /<td>2<\/td> <td>Anna &lt;3<\/td> <td>1:52\.3<\/td>/);
    assert.match(index, /2 of 3 recipients take part/);

    const one = `/admin/race/${ANNA.id}/remove`;
    assert.match(await page(one), /Remove the race time of Anna &lt;3\?/);
    assert.match(await page('/admin/race/clear'), /Clear all race times\?/);
    for (const p of [one, '/admin/race/clear']) {
      assert.equal((await fetch(`${base}${p}`, { redirect: 'manual' })).status, 401, 'needs the login');
      assert.equal((await post(p, { csrf }, { Cookie: '' })).status, 401);
      assert.equal((await post(p, {})).status, 403, 'needs the form token');
      assert.equal((await post(p, { csrf }, { Origin: `https://${HOSTS[0]}` })).status, 403, 'not from the game');
    }
    assert.equal((await board(BRAM.token)).length, 2, 'nothing removed yet');

    const removed = await post(one, { csrf });
    assert.deepEqual([removed.status, removed.headers.get('location')], [303, '/admin#race']);
    assert.deepEqual(await board(BRAM.token), [{ name: 'Bram', ms: 70_000, me: true }]);
    assert.equal((await post(one, { csrf })).status, 404);
    assert.equal((await post('/admin/race/clear', { csrf })).status, 303);
    assert.deepEqual(await board(BRAM.token), []);
    assert.deepEqual(saved('race.json'), { version: 1, times: {} });
    assert.deepEqual(saved('recipients.json'), original(), 'recipients are untouched');
    assert.equal((await send(BRAM.token, 90_000)).best, 90_000, 'a slower time counts again');
  });

  it('removing a recipient removes their time', async () => {
    await send(ANNA.token, 60_000);
    await send(BRAM.token, 70_000);
    assert.equal((await post(`/admin/recipients/${ANNA.id}/remove`, { csrf })).status, 303);
    assert.deepEqual(await board(BRAM.token), [{ name: 'Bram', ms: 70_000, me: true }]);
    assert.deepEqual(Object.keys(saved('race.json').times), [BRAM.id]);
    assert.equal((await api('race', { token: ANNA.token })).status, 404);
  });
});
