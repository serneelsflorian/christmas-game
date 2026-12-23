// Run with `npm test`. The print cards (server/cards.ts): name rule, QR settings, escaping, pagination,
// and, against a real server process, that the route and its fonts exist only on the private name.

import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { request } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { cardQr, fitName, NAME_FIT_MARGIN_MM, renderCards } from './cards.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROD_URL = 'https://christmas-card.scaffoldes.be/play/#q8KxZ0vR3mTfLw9JpYc2aA';

describe('runtime dependencies', () => {
  it('has @fontsource/fredoka in dependencies, not devDependencies (the runner image omits dev deps)', () => {
    const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as Record<string, Record<string, string> | undefined>;
    assert.ok(pkg.dependencies?.['@fontsource/fredoka'], 'in dependencies');
    assert.equal(pkg.devDependencies?.['@fontsource/fredoka'], undefined, 'not in devDependencies');
    const lock = JSON.parse(readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8')) as { packages: Record<string, { dev?: boolean }> };
    assert.notEqual(lock.packages['node_modules/@fontsource/fredoka']?.dev, true, 'lockfile does not mark it dev');
  });
});

describe('card name rule (docs/design/card.md section 5)', () => {
  it('keeps short and accented names at 24 pt on the design baseline', () => {
    for (const name of ['Jo', 'Mémé Ghislaine', 'Lotte & Bram']) {
      const fit = fitName(name);
      assert.equal(fit.pt, 24, name);
      assert.equal(fit.y, 59.6, name);
      assert.deepEqual(fit.problems, [], name);
    }
  });

  it('shrinks a wide name to 79 mm and moves it up, as measured in the design', () => {
    const fit = fitName('Charlotte Vandenberg');
    assert.ok(fit.pt > 18.9 && fit.pt < 19.5, String(fit.pt)); // design: 19.3 pt
    assert.ok(Math.abs((fit.width24 * fit.pt) / 24 - (79 - NAME_FIT_MARGIN_MM)) < 1e-6); // 0.2 mm safety margin
    assert.ok(fit.y < 59.6 && fit.y > 58.9, String(fit.y)); // design: 59.05
    assert.equal(fit.squeezed, false);
    assert.deepEqual(fit.problems, []);
    const gijs = fitName('Gijs Pjotr Jongejan');
    assert.ok(Math.abs(gijs.pt - 21.9) < 0.15, String(gijs.pt));
  });

  it('flags names over 20 characters and squeezes what does not fit at 14 pt', () => {
    const long = fitName('Marie-Josée Vanderpypen');
    assert.equal(long.chars, 23);
    assert.equal(long.problems.length, 1);
    const wide = fitName('W'.repeat(20));
    assert.equal(wide.pt, 14);
    assert.equal(wide.squeezed, true);
    assert.equal(wide.problems.length, 1);
  });

  it('flags characters the card font does not have', () => {
    const fit = fitName('Anna 🎄');
    assert.deepEqual(fit.missing, ['🎄']);
    assert.equal(fit.problems.length, 1);
  });
});

describe('card QR code (section 6)', () => {
  it('is version 5 (37 modules), ECC M, for the 65-character production link', () => {
    assert.equal(PROD_URL.length, 65);
    const qr = cardQr(PROD_URL);
    assert.equal(qr.version, 5);
    assert.equal(qr.modules, 37);
    // first run starts after the 4-module quiet zone (finder pattern at the top-left)
    assert.match(qr.path, /^M4 4h7v1h-7z/);
  });

  it('falls back to a bigger version for a link too long for v5-M, and says so', () => {
    const page = renderCards([{ name: 'Anna', url: `https://example.org/${'x'.repeat(80)}#t` }], { fonts: 'link' });
    assert.ok(page.checks[0].qr.version > 5);
    assert.match(page.html, /Do not print yet/);
  });
});

describe('print page', () => {
  const items = ['Anna', 'Mémé Ghislaine', '<script>alert(1)</script>', 'Charlotte Vandenberg', 'Marie-Josée Vanderpypen', 'Jo'].map(
    (name, i) => ({ name, url: `https://christmas-card.scaffoldes.be/play/#${String(i).repeat(22)}` }),
  );
  const { html } = renderCards(items, { fonts: 'link' });

  it('makes one A4 sheet per 4 cards, cut marks on each sheet', () => {
    assert.equal(html.match(/<div class="sheet">/g)?.length, 2);
    assert.equal(html.match(/<svg class="card /g)?.length, 6);
    assert.equal(html.match(/<svg class="marks"/g)?.length, 2);
    assert.match(html, /@page \{ size: A4 portrait; margin: 0; \}/);
  });

  it('escapes names and has no script and no external resource', () => {
    assert.doesNotMatch(html, /<script/i);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    // the only absolute URLs are SVG namespace names (not fetched)
    assert.doesNotMatch(html.replaceAll('xmlns="http://www.w3.org/2000/svg"', ''), /https?:\/\/|\/\/[a-z]/i);
    assert.doesNotMatch(html, /\{\{\w+\}\}/);
  });

  it('warns about the over-long name on screen only', () => {
    assert.match(html, /Do not print yet:.*Marie-Josée Vanderpypen/s);
    assert.match(html, /@media print \{[^@]*\.help, \.warn \{ display: none !important; \}/);
  });

  it('embeds the fonts in the saved copy', () => {
    const saved = renderCards(items.slice(0, 1), { fonts: 'embed' }).html;
    assert.equal(saved.match(/src: url\(data:font\/woff2;base64,/g)?.length, 6);
    assert.doesNotMatch(saved, /\/admin\/fonts\//);
  });
});

// ---------- a real server: login, print route, fonts, and the public name ----------

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });

describe('print route on a running server', () => {
  const PUBLIC = 'card.example';
  const password = 'test-password-for-cards-1234';
  let child: ChildProcess;
  let base: string;
  let host: string;
  let dataDir: string;
  let cookie = '';

  before(async () => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'cards-test-'));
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
    const csrf = /name="csrf" value="([^"]+)"/.exec(index)![1];
    for (const name of ['Anna', '<img src=x onerror=alert(1)>']) {
      const add = await fetch(`${base}/admin/recipients`, {
        method: 'POST',
        redirect: 'manual',
        headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ csrf, name }),
      });
      assert.equal(add.status, 303);
    }
  });

  after(() => {
    child?.kill('SIGTERM');
    rmSync(dataDir, { recursive: true, force: true });
  });

  // fetch() does not let a caller set Host, so the public-name requests use node:http.
  const get = (p: string, headers: Record<string, string>): Promise<{ status: number; body: string }> =>
    new Promise((resolve, reject) => {
      const u = new URL(p, base);
      const req = request({ host: u.hostname, port: u.port, path: u.pathname + u.search, headers }, (res) => {
        let body = '';
        res.on('data', (d: Buffer) => (body += d));
        res.on('end', () => resolve({ status: res.statusCode!, body }));
      });
      req.on('error', reject);
      req.end();
    });

  it('is there on the private name (control for the public-name test)', async () => {
    assert.equal((await get('/admin/cards', { Host: host, Cookie: cookie })).status, 200);
  });

  it('needs a login', async () => {
    const res = await fetch(`${base}/admin/cards`, { redirect: 'manual' });
    assert.equal(res.status, 401);
    assert.equal((await fetch(`${base}/admin/fonts/fredoka-latin-600-normal.woff2`)).status, 401);
  });

  it('serves the cards with a strict CSP and the fonts from /admin/fonts/', async () => {
    const res = await fetch(`${base}/admin/cards`, { headers: { Cookie: cookie } });
    assert.equal(res.status, 200);
    const csp = res.headers.get('content-security-policy')!;
    assert.match(csp, /default-src 'none'/);
    assert.match(csp, /font-src 'self'/);
    assert.doesNotMatch(csp, /script-src|https?:/);
    const html = await res.text();
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.doesNotMatch(html, /<img/);
    const font = await fetch(`${base}/admin/fonts/fredoka-latin-600-normal.woff2`, { headers: { Cookie: cookie } });
    assert.equal(font.status, 200);
    assert.equal(font.headers.get('content-type'), 'font/woff2');
    const bad = await fetch(`${base}/admin/fonts/..%2fpackage.json`, { headers: { Cookie: cookie } });
    assert.equal(bad.status, 404);
    const slash = await fetch(`${base}/admin/fonts/fredoka-latin-600-normal.woff2/`, { headers: { Cookie: cookie } });
    assert.equal(slash.status, 404);
  });

  it('offers the self-contained copy as a download and keeps it in DATA_DIR', async () => {
    const res = await fetch(`${base}/admin/cards?download=1`, { headers: { Cookie: cookie } });
    assert.equal(res.headers.get('content-disposition'), 'attachment; filename="cards.html"');
    assert.match(res.headers.get('content-security-policy')!, /default-src 'none'.*font-src data:/);
    const body = await res.text();
    assert.match(body, /data:font\/woff2;base64,/);
    assert.equal(readFileSync(path.join(dataDir, 'cards.html'), 'utf8'), body);
  });

  it('answers an empty 404 on the public name, logged in or not', async () => {
    for (const p of ['/admin/cards', '/admin/cards?download=1', '/admin/fonts/fredoka-latin-600-normal.woff2']) {
      for (const headers of [{ Host: PUBLIC }, { Host: host, 'X-Forwarded-Host': PUBLIC }] as Record<string, string>[]) {
        const res = await get(p, { ...headers, Cookie: cookie });
        assert.equal(res.status, 404, `${p} ${JSON.stringify(headers)}`);
        assert.equal(res.body, '');
      }
    }
  });
});
