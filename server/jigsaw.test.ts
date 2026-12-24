// Run with `npm test`. F14: the optional jigsaw photo per recipient: the store (old files load
// unchanged, the level answer gets `jigsaw` only when one is stored) and, against a real server
// process, the admin upload/remove, the token-only POST <game>/api/jigsaw and the public-name guard.

import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PHOTO_MAX_BYTES } from './photo.ts';
import { jigsawExtOf, levelOf, type Recipient } from './store.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 2 x 2 pixel images (the fixtures of server/level.test.ts).
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDxGiiitjI//9k=',
  'base64',
);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGPkEpFjYGBgYmBgYGBgAAAC5gBAXKUgWwAAAABJRU5ErkJggg==', 'base64');
const SECRET = 'SECRET-JIGSAW-GPS';

/** The JPEG fixture with a comment segment and an XMP block holding SECRET. */
function jpegWithMetadata(): Buffer {
  const seg = (marker: number, payload: Buffer) => {
    const head = Buffer.from([0xff, marker, 0, 0]);
    head.writeUInt16BE(payload.length + 2, 2);
    return Buffer.concat([head, payload]);
  };
  const app0End = 4 + JPEG.readUInt16BE(4);
  return Buffer.concat([
    JPEG.subarray(0, app0End),
    seg(0xfe, Buffer.from(SECRET, 'latin1')),
    seg(0xe1, Buffer.from(`http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>${SECRET}</x:xmpmeta>`, 'latin1')),
    JPEG.subarray(app0End),
  ]);
}
const has = (buf: Buffer, text: string) => buf.includes(Buffer.from(text, 'latin1'));

describe('jigsaw photo in the store (server/store.ts)', () => {
  const r: Recipient = { id: '0a1b2c3d', name: 'Anna', token: 'q8KxZ0vR3mTfLw9JpYc2aA', createdAt: '' };
  it('adds `jigsaw` to the level only when a jigsaw photo is stored', () => {
    assert.equal('jigsaw' in levelOf(r), false);
    assert.deepEqual(levelOf({ ...r, jigsaw: { ext: 'jpg', size: 10, updatedAt: '' } }).jigsaw, { hasPhoto: true });
  });
  it('reads a malformed stored value as no jigsaw photo', () => {
    for (const bad of [null, 42, 'jpg', {}, { ext: 'gif' }, { ext: '../x' }, []]) {
      assert.equal(jigsawExtOf({ ...r, jigsaw: bad }), null, JSON.stringify(bad));
      assert.equal('jigsaw' in levelOf({ ...r, jigsaw: bad }), false);
    }
  });
  it('keeps the present photo and the jigsaw photo apart', () => {
    const both = { ...r, photo: { ext: 'png' }, jigsaw: { ext: 'jpg' } };
    assert.deepEqual(levelOf(both).present, { hasPhoto: true });
    assert.deepEqual(levelOf(both).jigsaw, { hasPhoto: true });
    assert.equal('jigsaw' in levelOf({ ...r, photo: { ext: 'png' } }), false, 'a present photo alone is no jigsaw');
  });
});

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
  body: Buffer;
}

describe('jigsaw photo on a running server', () => {
  const PUBLIC = 'card.example';
  const password = 'test-password-for-jigsaw-1234';
  const TOKEN = 'q8KxZ0vR3mTfLw9JpYc2aA';
  const OTHER = 'Zm9vYmFyYmF6cXV4MTIzNA';
  const ID = '0a1b2c3d';
  let child: ChildProcess;
  let base: string;
  let host: string;
  let dataDir: string;
  let cookie = '';
  let csrf = '';
  let ipCounter = 0;
  const nextIp = () => `198.51.100.${++ipCounter}`;

  before(async () => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'jigsaw-test-'));
    // A file as an older build wrote it (no jigsaw anywhere), with fields this build does not know.
    writeFileSync(
      path.join(dataDir, 'recipients.json'),
      JSON.stringify({
        version: 1,
        recipients: [
          { id: ID, name: 'Anna', token: TOKEN, createdAt: '2026-12-20T10:00:00.000Z', futureField: { a: 1 } },
          { id: 'ffff0000', name: 'Bram', token: OTHER, createdAt: '2026-12-20T10:00:00.000Z' },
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

  const raw = (method: string, p: string, headers: Record<string, string>, body?: string | Buffer): Promise<Raw> =>
    new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port: new URL(base).port, method, path: p, headers: { Host: host, ...headers } }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (d: Buffer) => chunks.push(d));
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body: Buffer.concat(chunks) }));
      });
      req.on('error', reject);
      req.end(body);
    });
  const api = (endpoint: 'level' | 'photo' | 'jigsaw', body: unknown, headers: Record<string, string> = {}) =>
    raw('POST', `/play/api/${endpoint}`, { 'Content-Type': 'application/json', 'CF-Connecting-IP': nextIp(), ...headers }, typeof body === 'string' ? body : JSON.stringify(body));
  const json = (r: Raw) => JSON.parse(r.body.toString('utf8')) as Record<string, unknown>;
  const recipientsFile = () => JSON.parse(readFileSync(path.join(dataDir, 'recipients.json'), 'utf8'));
  const adminForm = (p: string, fields: Record<string, string>) =>
    fetch(`${base}${p}`, {
      method: 'POST',
      redirect: 'manual',
      headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields),
    });
  const upload = (kind: 'photo' | 'jigsaw', file: Buffer, name: string, withCsrf = true, id = ID) => {
    const fd = new FormData();
    if (withCsrf) fd.set('csrf', csrf);
    fd.set(kind, new Blob([file]), name);
    return fetch(`${base}/admin/recipients/${id}/${kind}`, { method: 'POST', redirect: 'manual', headers: { Origin: base, Cookie: cookie }, body: fd });
  };
  const jigsawDir = () => path.join(dataDir, 'jigsaw');

  it('starts with no jigsaw: the level answer is exactly as before and the endpoint says not found', async () => {
    assert.deepEqual(json(await api('level', { token: TOKEN })), { found: true, name: 'Anna', greeting: '', difficulty: 'normal', scene: 'living-room', race: true });
    const r = await api('jigsaw', { token: TOKEN });
    assert.equal(r.status, 404);
    assert.equal(r.body.toString(), '{"error":"not_found"}');
    assert.equal(statSync(jigsawDir()).mode & 0o777, 0o700, 'its own private folder');
    const page = await (await fetch(`${base}/admin/recipients/${ID}`, { headers: { Cookie: cookie } })).text();
    assert.match(page, /<legend>Jigsaw photo \(optional\)<\/legend>/);
    assert.match(page, /No jigsaw photo: the present opens right after the tidy-up\./);
    assert.match(page, /action="\/admin\/recipients\/0a1b2c3d\/jigsaw" enctype="multipart\/form-data"/);
    assert.match(page, /<input id="jigsaw" type="file" name="jigsaw"/);
  });

  it('refuses an upload without the form token, from another origin, or not logged in', async () => {
    assert.equal((await upload('jigsaw', JPEG, 'a.jpg', false)).status, 403);
    const fd = new FormData();
    fd.set('csrf', csrf);
    fd.set('jigsaw', new Blob([JPEG]), 'a.jpg');
    const cross = await fetch(`${base}/admin/recipients/${ID}/jigsaw`, { method: 'POST', redirect: 'manual', headers: { Origin: 'https://evil.example', Cookie: cookie }, body: fd });
    assert.equal(cross.status, 403);
    const anon = await fetch(`${base}/admin/recipients/${ID}/jigsaw`, { method: 'POST', redirect: 'manual', headers: { Origin: base }, body: fd });
    assert.equal(anon.status, 401);
    assert.deepEqual(readdirSync(jigsawDir()), []);
    assert.equal(recipientsFile().recipients[0].jigsaw, undefined);
  });

  it('accepts a jigsaw photo only by its bytes and within 8 MB', async () => {
    const svg = await upload('jigsaw', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'x.jpg');
    assert.equal(svg.status, 400);
    assert.match(await svg.text(), /Only JPEG, PNG and WebP/);
    const big = await upload('jigsaw', Buffer.concat([JPEG, Buffer.alloc(PHOTO_MAX_BYTES + 100 * 1024)]), 'big.jpg');
    assert.equal(big.status, 413);
    assert.match(await big.text(), /larger than 8 MB/);
    // a file under the "photo" field name is not a jigsaw photo
    const fd = new FormData();
    fd.set('csrf', csrf);
    fd.set('photo', new Blob([JPEG]), 'a.jpg');
    const wrongField = await fetch(`${base}/admin/recipients/${ID}/jigsaw`, { method: 'POST', redirect: 'manual', headers: { Origin: base, Cookie: cookie }, body: fd });
    assert.equal(wrongField.status, 400);
    assert.deepEqual(readdirSync(jigsawDir()), []);
  });

  it('stores a cleaned jigsaw photo next to, never over, the present photo; the game sees the flag', async () => {
    assert.equal((await upload('photo', PNG, 'present.png')).status, 303);
    const res = await upload('jigsaw', jpegWithMetadata(), 'IMG_0002.jpg');
    assert.equal(res.status, 303);
    assert.equal(res.headers.get('location'), `/admin/recipients/${ID}?saved=jigsaw`);
    assert.match(await (await fetch(`${base}/admin/recipients/${ID}?saved=jigsaw`, { headers: { Cookie: cookie } })).text(), /Jigsaw photo saved\./);

    assert.deepEqual(readdirSync(jigsawDir()), [`${ID}.jpg`]);
    assert.deepEqual(readdirSync(path.join(dataDir, 'photos')), [`${ID}.png`], 'the present photo is untouched');
    const stored = readFileSync(path.join(jigsawDir(), `${ID}.jpg`));
    assert.equal(statSync(path.join(jigsawDir(), `${ID}.jpg`)).mode & 0o777, 0o600);
    assert.ok(!has(stored, SECRET), 'metadata stripped');
    assert.deepEqual(stored, JPEG);

    const rec = recipientsFile().recipients[0];
    assert.equal(rec.jigsaw.ext, 'jpg');
    assert.equal(rec.jigsaw.size, stored.length);
    assert.equal(rec.photo.ext, 'png');
    assert.deepEqual(rec.futureField, { a: 1 }, 'unknown fields kept');
    assert.equal(rec.token, TOKEN, 'the token never changes');

    assert.deepEqual(json(await api('level', { token: TOKEN })), {
      found: true,
      name: 'Anna',
      greeting: '',
      difficulty: 'normal',
      scene: 'living-room',
      race: true,
      present: { hasPhoto: true },
      jigsaw: { hasPhoto: true },
    });
    assert.equal('jigsaw' in json(await api('level', { token: OTHER })), false, 'another recipient has none');

    const jig = await api('jigsaw', { token: TOKEN });
    assert.equal(jig.status, 200);
    assert.equal(jig.headers['content-type'], 'image/jpeg');
    assert.equal(jig.headers['cache-control'], 'no-store');
    assert.equal(jig.headers['x-content-type-options'], 'nosniff');
    assert.equal(jig.headers['access-control-allow-origin'], undefined);
    assert.deepEqual(jig.body, stored);
    const photo = await api('photo', { token: TOKEN });
    assert.equal(photo.headers['content-type'], 'image/png', 'the present photo endpoint still serves the present photo');
    assert.deepEqual(photo.body, PNG);

    const preview = await fetch(`${base}/admin/recipients/${ID}/jigsaw`, { headers: { Cookie: cookie } });
    assert.equal(preview.status, 200);
    assert.equal(preview.headers.get('content-type'), 'image/jpeg');
    assert.equal((await fetch(`${base}/admin/recipients/${ID}/jigsaw`)).status, 401);
    const page = await (await fetch(`${base}/admin/recipients/${ID}`, { headers: { Cookie: cookie } })).text();
    assert.match(page, /<img class="photo" src="\/admin\/recipients\/0a1b2c3d\/jigsaw" alt="The jigsaw photo for Anna">/);
    assert.match(page, /Remove jigsaw photo/);
    assert.match(await (await fetch(`${base}/admin`, { headers: { Cookie: cookie } })).text(), /no message · photo · jigsaw/);
  });

  it('gives the jigsaw photo only for its own token, and unknown or malformed tokens the same answer', async () => {
    const answers = [];
    for (const body of [{ token: 'AAAAAAAAAAAAAAAAAAAAAA' }, { token: 'short' }, { token: `${TOKEN} ` }, { token: 5 }, {}, { token: OTHER }]) {
      const r = await api('jigsaw', body);
      answers.push([r.status, r.body.toString(), r.headers['content-type'], r.headers['cache-control']]);
    }
    for (const a of answers) assert.deepEqual(a, [404, '{"error":"not_found"}', 'application/json; charset=utf-8', 'no-store']);
    assert.equal((await api('level', { token: 'AAAAAAAAAAAAAAAAAAAAAA' })).body.toString(), '{"found":false}', 'unchanged');
  });

  it('takes the token only from a same-site JSON POST body', async () => {
    const ip = nextIp();
    const get = await raw('GET', `/play/api/jigsaw?token=${TOKEN}`, { 'CF-Connecting-IP': ip });
    assert.equal(get.status, 405);
    assert.equal(get.headers.allow, 'POST');
    const form = await raw('POST', '/play/api/jigsaw', { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': ip }, `token=${TOKEN}`);
    assert.equal(form.status, 415);
    assert.equal((await api('jigsaw', '{"token":')).status, 400);
    assert.equal((await api('jigsaw', JSON.stringify({ token: TOKEN, pad: 'x'.repeat(2000) }))).status, 413);
    assert.equal((await api('jigsaw', { token: TOKEN }, { Origin: 'https://evil.example' })).status, 403);
    assert.equal((await api('jigsaw', { token: TOKEN }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  });

  it('shares the per-client rate limit of the game API', async () => {
    const ip = nextIp();
    for (let i = 0; i < 60; i++) assert.notEqual((await api('jigsaw', { token: 'AAAAAAAAAAAAAAAAAAAAAA' }, { 'CF-Connecting-IP': ip })).status, 429);
    const limited = await api('jigsaw', { token: TOKEN }, { 'CF-Connecting-IP': ip });
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers['retry-after']) > 0);
    assert.equal((await api('level', { token: TOKEN }, { 'CF-Connecting-IP': ip })).status, 429, 'one budget for all endpoints');
    assert.equal((await api('jigsaw', { token: TOKEN })).status, 200, 'another client is not affected');
  });

  it('is reachable on the public name under /play only; the admin jigsaw routes are not', async () => {
    const r = await raw('POST', '/play/api/jigsaw', { Host: PUBLIC, 'Content-Type': 'application/json', 'CF-Connecting-IP': nextIp() }, JSON.stringify({ token: TOKEN }));
    assert.equal(r.status, 200);
    assert.equal(r.headers['content-type'], 'image/jpeg');
    for (const [method, p] of [
      ['POST', '/api/jigsaw'],
      ['GET', `/admin/recipients/${ID}/jigsaw`],
      ['POST', `/admin/recipients/${ID}/jigsaw`],
      ['POST', `/admin/recipients/${ID}/jigsaw/remove`],
    ]) {
      const off = await raw(method, p, { Host: PUBLIC, 'Content-Type': 'application/json', Cookie: cookie }, method === 'POST' ? JSON.stringify({ token: TOKEN }) : undefined);
      assert.equal(off.status, 404, p);
      assert.equal(off.body.length, 0, p);
    }
  });

  it('replaces a jigsaw photo of another type, then removes it without touching the present photo', async () => {
    assert.equal((await upload('jigsaw', PNG, 'j.png')).status, 303);
    assert.deepEqual(readdirSync(jigsawDir()), [`${ID}.png`]);
    assert.equal((await api('jigsaw', { token: TOKEN })).headers['content-type'], 'image/png');
    assert.equal((await adminForm(`/admin/recipients/${ID}/jigsaw/remove`, {})).status, 403);
    assert.equal((await adminForm(`/admin/recipients/${ID}/jigsaw/remove`, { csrf })).status, 303);
    assert.deepEqual(readdirSync(jigsawDir()), []);
    assert.deepEqual(readdirSync(path.join(dataDir, 'photos')), [`${ID}.png`]);
    assert.equal(recipientsFile().recipients[0].jigsaw, undefined);
    assert.equal(recipientsFile().recipients[0].photo.ext, 'png');
    const level = json(await api('level', { token: TOKEN }));
    assert.equal('jigsaw' in level, false);
    assert.deepEqual(level.present, { hasPhoto: true });
    assert.equal((await api('jigsaw', { token: TOKEN })).status, 404);
  });

  it('removing a recipient handles the jigsaw photo like the present photo: the record goes to removed.json, the token stops working', async () => {
    assert.equal((await upload('jigsaw', JPEG, 'j.jpg', true, 'ffff0000')).status, 303);
    assert.equal((await api('jigsaw', { token: OTHER })).status, 200);
    assert.equal((await adminForm('/admin/recipients/ffff0000/remove', { csrf })).status, 303);
    assert.equal((await api('jigsaw', { token: OTHER })).status, 404);
    assert.equal((await api('level', { token: OTHER })).body.toString(), '{"found":false}');
    const removed = JSON.parse(readFileSync(path.join(dataDir, 'removed.json'), 'utf8')).removed;
    assert.equal(removed.at(-1).jigsaw.ext, 'jpg', 'kept for a restore by hand');
    // Like the present photo, the file stays in the data folder, so a restore by hand brings it back.
    assert.ok(existsSync(path.join(jigsawDir(), 'ffff0000.jpg')));
  });
});
