// Serves the built game from dist/ only. Nothing outside dist/ is ever readable here
// (in particular not the data folder with tokens).

import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.bin': 'application/octet-stream',
};

// The game is static and the token lives in the URL fragment (never sent to the server).
export const GAME_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; " +
    "object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

export function notFound(res: ServerResponse): void {
  const body = 'Niet gevonden.';
  res.writeHead(404, {
    ...GAME_HEADERS,
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-cache',
    'Content-Length': body.length,
  });
  res.end(body);
}

/**
 * Maps a path below the game's prefix (e.g. "/assets/x.js" for "/play/assets/x.js") to a
 * file inside distDir, or null. Rejects traversal, dotfiles and odd encodings.
 */
export function resolveStaticPath(distDir: string, urlPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return null;
  const segments = decoded.split('/').filter((s) => s !== '');
  // No "..", "." or hidden files at any level.
  if (segments.some((s) => s.startsWith('.'))) return null;
  const rel = segments.length === 0 ? 'index.html' : segments.join('/');
  const file = path.resolve(distDir, rel);
  if (!file.startsWith(distDir + path.sep)) return null;
  return file;
}

/**
 * Where "/play" redirects to: "/play/" plus the request's query string (F18: /play?coach#<token> keeps its
 * ?coach flag; the #fragment never reaches the server and the browser carries it over). Only the query is
 * kept, re-serialised by the URL parser (no CR / LF, no "#"), and the target always starts with the prefix,
 * so it can never point at another host.
 */
export function slashRedirectLocation(prefix: string, search: string): string {
  const q = search.startsWith('?') && search.length > 1 ? search.replace(/[\r\n#]/g, '') : '';
  return `${prefix}/${q}`;
}

export function createStaticHandler(distDirInput: string) {
  const distDir = path.resolve(distDirInput);
  /** urlPath is the request path with the game prefix (/play or /christmas-game) removed. */
  return async function serveStatic(req: IncomingMessage, res: ServerResponse, urlPath: string): Promise<void> {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...GAME_HEADERS, Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Dat kan hier niet.');
      return;
    }
    const file = resolveStaticPath(distDir, urlPath);
    if (!file) return notFound(res);
    let size: number;
    try {
      // realpath: a symlink inside dist/ must not lead outside it.
      const [real, realDist] = await Promise.all([realpath(file), realpath(distDir)]);
      if (!real.startsWith(realDist + path.sep)) return notFound(res);
      const info = await stat(real);
      if (!info.isFile()) return notFound(res);
      size = info.size;
    } catch {
      return notFound(res);
    }
    const rel = path.relative(distDir, file).split(path.sep).join('/');
    // Vite puts content-hashed files in assets/: safe to cache forever. Everything else revalidates.
    const cache = rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, {
      ...GAME_HEADERS,
      'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': size,
      'Cache-Control': cache,
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res);
  };
}
