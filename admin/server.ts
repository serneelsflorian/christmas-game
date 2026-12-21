// Local-only admin page: add/remove recipients, generate tokens and QR codes.
// Run with `npm run admin`. Never deployed: nothing in src/ imports this folder,
// so it is not part of the Vite build.
//
// Plain node:http on purpose: a handful of routes, no dependencies to audit.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderConfirmRemove, renderIndex, renderLogin, renderMessage } from './html.ts';
import { qrBaseName, RecipientStore, ValidationError } from './store.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PRIVATE_DIR = path.join(ROOT, 'private');
const ENV_FILE = path.join(ROOT, '.env');
const HOST = '127.0.0.1';
const DEFAULT_SITE_URL = 'https://serneelsflorian.github.io/christmas-game/';

const SESSION_COOKIE = 'admin_sid';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 10;
const MAX_BODY_BYTES = 16 * 1024;

// ---------- configuration ----------

function die(message: string): never {
  console.error(`\nadmin: ${message}\n`);
  process.exit(1);
}

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const PASSWORD = process.env.ADMIN_PASSWORD ?? '';
if (PASSWORD.trim() === '') {
  die(
    'ADMIN_PASSWORD is not set.\n' +
      '  Copy .env.example to .env in the project folder and set ADMIN_PASSWORD to a password of your choice.',
  );
}
if (PASSWORD.length < 8) console.warn('admin: warning: ADMIN_PASSWORD is shorter than 8 characters.');

const PORT = Number(process.env.ADMIN_PORT || 5174);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) die(`ADMIN_PORT "${process.env.ADMIN_PORT}" is not a valid port.`);

function parseSiteUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return die(`SITE_URL "${raw}" is not a valid URL.`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') die('SITE_URL must start with https://');
  if (url.hash || url.search) die('SITE_URL must not contain a # fragment or ? query.');
  return url.href;
}
const SITE_URL = parseSiteUrl(process.env.SITE_URL || DEFAULT_SITE_URL);

const ALLOWED_HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
const ALLOWED_ORIGINS = new Set([...ALLOWED_HOSTS].map((h) => `http://${h}`));

// ---------- auth ----------

const PASSWORD_DIGEST = createHash('sha256').update(PASSWORD).digest();

/** Constant-time check: compares fixed-length digests, so length is not leaked either. */
function passwordMatches(candidate: string): boolean {
  return timingSafeEqual(createHash('sha256').update(candidate).digest(), PASSWORD_DIGEST);
}

const sessions = new Map<string, number>(); // session id -> expiry (ms)
const failedLogins: number[] = []; // timestamps of recent failed logins

function pruneFails(now: number): void {
  while (failedLogins.length > 0 && failedLogins[0] < now - FAIL_WINDOW_MS) failedLogins.shift();
}

function parseCookies(req: IncomingMessage): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }
  return out;
}

function currentSession(req: IncomingMessage): string | null {
  const sid = parseCookies(req).get(SESSION_COOKIE);
  if (!sid) return null;
  const expiry = sessions.get(sid);
  if (expiry === undefined) return null;
  if (expiry < Date.now()) {
    sessions.delete(sid);
    return null;
  }
  return sid;
}

function sessionCookie(sid: string, maxAgeSec: number): string {
  return `${SESSION_COOKIE}=${sid}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}`;
}

// ---------- http helpers ----------

const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  // same-origin (not no-referrer): with no-referrer, browsers send "Origin: null" on POST,
  // which would break the Origin check below.
  'Referrer-Policy': 'same-origin',
  'Cache-Control': 'no-store',
};

function send(
  res: ServerResponse,
  status: number,
  body: string | Buffer,
  type = 'text/html; charset=utf-8',
  extra: Record<string, string> = {},
): void {
  res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), ...extra });
  res.end(body);
}

function redirect(res: ServerResponse, location: string, extra: Record<string, string> = {}): void {
  res.writeHead(303, { ...SECURITY_HEADERS, Location: location, ...extra });
  res.end();
}

function readForm(req: IncomingMessage): Promise<URLSearchParams> {
  return new Promise((resolve, reject) => {
    const type = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (type !== 'application/x-www-form-urlencoded') {
      reject(new HttpError(415, 'Expected a form submission.'));
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'Request too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(new URLSearchParams(Buffer.concat(chunks).toString('utf8'))));
    req.on('error', reject);
  });
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** CSRF protection for POST: SameSite=Strict cookie plus a same-origin check. */
function checkSameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (origin) return ALLOWED_ORIGINS.has(origin);
  const referer = req.headers.referer;
  if (referer) {
    try {
      return ALLOWED_ORIGINS.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }
  return false;
}

// ---------- app ----------

const store = new RecipientStore(PRIVATE_DIR, SITE_URL);

async function indexPage(extra: { error?: string; notice?: string; nameValue?: string } = {}): Promise<string> {
  const recipients = [];
  for (const r of store.list()) {
    recipients.push({ r, url: store.urlFor(r), svg: await store.svgFor(r), file: qrBaseName(r) });
  }
  return renderIndex({ recipients, privateDir: PRIVATE_DIR, ...extra });
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  // Blocks DNS-rebinding: only accept requests addressed to this machine by name.
  if (!ALLOWED_HOSTS.has(req.headers.host ?? '')) {
    send(res, 421, 'Unexpected Host header.', 'text/plain; charset=utf-8');
    return;
  }
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
  const method = req.method ?? 'GET';
  const route = url.pathname;

  if (method === 'POST' && !checkSameOrigin(req)) {
    send(res, 403, 'Cross-origin request refused.', 'text/plain; charset=utf-8');
    return;
  }

  // --- public routes ---
  if (route === '/login') {
    if (method === 'GET') {
      if (currentSession(req)) return redirect(res, '/');
      return send(res, 200, renderLogin());
    }
    if (method === 'POST') {
      const now = Date.now();
      pruneFails(now);
      if (failedLogins.length >= MAX_FAILS) {
        const waitMin = Math.ceil((failedLogins[0] + FAIL_WINDOW_MS - now) / 60000);
        return send(res, 429, renderLogin(`Too many failed attempts. Try again in ${waitMin} minute(s).`));
      }
      const form = await readForm(req);
      if (passwordMatches(form.get('password') ?? '')) {
        failedLogins.length = 0;
        const old = parseCookies(req).get(SESSION_COOKIE);
        if (old) sessions.delete(old);
        const sid = randomBytes(32).toString('base64url');
        sessions.set(sid, now + SESSION_TTL_MS);
        return redirect(res, '/', { 'Set-Cookie': sessionCookie(sid, SESSION_TTL_MS / 1000) });
      }
      failedLogins.push(now);
      // Slow down guessing: 1 s per recent failure, up to 5 s.
      await new Promise((r) => setTimeout(r, Math.min(1000 * failedLogins.length, 5000)));
      return send(res, 401, renderLogin('Wrong password.'));
    }
    return send(res, 405, 'Method not allowed.', 'text/plain; charset=utf-8', { Allow: 'GET, POST' });
  }

  // --- everything below needs a session ---
  const sid = currentSession(req);
  if (!sid) {
    if (method === 'GET' && (route === '/' || route === '/index.html')) return redirect(res, '/login');
    return send(res, 401, 'Not logged in. Open /login first.', 'text/plain; charset=utf-8');
  }

  if (route === '/logout' && method === 'POST') {
    sessions.delete(sid);
    return redirect(res, '/login', { 'Set-Cookie': sessionCookie('', 0) });
  }

  if ((route === '/' || route === '/index.html') && method === 'GET') {
    return send(res, 200, await indexPage());
  }

  if (route === '/recipients' && method === 'POST') {
    const form = await readForm(req);
    const name = form.get('name') ?? '';
    try {
      await store.add(name);
    } catch (err) {
      if (err instanceof ValidationError) return send(res, 400, await indexPage({ error: err.message, nameValue: name }));
      throw err;
    }
    return redirect(res, '/');
  }

  let m = /^\/recipients\/([0-9a-f]{8})\/remove$/.exec(route);
  if (m) {
    const r = store.get(m[1]);
    if (!r) return send(res, 404, renderMessage('Not found', 'No recipient with that id.'));
    if (method === 'GET') return send(res, 200, renderConfirmRemove(r));
    if (method === 'POST') {
      await store.remove(r.id);
      return redirect(res, '/');
    }
  }

  m = /^\/qr\/([0-9a-f]{8})\.(svg|png)$/.exec(route);
  if (m && method === 'GET') {
    const r = store.get(m[1]);
    if (!r) return send(res, 404, 'Not found.', 'text/plain; charset=utf-8');
    const download: Record<string, string> = url.searchParams.has('download')
      ? { 'Content-Disposition': `attachment; filename="${qrBaseName(r)}.${m[2]}"` }
      : {};
    if (m[2] === 'svg') return send(res, 200, await store.svgFor(r), 'image/svg+xml; charset=utf-8', download);
    return send(res, 200, await store.pngFor(r), 'image/png', download);
  }

  if (route === '/sheet' && method === 'GET') {
    const download: Record<string, string> = url.searchParams.has('download')
      ? { 'Content-Disposition': 'attachment; filename="qr-sheet.html"' }
      : {};
    return send(res, 200, await store.sheetHtml(), 'text/html; charset=utf-8', download);
  }

  send(res, 404, renderMessage('Not found', 'There is nothing here.'));
}

try {
  await store.init();
} catch (err) {
  die((err as Error).message);
}

const server = createServer((req, res) => {
  handle(req, res).catch((err: unknown) => {
    if (err instanceof HttpError) {
      if (!res.headersSent) send(res, err.status, err.message, 'text/plain; charset=utf-8');
      return;
    }
    console.error(err);
    if (!res.headersSent) send(res, 500, renderMessage('Error', 'Something went wrong. See the terminal.'));
    else res.end();
  });
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') die(`port ${PORT} is already in use. Set ADMIN_PORT in .env to use another port.`);
  die(err.message);
});

server.listen(PORT, HOST, () => {
  console.log(`Christmas game admin running at http://${HOST}:${PORT}/  (only reachable from this computer)`);
  console.log(`Recipient data and QR files: ${PRIVATE_DIR}`);
  console.log(`QR codes point to: ${SITE_URL}#<token>`);
  console.log('Press Ctrl+C to stop.');
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close();
    server.closeAllConnections();
    process.exit(0);
  });
}
