import { isIP } from 'node:net';

// On the Scaffoldes platform the app has one private name and several public ones
// (scaffoldes.app.yaml; server/hosts.ts lists them):
//   url             christmas-card-admin.scaffoldes.be  your own devices only, the whole app (admin)
//   public_host     christmas-card.scaffoldes.be        the internet, only the game under /play
//   public_aliases  steven-card.scaffoldes.be, nestchristmas.scaffoldes.be (the same lock)
// The platform's tunnel and proxy let only the public paths through on a public name.
// This guard is the third lock, inside the app: a request that arrived on any public
// name may only reach a public path, whatever the layers in front did. Everything else,
// /admin and /healthz included, gets an empty 404.
//
// Keep INTERNET_PATHS in step with exposure.public_paths in scaffoldes.app.yaml:
// server/exposure.test.ts fails when the two differ.

/** Paths the internet may reach on the public name. Prefix match at a segment boundary. */
export const INTERNET_PATHS: readonly string[] = ['/play'];

/** Where the game is served, on both names. */
export const GAME_PATH = '/play/';

export function isInternetPath(pathname: string, paths: readonly string[] = INTERNET_PATHS): boolean {
  return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// The platform's proxy passes the original Host on and sets X-Forwarded-Host itself,
// so a caller cannot make a public request look private: either header naming a
// public name counts.
const HOST_HEADERS = ['host', 'x-forwarded-host'] as const;

function hostNames(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .map((part) => (part.startsWith('[') ? part : part.replace(/:\d+$/, '')))
    .map((part) => part.replace(/\.$/, ''))
    .filter((part) => part !== '');
}

type Headers = Record<string, string | string[] | undefined>;

/** True when the Host or X-Forwarded-Host header names one of `names` (host names, no port). */
export function isInternetRequest(headers: Headers, names: readonly string[]): boolean {
  if (names.length === 0) return false;
  return HOST_HEADERS.some((header) => {
    const raw = headers[header];
    const value = Array.isArray(raw) ? raw.join(',') : (raw ?? '');
    return hostNames(value).some((n) => names.includes(n));
  });
}

/** True when the request came in on a public name for a path outside the public paths. */
export function isOffListInternetRequest(pathname: string, headers: Headers, publicNames: readonly string[]): boolean {
  return isInternetRequest(headers, publicNames) && !isInternetPath(pathname);
}

/**
 * F19: a request on a redirect-only public name (nestchristmas.scaffoldes.be, the printed test card)
 * for a public path: the Location of its 301, the same path and query on `targetOrigin` (the default
 * card host). Null for every other request. The target is fixed configuration, never taken from the
 * request, so this is no open redirect; `pathname` and `search` come from new URL(), which has removed
 * dot segments and encoded or dropped control characters. The browser keeps the #fragment (the token)
 * across the redirect on its own: it is never sent to the server.
 */
export function redirectLocation(pathname: string, search: string, headers: Headers, redirectHosts: readonly string[], targetOrigin: string): string | null {
  if (!isInternetPath(pathname) || !isInternetRequest(headers, redirectHosts)) return null;
  const target = new URL(targetOrigin);
  target.pathname = pathname;
  target.search = search.replace(/[\r\n]/g, '');
  return target.href;
}

/** IPv4 as is; IPv6 by its /64 (one household or phone usually owns a whole /64). */
export function rateKey(ip: string): string {
  const bare = ip.replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, '');
  if (isIP(bare) !== 6) return bare;
  const [head, tail = ''] = bare.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = bare.includes('::') ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left;
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

