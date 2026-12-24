// The game server: serves the built game (dist/) under /play/ and a password-protected
// admin under /admin to add/remove recipients and get their tokens and QR codes.
//
// Run with `npm run build && npm start` (or `npm run admin`), or in Docker / on the
// Scaffoldes platform (docker-compose.platform.yml).
// Plain node:http on purpose: a handful of routes, no framework to audit.
// Nothing in src/ imports this folder, so it is never part of the Vite bundle.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { open, readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { isIP } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDE_PICTURES } from './foldingGuide.ts';
import { renderConfirmClearRace, renderConfirmRemove, renderConfirmRemoveTime, renderEdit, renderFolding, renderIndex, renderLogin, renderMessage } from './html.ts';
import { HostConfigError, resolveHosts, type HostConfig } from './hosts.ts';
import { GAME_PATH, isOffListInternetRequest, rateKey } from './internet.ts';
import { RateLimit } from './limit.ts';
import { MultipartError, multipartBoundary, parseMultipart } from './multipart.ts';
import { cleanPhoto, PHOTO_MAX_BYTES, PhotoError } from './photo.ts';
import { printPdf, printWarnings } from './printCard.ts';
import { PRINT_FIELDS, type PrintField } from './printTexts.ts';
import { boardFor, isRaceMs, RaceStore } from './race.ts';
import { createStaticHandler, notFound, slashRedirectLocation } from './static.ts';
import { type ImageKind, levelOf, qrBaseName, raceOf, type Recipient, RecipientStore, ValidationError } from './store.ts';
import { sceneThumb } from './sceneThumb.ts';
import { isCardSceneId } from '../src/sceneList.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = path.join(ROOT, 'dist');
const ENV_FILE = path.join(ROOT, '.env');
// F11: scene thumbnails for the admin picker (design/scenes/<id>/thumb.svg, or render/thumb.webp once the
// rendered version is live: sceneThumb.ts). The Docker image holds only these files of design/scenes/ and the texts (sceneTexts.ts).
const SCENES_DIR = path.join(ROOT, 'design', 'scenes');
// F23: the pictures of the printed card (server/printCard.ts) and of its folding guide.
const PRINT_DIR = path.join(ROOT, 'design', 'print');

const SESSION_COOKIE = 'admin_sid';
const SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000; // absolute lifetime
const SESSION_IDLE_MS = 2 * 60 * 60 * 1000; // logged out after 2 h without requests
const MAX_SESSIONS = 50;
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS_PER_IP = 10;
const MAX_FAILS_GLOBAL = 100;
const MAX_BODY_BYTES = 32 * 1024; // every text of the edit form at its longest, in emoji (12 bytes each once encoded)
const MAX_UPLOAD_BYTES = PHOTO_MAX_BYTES + 64 * 1024; // the photo plus the form around it
const MAX_DRAINED_UPLOAD_BYTES = 32 * 1024 * 1024; // larger uploads are cut off with a bare 413
const MAX_API_BODY_BYTES = 1024; // {"token":"..."}, for the race with "ms"
// The game API (POST <game>/api/level, /api/photo and /api/jigsaw), per client: generous for a recipient who
// reloads a few times, tight enough that nobody can hammer the server. Guessing a 128-bit token
// is hopeless anyway; this limit is about load.
const API_WINDOW_MS = 10 * 60 * 1000;
const API_MAX_PER_CLIENT = 60;
// All clients together: a ceiling against a flood from many addresses (far above a family's use).
const API_MAX_GLOBAL = 3000;
// F26: the race (POST <game>/api/race and /api/race/time) has limits of its own, so a family that races all evening on one
// wifi neither hits the limit above nor uses it up. A race takes two or three calls. The one per client is for everybody
// behind one address together, the one per card for each recipient.
const RACE_MAX_PER_CLIENT = 600;
const RACE_MAX_PER_CARD = 120;
const RACE_MAX_GLOBAL = 30_000;
// Photo uploads in progress at once (each holds at most MAX_UPLOAD_BYTES in memory).
const MAX_CONCURRENT_UPLOADS = 2;

// ---------- configuration ----------

function die(message: string): never {
  console.error(`\nserver: ${message}\n`);
  process.exit(1);
}

function warn(message: string): void {
  const line = '!'.repeat(72);
  console.warn(`\n${line}\n! WARNING: ${message}\n${line}\n`);
}

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
const env = process.env;
const flag = (v: string | undefined): boolean => /^(1|true|yes|on)$/i.test(v ?? '');

const PASSWORD = env.ADMIN_PASSWORD ?? '';
if (PASSWORD.trim() === '') {
  die(
    'ADMIN_PASSWORD is not set.\n' +
      '  Locally: copy .env.example to .env and set ADMIN_PASSWORD.\n' +
      '  Docker/Coolify: set the ADMIN_PASSWORD environment variable.',
  );
}
if (PASSWORD.length < 12) {
  warn('ADMIN_PASSWORD is shorter than 12 characters. The admin is reachable by anyone who can reach this server: use a long random password.');
}

const HOST = env.HOST || '127.0.0.1';
const PORT = Number(env.PORT || 5174);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) die(`PORT "${env.PORT}" is not a valid port.`);

const DATA_DIR = path.resolve(env.DATA_DIR || path.join(ROOT, 'private'));
if (DATA_DIR === DIST_DIR || DATA_DIR.startsWith(DIST_DIR + path.sep)) {
  die(`DATA_DIR (${DATA_DIR}) must not be inside dist/: it would be served publicly.`);
}

function parsePublicBaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return die(`PUBLIC_BASE_URL "${raw}" is not a valid URL.`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') die('PUBLIC_BASE_URL must start with https://');
  if (url.hash || url.search) die('PUBLIC_BASE_URL must not contain a # fragment or ? query.');
  return url.href;
}
const LOCAL_GAME_URL = `http://localhost:${PORT}${GAME_PATH}`;
if (!env.PUBLIC_BASE_URL) {
  warn(
    `PUBLIC_BASE_URL is not set. QR codes will point to ${LOCAL_GAME_URL} and will NOT work on phones.\n` +
      `! Set PUBLIC_BASE_URL (e.g. https://christmas-card.scaffoldes.be${GAME_PATH}) before printing anything.`,
  );
}
const PUBLIC_BASE_URL = parsePublicBaseUrl(env.PUBLIC_BASE_URL || LOCAL_GAME_URL);
if (!new URL(PUBLIC_BASE_URL).pathname.startsWith(GAME_PATH)) {
  warn(`PUBLIC_BASE_URL should end in ${GAME_PATH}: the game is served there.`);
}

function hostOf(raw: string | undefined, name: string): string | null {
  if (!raw) return null;
  try {
    return new URL(raw).host.toLowerCase();
  } catch {
    return die(`${name} "${raw}" is not a valid URL.`);
  }
}
// The private name (whole app) and the public names (only /play), see server/hosts.ts. When
// PUBLIC_HOST is set and differs from the private name, requests on every public name are limited
// to the public paths (server/internet.ts).
const APP_HOST = hostOf(env.APP_BASE_URL, 'APP_BASE_URL');
let HOSTS: HostConfig;
try {
  HOSTS = resolveHosts(env, PUBLIC_BASE_URL, APP_HOST, PORT);
} catch (err) {
  if (err instanceof HostConfigError) die(err.message);
  throw err;
}
for (const w of HOSTS.warnings) warn(w);
const PUBLIC_NAMES = HOSTS.publicNames;
const ALLOWED_HOSTS = HOSTS.allowedHosts;
/** Origins allowed to POST: https for every allowed host, plus http for local hosts and an http PUBLIC_BASE_URL; never a public name. */
const ALLOWED_ORIGINS = HOSTS.allowedOrigins;

const TRUST_PROXY = flag(env.TRUST_PROXY);
const COOKIE_SECURE = (env.COOKIE_SECURE ?? '').trim(); // "1" always, "0" never, empty: auto (HTTPS via proxy)

if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
  warn('dist/index.html not found: the game is not built. Run `npm run build` first. The admin still works.');
} else if (readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8').includes('/christmas-game/assets/')) {
  console.log(`note: dist/ was built for GitHub Pages (base /christmas-game/); its assets load via the /christmas-game/ alias.`);
}

// ---------- request facts ----------

function clientIp(req: IncomingMessage): string {
  if (TRUST_PROXY) {
    // The last X-Forwarded-For entry is the one our own proxy added; earlier ones can be
    // forged by the client. CF-Connecting-IP only when there is no X-Forwarded-For.
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) return xff.split(',').at(-1)!.trim();
    const cf = req.headers['cf-connecting-ip'];
    if (typeof cf === 'string' && cf.trim()) return cf.trim();
  }
  return req.socket.remoteAddress ?? 'unknown';
}

function isHttps(req: IncomingMessage): boolean {
  if (!TRUST_PROXY) return false;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https') return true;
  const visitor = req.headers['cf-visitor'];
  return typeof visitor === 'string' && /"scheme"\s*:\s*"https"/.test(visitor);
}

function cookieSecure(req: IncomingMessage): boolean {
  if (COOKIE_SECURE === '1' || /^true$/i.test(COOKIE_SECURE)) return true;
  if (COOKIE_SECURE === '0' || /^false$/i.test(COOKIE_SECURE)) return false;
  return isHttps(req);
}

// ---------- auth ----------

const PASSWORD_DIGEST = createHash('sha256').update(PASSWORD).digest();

/** Constant-time check: compares fixed-length digests, so the length is not leaked either. */
function passwordMatches(candidate: string): boolean {
  return timingSafeEqual(createHash('sha256').update(candidate).digest(), PASSWORD_DIGEST);
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

interface Session {
  expires: number;
  idleUntil: number;
  csrf: string;
}
const sessions = new Map<string, Session>();

// Failed logins: per client IP, and all together (ceiling against distributed guessing).
const failsByIp = new Map<string, number[]>();
const failsGlobal: number[] = [];

function recentFails(list: number[], now: number): number[] {
  while (list.length > 0 && list[0] < now - FAIL_WINDOW_MS) list.shift();
  return list;
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, list] of failsByIp) if (recentFails(list, now).length === 0) failsByIp.delete(ip);
  for (const [sid, s] of sessions) if (s.expires < now || s.idleUntil < now) sessions.delete(sid);
  for (const limit of [apiCalls, wrongTokens, raceByClient, raceByCard]) limit.sweep(now);
}, 60_000).unref();

// ---------- game API rate limit ----------

/** Level, photo and jigsaw calls, and race calls with a wrong token. */
const apiCalls = new RateLimit({ windowMs: API_WINDOW_MS, perKey: API_MAX_PER_CLIENT, total: API_MAX_GLOBAL });
/**
 * F26: calls with a wrong token, whatever the endpoint, with the numbers of apiCalls. Over it the client gets no answer from
 * any endpoint, also not for a right token: else the roomier race limit would let somebody try more tokens than before.
 */
const wrongTokens = new RateLimit({ windowMs: API_WINDOW_MS, perKey: API_MAX_PER_CLIENT, total: API_MAX_GLOBAL });
const raceByClient = new RateLimit({ windowMs: API_WINDOW_MS, perKey: RACE_MAX_PER_CLIENT, total: RACE_MAX_GLOBAL });
const raceByCard = new RateLimit({ windowMs: API_WINDOW_MS, perKey: RACE_MAX_PER_CARD, total: RACE_MAX_GLOBAL });

/**
 * Who is calling the game API. Behind the platform the public name comes in through Cloudflare's
 * tunnel, which sets CF-Connecting-IP to the visitor's address (and overwrites any value the
 * visitor sent); the last X-Forwarded-For entry there is the tunnel itself, the same for everybody.
 * So the game API prefers CF-Connecting-IP when TRUST_PROXY is on, unlike the admin login.
 */
function apiClientKey(req: IncomingMessage): string {
  let ip = clientIp(req);
  if (TRUST_PROXY) {
    const cf = req.headers['cf-connecting-ip'];
    if (typeof cf === 'string' && isIP(cf.trim()) !== 0) ip = cf.trim();
  }
  return rateKey(ip);
}

/** Streams a stored file (a photo) with its size from fstat; calls onMissing when it is not there. */
async function streamFile(
  req: IncomingMessage,
  res: ServerResponse,
  file: string,
  headers: Record<string, string | number>,
  onMissing: () => void,
): Promise<void> {
  let fh;
  try {
    fh = await open(file, 'r');
  } catch {
    return onMissing();
  }
  const info = await fh.stat().catch(() => null);
  if (!info || !info.isFile()) {
    await fh.close();
    return onMissing();
  }
  res.writeHead(200, { ...headers, 'Content-Length': info.size });
  if (req.method === 'HEAD') {
    await fh.close();
    res.end();
    return;
  }
  fh.createReadStream()
    .on('error', () => res.destroy())
    .pipe(res);
}

function parseCookies(req: IncomingMessage): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }
  return out;
}

function currentSession(req: IncomingMessage): { sid: string; session: Session } | null {
  const sid = parseCookies(req).get(SESSION_COOKIE);
  if (!sid) return null;
  const session = sessions.get(sid);
  if (!session) return null;
  const now = Date.now();
  if (session.expires < now || session.idleUntil < now) {
    sessions.delete(sid);
    return null;
  }
  session.idleUntil = Math.min(now + SESSION_IDLE_MS, session.expires);
  return { sid, session };
}

function sessionCookie(req: IncomingMessage, sid: string, maxAgeSec: number): string {
  return `${SESSION_COOKIE}=${sid}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${cookieSecure(req) ? '; Secure' : ''}`;
}

// ---------- http helpers ----------

const ADMIN_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
function adminHeaders(req: IncomingMessage): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Security-Policy': ADMIN_CSP,
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    // same-origin, not no-referrer: with no-referrer browsers send "Origin: null" on POST,
    // which would defeat the Origin check. Admin URLs carry no secrets anyway.
    'Referrer-Policy': 'same-origin',
    'Cache-Control': 'no-store',
  };
  if (isHttps(req)) headers['Strict-Transport-Security'] = 'max-age=15552000';
  return headers;
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Reads the whole body, refusing (413) more than maxBytes, by Content-Length or as it streams in. */
function readBody(req: IncomingMessage, maxBytes: number, tooLarge = 'Request too large.'): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > maxBytes) {
      reject(new HttpError(413, tooLarge));
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    let failed = false;
    req.on('data', (chunk: Buffer) => {
      if (failed) return;
      size += chunk.length;
      if (size > maxBytes) {
        // The error handler answers 413 with Connection: close, then destroys the socket.
        failed = true;
        req.pause();
        reject(new HttpError(413, tooLarge));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const contentType = (req: IncomingMessage): string => (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();

async function readForm(req: IncomingMessage): Promise<URLSearchParams> {
  if (contentType(req) !== 'application/x-www-form-urlencoded') throw new HttpError(415, 'Expected a form submission.');
  return new URLSearchParams((await readBody(req, MAX_BODY_BYTES)).toString('utf8'));
}

/** CSRF layer 1 (all POSTs): the request must come from one of our own origins. */
function sameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (origin) return ALLOWED_ORIGINS.has(origin.toLowerCase());
  const site = req.headers['sec-fetch-site'];
  if (typeof site === 'string') return site === 'same-origin';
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

const store = new RecipientStore(DATA_DIR, PUBLIC_BASE_URL, HOSTS.cardSites);
const race = new RaceStore(DATA_DIR);
const serveStatic = createStaticHandler(DIST_DIR);

/** The "Level and present…" page of a recipient, with both stored images (present photo and F14 jigsaw photo). */
async function editPage(
  r: Recipient,
  csrf: string,
  extra: Omit<Parameters<typeof renderEdit>[0], 'r' | 'csrf' | 'cardSites' | 'photo' | 'jigsaw' | 'printWarnings'> = {},
): Promise<string> {
  return renderEdit({ r, csrf, cardSites: store.cardSites, photo: store.photoFor(r), jigsaw: store.jigsawFor(r), printWarnings: await cardWarnings(r), ...extra });
}

/** F23: what to look at before printing a recipient's card. A failed check must not take the admin down. */
async function cardWarnings(r: Recipient): Promise<readonly string[]> {
  try {
    return await printWarnings(store.printItem(r).texts);
  } catch (err) {
    console.error(err);
    return ['The printed card could not be checked (see the server log).'];
  }
}

/** A checkbox (F26 race, F28 no present). Its form also sends a hidden 0, so "off" differs from a form without the checkbox (null). */
function checkboxField(form: URLSearchParams, name: 'race' | 'noPresent'): boolean | null {
  const sent = form.getAll(name);
  return sent.length === 0 ? null : sent.includes('1');
}

const SAVED_NOTICES: Record<string, string> = { photo: 'Photo saved.', jigsaw: 'Jigsaw photo saved.' };

async function handleAdmin(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const method = req.method ?? 'GET';
  const route = url.pathname.replace(/\/+$/, '') || '/admin';
  const headers = adminHeaders(req);

  const send = (status: number, body: string | Buffer, type = 'text/html; charset=utf-8', extra: Record<string, string> = {}) => {
    res.writeHead(status, { ...headers, 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), ...extra });
    res.end(body);
  };
  const redirect = (location: string, extra: Record<string, string> = {}) => {
    res.writeHead(303, { ...headers, Location: location, ...extra });
    res.end();
  };
  const text = (status: number, message: string) => send(status, message, 'text/plain; charset=utf-8');

  if (method === 'POST' && !sameOrigin(req)) return text(403, 'Cross-origin request refused.');

  // --- login (public) ---
  if (route === '/admin/login') {
    if (method === 'GET') {
      if (currentSession(req)) return redirect('/admin');
      return send(200, renderLogin());
    }
    if (method !== 'POST') return send(405, 'Method not allowed.', 'text/plain; charset=utf-8', { Allow: 'GET, POST' });
    const now = Date.now();
    const ip = clientIp(req);
    const ipFails = recentFails(failsByIp.get(ip) ?? [], now);
    failsByIp.set(ip, ipFails);
    recentFails(failsGlobal, now);
    if (ipFails.length >= MAX_FAILS_PER_IP || failsGlobal.length >= MAX_FAILS_GLOBAL) {
      const oldest = ipFails.length >= MAX_FAILS_PER_IP ? ipFails[0] : failsGlobal[0];
      const waitMin = Math.max(1, Math.ceil((oldest + FAIL_WINDOW_MS - now) / 60000));
      return send(429, renderLogin(`Too many failed attempts. Try again in ${waitMin} minute(s).`), undefined, {
        'Retry-After': String(waitMin * 60),
      });
    }
    // Count this attempt as a failure before reading the body, so concurrent requests
    // cannot all pass the check above. A correct password takes it back.
    ipFails.push(now);
    failsGlobal.push(now);
    const form = await readForm(req);
    const candidate = (form.get('password') ?? '').slice(0, 1024);
    if (passwordMatches(candidate)) {
      ipFails.length = 0;
      const mine = failsGlobal.lastIndexOf(now);
      if (mine !== -1) failsGlobal.splice(mine, 1);
      const old = parseCookies(req).get(SESSION_COOKIE);
      if (old) sessions.delete(old);
      while (sessions.size >= MAX_SESSIONS) sessions.delete(sessions.keys().next().value as string);
      const sid = randomBytes(32).toString('base64url');
      sessions.set(sid, { expires: now + SESSION_MAX_AGE_MS, idleUntil: now + SESSION_IDLE_MS, csrf: randomBytes(32).toString('base64url') });
      return redirect('/admin', { 'Set-Cookie': sessionCookie(req, sid, SESSION_MAX_AGE_MS / 1000) });
    }
    console.warn(`admin: failed login from ${ip}`);
    // Slow down guessing: 1 s per recent failure from this IP, up to 5 s.
    await new Promise((r) => setTimeout(r, Math.min(1000 * ipFails.length, 5000)));
    return send(401, renderLogin('Wrong password.'));
  }

  // --- everything else needs a session ---
  const current = currentSession(req);
  if (!current) {
    if (method === 'GET' && route === '/admin') return redirect('/admin/login');
    return text(401, 'Not logged in. Open /admin/login first.');
  }
  const { sid, session } = current;

  // The photo uploads (present photo, F14 jigsaw photo) are multipart: they read their own body and check the same CSRF token themselves.
  const upload = method === 'POST' ? /^\/admin\/recipients\/([0-9a-f]{8})\/(photo|jigsaw)$/.exec(route) : null;
  if (upload) return handlePhotoUpload(req, upload[1], upload[2] as ImageKind, session.csrf, { send, redirect, text });

  // CSRF layer 2 (logged-in POSTs): per-session token from a hidden form field.
  let form: URLSearchParams | null = null;
  if (method === 'POST') {
    form = await readForm(req);
    if (!safeEqual(form.get('csrf') ?? '', session.csrf)) return text(403, 'Invalid form token. Reload the page and try again.');
  }

  const indexPage = async (extra: { error?: string; nameValue?: string; sceneValue?: string; cardHostValue?: string; raceValue?: boolean; noPresentValue?: boolean } = {}) => {
    const recipients = [];
    for (const r of store.list()) {
      const url = store.urlFor(r);
      recipients.push({ r, url, svg: await store.svgFor(r), file: qrBaseName(r), cardWarnings: await cardWarnings(r) });
    }
    return renderIndex({ recipients, times: race, cardSites: store.cardSites, privateDir: DATA_DIR, csrf: session.csrf, ...extra });
  };

  if (route === '/admin/logout' && form) {
    sessions.delete(sid);
    return redirect('/admin/login', { 'Set-Cookie': sessionCookie(req, '', 0) });
  }

  if (route === '/admin' && method === 'GET') return send(200, await indexPage());

  if (route === '/admin/recipients' && form) {
    const name = form.get('name') ?? '';
    const scene = form.get('scene');
    const cardHost = form.get('cardHost');
    const inRace = checkboxField(form, 'race') ?? true;
    const noPresent = checkboxField(form, 'noPresent') ?? false;
    try {
      await store.add(name, scene, cardHost, inRace, noPresent);
    } catch (err) {
      if (err instanceof ValidationError) {
        return send(400, await indexPage({ error: err.message, nameValue: name, sceneValue: scene ?? undefined, cardHostValue: cardHost ?? undefined, raceValue: inRace, noPresentValue: noPresent }));
      }
      throw err;
    }
    return redirect('/admin');
  }

  let m = /^\/admin\/recipients\/([0-9a-f]{8})\/remove$/.exec(route);
  if (m) {
    const r = store.get(m[1]);
    if (!r) return send(404, renderMessage('Not found', 'No recipient with that id.'));
    if (method === 'GET') return send(200, renderConfirmRemove(r, session.csrf));
    if (form) {
      await store.remove(r.id);
      // The recipient is gone already: a time that stays behind is on no board, so it must not make this fail.
      await race.remove(r.id).catch((err: unknown) => console.error(err));
      return redirect('/admin');
    }
  }

  // F26: the scoreboard of the race: remove one time, or all of them.
  m = /^\/admin\/race\/([0-9a-f]{8})\/remove$/.exec(route);
  if (m) {
    const r = store.get(m[1]);
    const time = race.get(m[1]);
    if (!r || !time) return send(404, renderMessage('Not found', 'No race time for that recipient.'));
    if (method === 'GET') return send(200, renderConfirmRemoveTime(r, time, session.csrf));
    if (form) {
      await race.remove(r.id);
      return redirect('/admin#race');
    }
  }
  if (route === '/admin/race/clear') {
    if (method === 'GET') return send(200, renderConfirmClearRace(session.csrf));
    if (form) {
      await race.clear();
      return redirect('/admin#race');
    }
  }

  // Per-recipient level and present (F6): start card text, difficulty, message, photo.
  m = /^\/admin\/recipients\/([0-9a-f]{8})$/.exec(route);
  if (m) {
    const r = store.get(m[1]);
    if (!r) return send(404, renderMessage('Not found', 'No recipient with that id.'));
    if (method === 'GET') {
      const saved = url.searchParams.get('saved');
      // Own keys only: ?saved=constructor must not reach Object.prototype (it gets the plain "Saved.", as any other value).
      const notice = saved === null ? undefined : Object.hasOwn(SAVED_NOTICES, saved) ? SAVED_NOTICES[saved] : 'Saved.';
      return send(200, await editPage(r, session.csrf, { notice }));
    }
    if (form) {
      const values = {
        greeting: form.get('greeting') ?? '',
        difficulty: form.get('difficulty') ?? '',
        message: form.get('message') ?? '',
        from: form.get('from') ?? '',
        scene: form.get('scene'), // F11: null (no scene in the form) keeps the stored one
        cardTitle: form.get('cardTitle'), // F22: null (a form opened before F22) keeps the stored one, empty clears it
        cardEyebrow: form.get('cardEyebrow'),
        cardHost: form.get('cardHost'), // F19: the same; a change rewrites the QR files, the token stays
        race: checkboxField(form, 'race'), // F26: null keeps the stored one, or its absence
        noPresent: checkboxField(form, 'noPresent'), // F28: the same
        // F23: the printed card's texts, the same as cardTitle
        ...(Object.fromEntries(PRINT_FIELDS.map((k) => [k, form.get(k)])) as Record<PrintField, string | null>),
      };
      try {
        await store.updateLevel(r.id, values);
      } catch (err) {
        if (err instanceof ValidationError) {
          return send(400, await editPage(r, session.csrf, { error: err.message, values }));
        }
        throw err;
      }
      return redirect(`/admin/recipients/${r.id}?saved=1`);
    }
  }

  // The present photo and (F14) the jigsaw photo: preview for the admin, and remove.
  m = /^\/admin\/recipients\/([0-9a-f]{8})\/(photo|jigsaw)(\/remove)?$/.exec(route);
  if (m) {
    const r = store.get(m[1]);
    if (!r) return text(404, 'Not found.');
    const kind = m[2] as ImageKind;
    if (!m[3] && method === 'GET') {
      const photo = store.imageFor(r, kind);
      if (!photo) return text(404, 'Not found.');
      return streamFile(req, res, photo.file, { ...headers, 'Content-Type': photo.type }, () => text(404, 'Not found.'));
    }
    if (m[3] && form) {
      await store.removeImage(r.id, kind);
      return redirect(`/admin/recipients/${r.id}?saved=1`);
    }
  }

  m = /^\/admin\/qr\/([0-9a-f]{8})\.(svg|png)$/.exec(route);
  if (m && method === 'GET') {
    const r = store.get(m[1]);
    if (!r) return text(404, 'Not found.');
    const download: Record<string, string> = url.searchParams.has('download')
      ? { 'Content-Disposition': `attachment; filename="${qrBaseName(r)}.${m[2]}"` }
      : {};
    if (m[2] === 'svg') return send(200, await store.svgFor(r), 'image/svg+xml; charset=utf-8', download);
    return send(200, await store.pngFor(r), 'image/png', download);
  }

  if (route === '/admin/sheet' && method === 'GET') {
    const download: Record<string, string> = url.searchParams.has('download')
      ? { 'Content-Disposition': 'attachment; filename="qr-sheet.html"' }
      : {};
    return send(200, await store.sheetHtml(), 'text/html; charset=utf-8', download);
  }

  // F23: the printed cards, one A4 page per recipient (server/printCard.ts). Made for this request and not stored;
  // they hold private links, so no-store (adminHeaders) and always a download.
  m = /^\/admin\/(?:recipients\/([0-9a-f]{8})\/card|cards)\.pdf$/.exec(url.pathname);
  if (m && method === 'GET') {
    const one = m[1] ? store.get(m[1]) : undefined;
    const cards = m[1] ? (one ? [one] : []) : store.list();
    if (cards.length === 0) return send(404, renderMessage('Not found', m[1] ? 'No recipient with that id.' : 'No recipients yet: add one first.'));
    const pdf = await printPdf(cards.map((r) => store.printItem(r)));
    return send(200, pdf, 'application/pdf', { 'Content-Disposition': `attachment; filename="${one ? `card-${qrBaseName(one)}` : 'cards-all'}.pdf"` });
  }
  if (route === '/admin/folding' && method === 'GET') return send(200, renderFolding());
  m = /^\/admin\/print\/([a-z-]+\.[a-z]+)$/.exec(url.pathname);
  if (m && method === 'GET') {
    if (!Object.hasOwn(GUIDE_PICTURES, m[1])) return text(404, 'Not found.');
    return send(200, await readFile(path.join(PRINT_DIR, m[1])), GUIDE_PICTURES[m[1]]);
  }

  // F11: scene thumbnails for the picker. Only ids of src/sceneList.ts reach the file system; raw path, exact name.
  m = /^\/admin\/scenes\/([a-z0-9-]+)\.(?:svg|webp)$/.exec(url.pathname);
  if (m && method === 'GET') {
    if (!isCardSceneId(m[1])) return text(404, 'Not found.');
    const picture = sceneThumb(m[1]);
    if (picture.href !== url.pathname) return text(404, 'Not found.');
    let thumb: Buffer;
    try {
      thumb = await readFile(path.join(SCENES_DIR, picture.file));
    } catch {
      return text(404, 'Not found.');
    }
    return send(200, thumb, picture.type);
  }

  send(404, renderMessage('Not found', 'There is nothing here.'));
}

type AdminSend = {
  send: (status: number, body: string | Buffer, type?: string, extra?: Record<string, string>) => void;
  redirect: (location: string, extra?: Record<string, string>) => void;
  text: (status: number, message: string) => void;
};

let uploadsInFlight = 0;
const PHOTO_MAX_MB = PHOTO_MAX_BYTES / (1024 * 1024);

/**
 * POST /admin/recipients/<id>/photo: multipart form with the CSRF field and one file "photo";
 * POST /admin/recipients/<id>/jigsaw (F14): the same with one file "jigsaw". Same limits and cleaning.
 */
async function handlePhotoUpload(req: IncomingMessage, id: string, kind: ImageKind, csrf: string, out: AdminSend): Promise<void> {
  const boundary = multipartBoundary(req.headers['content-type']);
  if (!boundary) throw new HttpError(415, 'Expected a file upload form.');
  // A photo that is a bit too large (a phone original): read and drop the body, then answer with
  // the edit page, so the browser shows the message instead of a reset connection.
  const declared = Number(req.headers['content-length']);
  if (declared > MAX_UPLOAD_BYTES && declared <= MAX_DRAINED_UPLOAD_BYTES) {
    await new Promise<void>((resolve, reject) => req.on('end', resolve).on('error', reject).resume());
    const r = store.get(id);
    if (!r) return out.send(404, renderMessage('Not found', 'No recipient with that id.'));
    return out.send(413, await editPage(r, csrf, { error: `The photo is larger than ${PHOTO_MAX_MB} MB. Make it smaller and try again.` }));
  }
  // At most MAX_CONCURRENT_UPLOADS bodies (each <= MAX_UPLOAD_BYTES, plus its cleaned copy) in memory at once.
  if (uploadsInFlight >= MAX_CONCURRENT_UPLOADS) throw new HttpError(429, 'Another photo is still uploading. Try again in a moment.');
  uploadsInFlight++;
  try {
    return await storeUploadedPhoto(req, id, kind, csrf, boundary, out);
  } finally {
    uploadsInFlight--;
  }
}

async function storeUploadedPhoto(req: IncomingMessage, id: string, kind: ImageKind, csrf: string, boundary: string, out: AdminSend): Promise<void> {
  const body = await readBody(req, MAX_UPLOAD_BYTES, `The photo is larger than ${PHOTO_MAX_MB} MB.`);
  let form;
  try {
    form = parseMultipart(body, boundary);
  } catch (err) {
    if (err instanceof MultipartError) return out.text(400, err.message);
    throw err;
  }
  if (!safeEqual(form.fields.get('csrf') ?? '', csrf)) return out.text(403, 'Invalid form token. Reload the page and try again.');
  const r = store.get(id);
  if (!r) return out.send(404, renderMessage('Not found', 'No recipient with that id.'));
  try {
    const photo = cleanPhoto(form.files.get(kind)?.data ?? Buffer.alloc(0));
    await store.setImage(r.id, kind, photo);
  } catch (err) {
    if (err instanceof PhotoError || err instanceof ValidationError) {
      return out.send(400, await editPage(r, csrf, { error: err.message }));
    }
    throw err;
  }
  return out.redirect(`/admin/recipients/${r.id}?saved=${kind}`);
}

// ---------- game API (public, under the game path) ----------
//
// POST <game>/api/level  body {"token":"..."}  -> 200 {"found":true, ...LevelData} | 200 {"found":false}
// POST <game>/api/photo  body {"token":"..."}  -> 200 image bytes                   | 404 {"error":"not_found"}
// POST <game>/api/jigsaw body {"token":"..."}  -> 200 image bytes (F14)             | 404 {"error":"not_found"}
// POST <game>/api/race      body {"token":"..."}          -> 200 {"rows":[{name,ms,me?}]}        (F26, the scoreboard)
// POST <game>/api/race/time body {"token":"...","ms":n}   -> 200 {"best":ms,"rows":[...]}        | 400 {"error":"bad_time"}
//   both 404 {"error":"not_found"} for an unknown token and for a card that does not take part
//
// The token travels in the request body, never in the URL, so it does not end up in the access
// logs of the tunnel, the proxy or this server. A malformed token and an unknown one get the
// same answer after the same work (store.findByToken compares against every recipient in
// constant time). An unknown token is a normal answer (200, so the browser logs no error); the
// game shows its demo level for it and for any error.

const API_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Robots-Tag': 'noindex',
};

function sendJson(req: IncomingMessage, res: ServerResponse, status: number, value: unknown, extra: Record<string, string> = {}): void {
  const body = JSON.stringify(value);
  const headers: Record<string, string | number> = {
    ...API_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extra,
  };
  if (isHttps(req)) headers['Strict-Transport-Security'] = 'max-age=15552000';
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}

/** Only the game page itself may call the API: no cross-site callers (and no CORS headers, ever). */
function sameSiteGameRequest(req: IncomingMessage): boolean {
  const site = req.headers['sec-fetch-site'];
  if (typeof site === 'string' && site !== 'same-origin') return false;
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  try {
    return new URL(origin).host.toLowerCase() === (req.headers.host ?? '').toLowerCase();
  } catch {
    return false;
  }
}

async function handleGameApi(req: IncomingMessage, res: ServerResponse, endpoint: 'level' | ImageKind | 'race' | 'race/time'): Promise<void> {
  if (req.method !== 'POST') return sendJson(req, res, 405, { error: 'method_not_allowed' }, { Allow: 'POST' });
  if (!sameSiteGameRequest(req)) return sendJson(req, res, 403, { error: 'forbidden' });
  const isRace = endpoint === 'race' || endpoint === 'race/time';
  const client = apiClientKey(req);
  const tooMany = (wait: number) => sendJson(req, res, 429, { error: 'too_many_requests' }, { 'Retry-After': String(wait) });
  let wait = wrongTokens.wait(client) || (isRace ? raceByClient : apiCalls).hit(client);
  if (wait > 0) return tooMany(wait);
  if (contentType(req) !== 'application/json') return sendJson(req, res, 415, { error: 'expected_json' });
  const body = await readBody(req, MAX_API_BODY_BYTES);
  let token = '';
  let ms: unknown;
  try {
    const parsed: unknown = JSON.parse(body.toString('utf8'));
    if (typeof parsed === 'object' && parsed !== null) {
      const sent = parsed as { token?: unknown; ms?: unknown };
      if (typeof sent.token === 'string') token = sent.token;
      ms = sent.ms;
    }
  } catch {
    return sendJson(req, res, 400, { error: 'bad_json' });
  }
  // Again: other calls of this client may have come in while the body did. From here to the count below nothing waits.
  wait = wrongTokens.wait(client);
  if (wait > 0) return tooMany(wait);
  const known = store.findByToken(token);
  // For the race a card that does not take part is the same as no card at all.
  const r = known && isRace && !raceOf(known) ? undefined : known;
  if (!r) {
    wrongTokens.hit(client);
    wait = isRace ? apiCalls.hit(client) : 0;
    if (wait > 0) return tooMany(wait);
  }
  if (endpoint === 'race' || endpoint === 'race/time') {
    if (!r) return sendJson(req, res, 404, { error: 'not_found' });
    wait = raceByCard.hit(r.id);
    if (wait > 0) return tooMany(wait);
    const board = () => boardFor(r.id, store.list(), race);
    if (endpoint === 'race') return sendJson(req, res, 200, { rows: board() });
    if (!isRaceMs(ms)) return sendJson(req, res, 400, { error: 'bad_time' });
    const best = await race.record(r.id, ms);
    return sendJson(req, res, 200, { best, rows: board() });
  }
  if (endpoint === 'level') {
    return sendJson(req, res, 200, r ? { found: true, ...levelOf(r) } : { found: false });
  }
  const photo = r ? store.imageFor(r, endpoint) : null;
  const missing = () => sendJson(req, res, 404, { error: 'not_found' });
  if (!photo) return missing();
  const headers: Record<string, string | number> = { ...API_HEADERS, 'Content-Type': photo.type };
  if (isHttps(req)) headers['Strict-Transport-Security'] = 'max-age=15552000';
  return streamFile(req, res, photo.file, headers, missing);
}

// GitHub Pages builds (default VITE_BASE) reference /christmas-game/...; that prefix is
// accepted too on the private name, so a plain `npm run build && npm start` works.
const GAME_PREFIXES = [GAME_PATH.slice(0, -1), '/christmas-game'];

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let url: URL;
  try {
    // Parsing removes dot segments, so the guard below judges the path that is routed.
    url = new URL(req.url ?? '/', 'http://localhost');
  } catch {
    res.writeHead(400, { 'Cache-Control': 'no-store' }).end();
    return;
  }
  const pathname = url.pathname;

  // Node keeps only the first of several Host headers; the guard and the routing must not judge a
  // request whose name is ambiguous, so it gets a bare 400 before anything else.
  let hostHeaders = 0;
  for (let i = 0; i < req.rawHeaders.length; i += 2) if (req.rawHeaders[i].toLowerCase() === 'host') hostHeaders++;
  if (hostHeaders > 1) {
    res.writeHead(400, { 'Cache-Control': 'no-store', 'Content-Length': 0, Connection: 'close' }).end();
    return;
  }

  // Third lock: on every public name only /play exists. Empty 404, nothing logged.
  if (isOffListInternetRequest(pathname, req.headers, PUBLIC_NAMES)) {
    res.writeHead(404, { 'Cache-Control': 'no-store', 'Content-Length': 0 }).end();
    return;
  }

  if (pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('ok');
    return;
  }
  // Only answer for our own host names (blocks DNS rebinding and stray vhosts).
  const host = (req.headers.host ?? '').toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    res.writeHead(421, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end('Unknown host. Add it to ALLOWED_HOSTS if this is intended.');
    return;
  }

  if (pathname === '/admin' || pathname.startsWith('/admin/')) return handleAdmin(req, res, url);
  if (pathname === '/') {
    res.writeHead(302, { 'Cache-Control': 'no-store', Location: '/admin' }).end();
    return;
  }
  for (const prefix of GAME_PREFIXES) {
    if (pathname === prefix) {
      res.writeHead(301, { 'Cache-Control': 'no-cache', Location: slashRedirectLocation(prefix, url.search) }).end();
      return;
    }
    if (pathname.startsWith(`${prefix}/`)) {
      const sub = pathname.slice(prefix.length);
      if (sub === '/api/level') return handleGameApi(req, res, 'level');
      if (sub === '/api/photo') return handleGameApi(req, res, 'photo');
      if (sub === '/api/jigsaw') return handleGameApi(req, res, 'jigsaw');
      if (sub === '/api/race') return handleGameApi(req, res, 'race');
      if (sub === '/api/race/time') return handleGameApi(req, res, 'race/time');
      return serveStatic(req, res, sub);
    }
  }
  notFound(res);
}

try {
  await store.init();
  await race.init();
} catch (err) {
  die((err as Error).message);
}

const server = createServer((req, res) => {
  handle(req, res).catch((err: unknown) => {
    if (err instanceof HttpError) {
      if (res.headersSent) return;
      if (err.status === 413) {
        // Do not read the rest of an oversized body: answer, then close the connection.
        res.writeHead(413, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'close' });
        res.end(err.message, () => req.destroy());
        return;
      }
      res.writeHead(err.status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(err.message);
      return;
    }
    console.error(err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end((req.url ?? '').startsWith('/admin') ? 'Something went wrong. See the server log.' : 'Er ging iets mis. Probeer het straks nog eens.');
    } else res.end();
  });
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') die(`port ${PORT} is already in use. Set PORT to use another port.`);
  die(err.message);
});

server.listen(PORT, HOST, () => {
  const shown = HOST === '0.0.0.0' || HOST === '::' ? 'localhost' : HOST;
  console.log(`Christmas game server listening on ${HOST}:${PORT}`);
  console.log(`  game:  http://${shown}:${PORT}${GAME_PATH}`);
  console.log(`  admin: http://${shown}:${PORT}/admin`);
  console.log(`Data folder (tokens, QR codes): ${DATA_DIR}`);
  console.log(`QR codes point to: ${[...new Set(Object.values(HOSTS.cardSites))].map((site) => `${site}#<token>`).join(' or ')}`);
  console.log(`Allowed hosts: ${[...ALLOWED_HOSTS].join(', ')}${TRUST_PROXY ? ' (behind proxy: TRUST_PROXY=1)' : ''}`);
  if (PUBLIC_NAMES.length > 0) console.log(`Public names ${PUBLIC_NAMES.join(', ')}: only ${GAME_PATH} is served there.`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close();
    server.closeAllConnections();
    process.exit(0);
  });
}
