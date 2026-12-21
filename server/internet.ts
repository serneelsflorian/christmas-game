import { isIP } from 'node:net';

// On the Scaffoldes platform the app has two names (scaffoldes.app.yaml):
//   url          nestchristmas-admin.scaffoldes.be  your own devices only, the whole app (admin)
//   public_host  nestchristmas.scaffoldes.be        the internet, only the game under /play
// The platform's tunnel and proxy let only the public paths through on the public name.
// This guard is the third lock, inside the app: a request that arrived on the public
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
// so a caller cannot make a public request look private: either header naming the
// public host counts.
const HOST_HEADERS = ['host', 'x-forwarded-host'] as const;

function hostNames(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .map((part) => (part.startsWith('[') ? part : part.replace(/:\d+$/, '')))
    .map((part) => part.replace(/\.$/, ''))
    .filter((part) => part !== '');
}

export function isInternetRequest(
  headers: Record<string, string | string[] | undefined>,
  publicHost: string | null,
): boolean {
  if (publicHost === null) return false;
  return HOST_HEADERS.some((name) => {
    const raw = headers[name];
    const value = Array.isArray(raw) ? raw.join(',') : (raw ?? '');
    return hostNames(value).includes(publicHost);
  });
}

/** True when the request came in on the public name for a path outside the public paths. */
export function isOffListInternetRequest(
  pathname: string,
  headers: Record<string, string | string[] | undefined>,
  publicHost: string | null,
): boolean {
  return isInternetRequest(headers, publicHost) && !isInternetPath(pathname);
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

