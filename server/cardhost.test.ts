// Run with `npm test`. F19: card hosts. The host configuration (server/hosts.ts: public names, allowed
// hosts, POST origins, refused configurations), the per-recipient card host in the store (old files,
// QR files and sheet rewritten on a change, token kept) and, against a real server process, the admin
// form, the game on every public name and the redirect of the old name.

import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { connect, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { checkCard } from './cards.ts';
import { cardHostIdOf, HostConfigError, resolveHosts, type HostEnv } from './hosts.ts';
import { cardHostOf, qrBaseName, RecipientStore, type Recipient } from './store.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOKEN = 'q8KxZ0vR3mTfLw9JpYc2aA';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGPkEpFjYGBgYmBgYGBgAAAC5gBAXKUgWwAAAABJRU5ErkJggg==', 'base64');

const PROD: HostEnv = {
  PUBLIC_HOST: 'christmas-card.scaffoldes.be',
  PUBLIC_ALIASES: 'steven-card.scaffoldes.be,nestchristmas.scaffoldes.be',
  CARD_HOSTS: 'steven-card=steven-card.scaffoldes.be',
  REDIRECT_HOSTS: 'nestchristmas.scaffoldes.be',
  ALLOWED_HOSTS: 'christmas-card-admin.scaffoldes.be',
};
const PROD_BASE = 'https://christmas-card.scaffoldes.be/play/';
const ADMIN_HOST = 'christmas-card-admin.scaffoldes.be';

describe('host configuration (server/hosts.ts)', () => {
  it('locks every public name, allows every name, and posts admin forms only from the private name', () => {
    const h = resolveHosts(PROD, PROD_BASE, ADMIN_HOST, 3000);
    assert.deepEqual([...h.publicNames], ['christmas-card.scaffoldes.be', 'steven-card.scaffoldes.be', 'nestchristmas.scaffoldes.be']);
    assert.deepEqual(
      [...h.allowedHosts].sort(),
      ['christmas-card-admin.scaffoldes.be', 'christmas-card.scaffoldes.be', 'nestchristmas.scaffoldes.be', 'steven-card.scaffoldes.be'],
    );
    assert.deepEqual([...h.allowedOrigins], ['https://christmas-card-admin.scaffoldes.be']);
    assert.deepEqual(h.warnings, []);
  });

  it('builds the second card link from PUBLIC_BASE_URL with its own name (scheme, port and path kept)', () => {
    const h = resolveHosts({ ...PROD, ALLOWED_HOSTS: 'localhost:8080' }, 'http://christmas-card.scaffoldes.be:8080/play/', null, 8080);
    assert.equal(h.cardSites['christmas-card'], 'http://christmas-card.scaffoldes.be:8080/play/');
    assert.equal(h.cardSites['steven-card'], 'http://steven-card.scaffoldes.be:8080/play/');
    assert.equal(h.redirectOrigin, 'http://christmas-card.scaffoldes.be:8080');
    assert.ok(h.allowedHosts.has('steven-card.scaffoldes.be:8080'), 'the host of every card link is allowed');
    assert.ok(![...h.allowedOrigins].some((o) => /card|nestchristmas/.test(o)), 'an http public base is still no POST origin');
    assert.ok(h.allowedOrigins.has('http://localhost:8080'));
  });

  it('keeps local use as before: one link, no public names, local origins over http', () => {
    const h = resolveHosts({}, 'http://localhost:5174/play/', null, 5174);
    assert.deepEqual([...h.publicNames], []);
    assert.deepEqual([...h.redirectHosts], []);
    assert.equal(h.cardSites['steven-card'], 'http://localhost:5174/play/');
    assert.deepEqual([...h.allowedHosts], ['localhost:5174', '127.0.0.1:5174']);
    assert.ok(h.allowedOrigins.has('http://127.0.0.1:5174'));
    assert.deepEqual(h.warnings, []);
  });

  it('refuses a PUBLIC_HOST equal to the private name, with or without a port', () => {
    for (const app of ['a.example', 'a.example:8443']) {
      assert.throws(() => resolveHosts({ PUBLIC_HOST: 'a.example' }, 'https://a.example/play/', app, 1), /PUBLIC_HOST a\.example is the private name/, app);
    }
  });

  it('warns when a card host is missing or PUBLIC_BASE_URL is on an alias other than PUBLIC_HOST', () => {
    const missing = resolveHosts({ PUBLIC_HOST: 'christmas-card.scaffoldes.be' }, PROD_BASE, null, 1);
    assert.equal(missing.cardSites['steven-card'], PROD_BASE);
    assert.equal(missing.warnings.length, 1);
    const onAlias = resolveHosts({ ...PROD, CARD_HOSTS: '' }, 'https://steven-card.scaffoldes.be/play/', ADMIN_HOST, 1);
    assert.equal(onAlias.redirectOrigin, 'https://steven-card.scaffoldes.be');
    assert.equal(onAlias.warnings.length, 2);
  });

  it('accepts a plain alias: locked and allowed, neither card host nor redirect (cut-over step 1)', () => {
    const h = resolveHosts({ ...PROD, REDIRECT_HOSTS: '' }, PROD_BASE, ADMIN_HOST, 3000);
    assert.deepEqual([...h.redirectHosts], []);
    assert.ok(h.publicNames.includes('nestchristmas.scaffoldes.be'));
    assert.ok(h.allowedHosts.has('nestchristmas.scaffoldes.be'));
    assert.deepEqual(h.warnings, []);
  });

  it('normalises ALLOWED_HOSTS entries (case, trailing dot; port kept) and refuses malformed ones', () => {
    const h = resolveHosts({ ALLOWED_HOSTS: ' Example.COM.:8080 ,a.example.,[::1]:5174,127.0.0.1:5174' }, 'http://localhost:5174/play/', null, 5174);
    for (const want of ['example.com:8080', 'a.example', '[::1]:5174', '127.0.0.1:5174']) assert.ok(h.allowedHosts.has(want), want);
    assert.ok(h.allowedOrigins.has('http://[::1]:5174'));
    for (const bad of ['https://a.example', 'a.example/play', 'a b', 'a.example:99999', 'a.example:x', ':8080', '[zz]:1']) {
      assert.throws(() => resolveHosts({ ALLOWED_HOSTS: bad }, 'http://localhost:5174/play/', null, 5174), (err: unknown) => err instanceof HostConfigError && /ALLOWED_HOSTS: .* is not host or host:port/.test(err.message), bad);
    }
  });

  it('refuses configurations that would leave a name unlocked or a card pointing nowhere', () => {
    const bad: [HostEnv, RegExp][] = [
      [{ PUBLIC_ALIASES: 'steven-card.scaffoldes.be' }, /need PUBLIC_HOST/],
      [{ CARD_HOSTS: 'steven-card=steven-card.scaffoldes.be' }, /need PUBLIC_HOST/],
      [{ ...PROD, PUBLIC_ALIASES: 'steven-card.scaffoldes.be' }, /REDIRECT_HOSTS: nestchristmas.scaffoldes.be is not in PUBLIC_ALIASES/],
      [{ ...PROD, PUBLIC_ALIASES: 'nestchristmas.scaffoldes.be' }, /CARD_HOSTS: steven-card=steven-card.scaffoldes.be is not a public name/],
      [{ ...PROD, CARD_HOSTS: 'steven-card=nestchristmas.scaffoldes.be' }, /only redirects/],
      [{ ...PROD, CARD_HOSTS: 'christmas-card=steven-card.scaffoldes.be' }, /default card host/],
      [{ ...PROD, CARD_HOSTS: 'bob-card=steven-card.scaffoldes.be' }, /is not <card host>=<name>/],
      [{ ...PROD, CARD_HOSTS: 'steven-card' }, /is not <card host>=<name>/],
      [{ ...PROD, PUBLIC_ALIASES: 'https://steven-card.scaffoldes.be' }, /not a host name/],
      [{ ...PROD, PUBLIC_ALIASES: 'steven-card.scaffoldes.be:443' }, /not a host name/],
      [{ ...PROD, PUBLIC_ALIASES: `${ADMIN_HOST},steven-card.scaffoldes.be,nestchristmas.scaffoldes.be` }, /private name/],
      [{ ...PROD, PUBLIC_ALIASES: 'christmas-card.scaffoldes.be' }, /already PUBLIC_HOST/],
      [{ ...PROD, PUBLIC_ALIASES: 'a.example,a.example' }, /twice/],
    ];
    for (const [env, message] of bad) {
      assert.throws(() => resolveHosts(env, PROD_BASE, ADMIN_HOST, 3000), (err: unknown) => err instanceof HostConfigError && message.test(err.message), JSON.stringify(env));
    }
    // PUBLIC_BASE_URL (the default card links and the redirect target) must be on a public name that serves the game.
    const badBase: [string, RegExp][] = [
      [`https://${ADMIN_HOST}/play/`, /is the private name \(APP_BASE_URL\)/],
      ['https://other.example/play/', /is not a public name/],
      ['https://nestchristmas.scaffoldes.be/play/', /is a redirect host .* loop/],
    ];
    for (const [base, message] of badBase) {
      assert.throws(() => resolveHosts(PROD, base, ADMIN_HOST, 3000), (err: unknown) => err instanceof HostConfigError && message.test(err.message), base);
    }
  });
});

describe('card host in the store (server/store.ts)', () => {
  const SITES = { 'steven-card': 'https://steven-card.example/play/' };
  const OLD_FILE = JSON.stringify({ version: 1, recipients: [{ id: '0a1b2c3d', name: 'Anna', token: TOKEN, createdAt: '2026-12-20T10:00:00.000Z' }] }, null, 2) + '\n';
  let dir: string;
  const file = () => path.join(dir, 'recipients.json');
  before(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'cardhost-store-'));
    writeFileSync(file(), OLD_FILE);
  });
  after(() => rmSync(dir, { recursive: true, force: true }));

  it('reads a missing or unknown card host as christmas-card', () => {
    const r: Recipient = { id: '0a1b2c3d', name: 'A', token: TOKEN, createdAt: '' };
    for (const v of [undefined, null, 42, 'bob-card', 'Steven-card', {}]) assert.equal(cardHostOf({ ...r, cardHost: v }), 'christmas-card', String(v));
    assert.equal(cardHostOf({ ...r, cardHost: 'steven-card' }), 'steven-card');
    assert.equal(cardHostIdOf('steven-card'), 'steven-card');
  });

  it('loads a pre-F19 file unchanged and links it to the default card host', async () => {
    const store = new RecipientStore(dir, 'https://christmas-card.example/play/', SITES);
    await store.init();
    assert.equal(readFileSync(file(), 'utf8'), OLD_FILE, 'the file is not touched');
    assert.equal(store.urlFor(store.get('0a1b2c3d')!), `https://christmas-card.example/play/#${TOKEN}`);
  });

  it('switches the card host: same token, new link, QR files, sheet and cards rewritten', async () => {
    const store = new RecipientStore(dir, 'https://christmas-card.example/play/', SITES);
    await store.init();
    const qrSvg = path.join(dir, 'qr', `${qrBaseName(store.get('0a1b2c3d')!)}.svg`);
    const before = readFileSync(qrSvg, 'utf8');
    const cardsBefore = readFileSync(path.join(dir, 'cards.html'), 'utf8');
    const next = await store.updateLevel('0a1b2c3d', { greeting: '', difficulty: 'normal', message: '', from: '', cardHost: 'steven-card' });
    assert.equal(next.token, TOKEN);
    assert.equal(next.cardHost, 'steven-card');
    const data = JSON.parse(readFileSync(file(), 'utf8'));
    assert.equal(data.version, 1);
    assert.equal(data.recipients[0].token, TOKEN);
    assert.equal(data.recipients[0].cardHost, 'steven-card');
    const url = `https://steven-card.example/play/#${TOKEN}`;
    assert.equal(store.urlFor(next), url);
    const after = readFileSync(qrSvg, 'utf8');
    assert.notEqual(after, before, 'the QR file on disk is regenerated');
    assert.equal(after, await QRCode.toString(url, { errorCorrectionLevel: 'Q', margin: 4, type: 'svg' }));
    assert.match(readFileSync(path.join(dir, 'qr-sheet.html'), 'utf8'), /steven-card\.example\/play\/#q8Kx/);
    assert.doesNotMatch(readFileSync(path.join(dir, 'qr-sheet.html'), 'utf8'), /christmas-card\.example\/play\/#/);
    assert.notEqual(readFileSync(path.join(dir, 'cards.html'), 'utf8'), cardsBefore, 'the saved cards carry the new QR code');

    // A later save without a card host (an older form) keeps it; an unknown one is refused and changes nothing.
    await store.updateLevel('0a1b2c3d', { greeting: 'Hi', difficulty: 'normal', message: '', from: '' });
    await assert.rejects(store.updateLevel('0a1b2c3d', { greeting: '', difficulty: 'normal', message: '', from: '', cardHost: 'bob-card' }), /Unknown card host/);
    assert.equal(JSON.parse(readFileSync(file(), 'utf8')).recipients[0].cardHost, 'steven-card');

    await store.updateLevel('0a1b2c3d', { greeting: '', difficulty: 'normal', message: '', from: '', cardHost: 'christmas-card' });
    assert.equal(readFileSync(qrSvg, 'utf8'), before, 'back on christmas-card: the original QR code again');
  });

  it('stores a card host on add only when given', async () => {
    const store = new RecipientStore(dir, 'https://christmas-card.example/play/', SITES);
    await store.init();
    assert.equal('cardHost' in (await store.add('Bram')), false);
    assert.equal((await store.add('Cas', null, 'steven-card')).cardHost, 'steven-card');
    await assert.rejects(store.add('Dirk', null, 'nestchristmas'), /Unknown card host/);
    assert.equal(store.list().length, 3);
  });

  it('keeps the production links of both card hosts version 5 QR codes without card problems', () => {
    for (const site of [PROD_BASE, 'https://steven-card.scaffoldes.be/play/']) {
      assert.deepEqual(checkCard({ name: 'Charlotte Vandenberg', url: `${site}#${TOKEN}` }).problems, [], site);
    }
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
  body: string;
}

describe('card hosts on a running server', () => {
  const MAIN = 'christmas-card.example';
  const STEVEN = 'steven-card.example';
  const OLD = 'nestchristmas.example';
  const password = 'test-password-for-card-hosts-1234';
  const ID = '0a1b2c3d';
  let child: ChildProcess;
  let port = 0;
  let local = '';
  let dataDir: string;
  let cookie = '';
  let csrf = '';
  let ip = 0;

  before(async () => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'cardhost-test-'));
    mkdirSync(path.join(dataDir, 'jigsaw'), { recursive: true });
    writeFileSync(path.join(dataDir, 'jigsaw', `${ID}.png`), PNG);
    writeFileSync(
      path.join(dataDir, 'recipients.json'),
      JSON.stringify({
        version: 1,
        recipients: [{ id: ID, name: 'Anna', token: TOKEN, createdAt: '2026-12-20T10:00:00.000Z', jigsaw: { ext: 'png', size: PNG.length, updatedAt: '' } }],
      }),
    );
    port = await freePort();
    local = `127.0.0.1:${port}`;
    child = spawn(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', 'server/index.ts'], {
      cwd: ROOT,
      env: {
        PATH: process.env.PATH,
        ADMIN_PASSWORD: password,
        DATA_DIR: dataDir,
        PORT: String(port),
        HOST: '127.0.0.1',
        PUBLIC_BASE_URL: `https://${MAIN}/play/`,
        PUBLIC_HOST: MAIN,
        PUBLIC_ALIASES: `${STEVEN},${OLD}`,
        CARD_HOSTS: `steven-card=${STEVEN}`,
        REDIRECT_HOSTS: OLD,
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
    const login = await raw('POST', '/admin/login', { Origin: `http://${local}`, 'Content-Type': 'application/x-www-form-urlencoded' }, `password=${password}`);
    assert.equal(login.status, 303);
    cookie = String(login.headers['set-cookie']).split(';')[0];
    csrf = /name="csrf" value="([^"]+)"/.exec((await raw('GET', '/admin', { Cookie: cookie })).body)![1];
  });

  after(() => {
    child?.kill('SIGTERM');
    rmSync(dataDir, { recursive: true, force: true });
  });

  function raw(method: string, p: string, headers: Record<string, string>, body?: string): Promise<Raw> {
    return new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port, method, path: p, headers: { Host: local, ...headers } }, (res) => {
        let data = '';
        res.on('data', (d: Buffer) => (data += d.toString('latin1')));
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body: data }));
      });
      req.on('error', reject);
      req.end(body);
    });
  }

  const api = (host: string, endpoint: string, token = TOKEN) =>
    raw('POST', `/play/api/${endpoint}`, { Host: host, Origin: `https://${host}`, 'Content-Type': 'application/json', 'CF-Connecting-IP': `198.51.100.${++ip}` }, JSON.stringify({ token }));

  const saveLevel = (fields: Record<string, string>, origin = `http://${local}`, host = local) =>
    raw('POST', `/admin/recipients/${ID}`, { Host: host, Origin: origin, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, new URLSearchParams({ csrf, greeting: '', difficulty: 'normal', message: '', from: '', ...fields }).toString());

  it('shows the card host picker, christmas-card checked for a recipient without one', async () => {
    const page = (await raw('GET', `/admin/recipients/${ID}`, { Cookie: cookie })).body;
    assert.match(page, /<legend>Card host<\/legend>/);
    assert.match(page, /name="cardHost" value="christmas-card" checked/);
    assert.match(page, /name="cardHost" value="steven-card">/);
    assert.match(page, /steven-card\.example/);
    assert.match((await raw('GET', '/admin', { Cookie: cookie })).body, new RegExp(`https://${MAIN}/play/#${TOKEN}`));
  });

  it('sets the card host from the admin: same token, steven-card link and QR', async () => {
    const svgBefore = (await raw('GET', `/admin/qr/${ID}.svg`, { Cookie: cookie })).body;
    const save = await saveLevel({ cardHost: 'steven-card' });
    assert.equal(save.status, 303);
    const data = JSON.parse(readFileSync(path.join(dataDir, 'recipients.json'), 'utf8'));
    assert.equal(data.recipients[0].token, TOKEN);
    assert.equal(data.recipients[0].cardHost, 'steven-card');
    const index = (await raw('GET', '/admin', { Cookie: cookie })).body;
    assert.match(index, new RegExp(`https://${STEVEN}/play/#${TOKEN}`));
    assert.doesNotMatch(index, new RegExp(`https://${MAIN}/play/#`));
    const svgAfter = (await raw('GET', `/admin/qr/${ID}.svg`, { Cookie: cookie })).body;
    assert.notEqual(svgAfter, svgBefore);
    assert.equal(svgAfter, await QRCode.toString(`https://${STEVEN}/play/#${TOKEN}`, { errorCorrectionLevel: 'Q', margin: 4, type: 'svg' }));
    assert.match((await raw('GET', '/admin/sheet', { Cookie: cookie })).body, new RegExp(`https://${STEVEN}/play/#${TOKEN}`));
    assert.match((await raw('GET', `/admin/recipients/${ID}`, { Cookie: cookie })).body, /name="cardHost" value="steven-card" checked/);
  });

  it('refuses an unknown card host and a save from a public name', async () => {
    const bad = await saveLevel({ cardHost: 'nestchristmas' });
    assert.equal(bad.status, 400);
    assert.match(bad.body, /Unknown card host/);
    for (const name of [MAIN, STEVEN, OLD]) {
      const cross = await saveLevel({ cardHost: 'christmas-card' }, `https://${name}`);
      assert.equal(cross.status, 403, `Origin ${name}`);
      const onPublic = await saveLevel({ cardHost: 'christmas-card' }, `https://${name}`, name);
      assert.equal(onPublic.status, 404, `Host ${name}`);
      assert.equal(onPublic.body, '');
    }
    assert.equal(JSON.parse(readFileSync(path.join(dataDir, 'recipients.json'), 'utf8')).recipients[0].cardHost, 'steven-card');
  });

  it('adds a recipient with a card host from the add form', async () => {
    const add = await raw('POST', '/admin/recipients', { Origin: `http://${local}`, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, new URLSearchParams({ csrf, name: 'Bram', cardHost: 'steven-card' }).toString());
    assert.equal(add.status, 303);
    const bram = JSON.parse(readFileSync(path.join(dataDir, 'recipients.json'), 'utf8')).recipients.find((r: Recipient) => r.name === 'Bram');
    assert.equal(bram.cardHost, 'steven-card');
  });

  it('answers the token on every public name: level, game page and jigsaw photo', async () => {
    for (const name of [MAIN, STEVEN]) {
      const level = await api(name, 'level');
      assert.equal(level.status, 200, name);
      assert.equal(JSON.parse(level.body).name, 'Anna');
      const jig = await api(name, 'jigsaw');
      assert.equal(jig.status, 200, name);
      assert.equal(jig.headers['content-type'], 'image/png');
      assert.equal(JSON.parse((await api(name, 'level', 'AAAAAAAAAAAAAAAAAAAAAA')).body).found, false);
      // dist/ may not be built in CI: the game page is either served or a plain 404, never the guard's empty one.
      const page = await raw('GET', '/play/', { Host: name });
      assert.ok(page.status === 200 || (page.status === 404 && page.body !== ''), `${name} /play/ ${page.status}`);
    }
  });

  it('locks every public name to /play', async () => {
    for (const name of [MAIN, STEVEN, OLD]) {
      for (const p of ['/', '/admin', '/admin/login', '/healthz', `/admin/qr/${ID}.svg`]) {
        const res = await raw('GET', p, { Host: name, Cookie: cookie });
        assert.equal(res.status, 404, `${name}${p}`);
        assert.equal(res.body, '');
      }
    }
  });

  it('redirects /play on the old name to the main name, path and query kept', async () => {
    for (const [p, want] of [
      ['/play/', `https://${MAIN}/play/`],
      ['/play', `https://${MAIN}/play`],
      ['/play/?coach', `https://${MAIN}/play/?coach`],
      ['/play/assets/x.js?v=1', `https://${MAIN}/play/assets/x.js?v=1`],
    ]) {
      const res = await raw('GET', p, { Host: OLD });
      assert.equal(res.status, 301, p);
      assert.equal(res.headers.location, want);
    }
    const api = await raw('POST', '/play/api/level', { Host: OLD, 'Content-Type': 'application/json' }, JSON.stringify({ token: TOKEN }));
    assert.equal(api.status, 301);
    assert.ok(!api.body.includes('Anna'), 'no level answer on the old name');
    assert.equal((await raw('GET', '/play//evil.example/', { Host: OLD })).headers.location, `https://${MAIN}/play//evil.example/`);
  });

  // A real request on the wire: node:http would not send two Host headers, so the bytes go out by hand.
  const wire = (head: string): Promise<string> =>
    new Promise((resolve, reject) => {
      const sock = connect(port, '127.0.0.1', () => sock.end(head));
      let data = '';
      sock.on('data', (d: Buffer) => (data += d.toString('latin1')));
      sock.on('end', () => resolve(data));
      sock.on('error', reject);
    });

  it('answers 400 to a request with more than one Host header, before the guard and the routing', async () => {
    for (const [first, second] of [[local, MAIN], [MAIN, local], [local, local], [OLD, MAIN]]) {
      const answer = await wire(`GET /admin/login HTTP/1.1\r\nHost: ${first}\r\nhost: ${second}\r\nConnection: close\r\n\r\n`);
      assert.match(answer, /^HTTP\/1\.1 400 /, `${first} + ${second}`);
      assert.doesNotMatch(answer, /Christmas game admin|Location:/i);
    }
    assert.match(await wire(`GET /admin/login HTTP/1.1\r\nHost: ${local}\r\nConnection: close\r\n\r\n`), /^HTTP\/1\.1 200 /, 'one Host: served');
  });

  it('still answers 421 for a name it does not know', async () => {
    assert.equal((await raw('GET', '/play/', { Host: 'unknown.example' })).status, 421);
  });
});
