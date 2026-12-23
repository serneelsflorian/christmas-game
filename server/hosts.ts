// The names of this app and what each one does (F19). Pure: index.ts passes the environment in,
// the tests pass their own. On the Scaffoldes platform (scaffoldes.app.yaml):
//
//   url                christmas-card-admin.scaffoldes.be  tailnet only, the whole app (admin)
//   public_host        christmas-card.scaffoldes.be        internet, /play only; the default card host
//   public_aliases     steven-card.scaffoldes.be           internet, /play only; the second card host
//                      nestchristmas.scaffoldes.be         internet, /play only; 301 to the default card host
//
// The environment (docker-compose.platform.yml) says the same with one variable per fact:
//   PUBLIC_HOST      the main public name
//   PUBLIC_ALIASES   every other public name, exactly the manifest's public_aliases
//   CARD_HOSTS       id=name for each card host other than the default; the default uses PUBLIC_BASE_URL
//   REDIRECT_HOSTS   public names that only redirect /play to the origin of PUBLIC_BASE_URL
// A public alias that is in neither CARD_HOSTS nor REDIRECT_HOSTS is a plain alias: it serves the
// game, locked like every public name (nestchristmas during the cut-over, see the README).
// Every public name gets the same lock (server/internet.ts), is added to the allowed hosts and is
// never an origin for a form POST. server/exposure.test.ts keeps manifest, compose and this file in step.

/** The card hosts a recipient can have (recipients.json field `cardHost`). */
export const CARD_HOST_IDS = ['christmas-card', 'steven-card'] as const;
export type CardHostId = (typeof CARD_HOST_IDS)[number];
/** A recipient without `cardHost` (all data from before F19) or with an unknown value uses this one. */
export const DEFAULT_CARD_HOST: CardHostId = 'christmas-card';

export const isCardHostId = (value: unknown): value is CardHostId => typeof value === 'string' && (CARD_HOST_IDS as readonly string[]).includes(value);
export const cardHostIdOf = (value: unknown): CardHostId => (isCardHostId(value) ? value : DEFAULT_CARD_HOST);

export class HostConfigError extends Error {}

export interface HostEnv {
  PUBLIC_HOST?: string;
  PUBLIC_ALIASES?: string;
  CARD_HOSTS?: string;
  REDIRECT_HOSTS?: string;
  ALLOWED_HOSTS?: string;
}

export interface HostConfig {
  /** Host (with port, if any) of APP_BASE_URL, or null. */
  appHost: string | null;
  /** The main public name, or null when the app has no separate public name (local use). */
  publicHost: string | null;
  /** Every public name: publicHost first, then the aliases. Empty without publicHost. */
  publicNames: readonly string[];
  /** Public names that answer /play with a 301 to redirectOrigin. */
  redirectHosts: readonly string[];
  /** Where a redirect host sends /play: the origin of PUBLIC_BASE_URL. */
  redirectOrigin: string;
  /** The game URL (ending in /play/) of every card host; a QR code is that plus #<token>. */
  cardSites: Readonly<Record<CardHostId, string>>;
  /** Host header values the server answers to. */
  allowedHosts: ReadonlySet<string>;
  /** Origins an admin form may be posted from: never a public name. */
  allowedOrigins: ReadonlySet<string>;
  /** Things to tell the operator at start-up. */
  warnings: readonly string[];
}

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]']);
const HOSTNAME = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/;

const normalizeName = (raw: string): string => raw.trim().toLowerCase().replace(/\.$/, '');

function nameList(raw: string | undefined, variable: string): string[] {
  const names = (raw ?? '').split(',').map(normalizeName).filter((n) => n !== '');
  for (const n of names) {
    if (!HOSTNAME.test(n)) throw new HostConfigError(`${variable}: "${n}" is not a host name (no scheme, port or path).`);
  }
  if (new Set(names).size !== names.length) throw new HostConfigError(`${variable} lists a name twice.`);
  return names;
}

function cardHostMap(raw: string | undefined): Map<CardHostId, string> {
  const map = new Map<CardHostId, string>();
  for (const part of (raw ?? '').split(',')) {
    if (part.trim() === '') continue;
    const eq = part.indexOf('=');
    const id = (eq === -1 ? '' : part.slice(0, eq)).trim();
    const name = normalizeName(eq === -1 ? '' : part.slice(eq + 1));
    if (!isCardHostId(id)) throw new HostConfigError(`CARD_HOSTS: "${part.trim()}" is not <card host>=<name> with a card host of ${CARD_HOST_IDS.join(', ')}.`);
    if (id === DEFAULT_CARD_HOST) throw new HostConfigError(`CARD_HOSTS: ${DEFAULT_CARD_HOST} is the default card host; its links use PUBLIC_BASE_URL.`);
    if (!HOSTNAME.test(name)) throw new HostConfigError(`CARD_HOSTS: "${name}" is not a host name.`);
    if (map.has(id)) throw new HostConfigError(`CARD_HOSTS names ${id} twice.`);
    map.set(id, name);
  }
  return map;
}

/** One ALLOWED_HOSTS entry as a Host header value: lower case, no trailing dot, port kept. */
function allowedHostEntry(raw: string): string {
  const entry = raw.trim().toLowerCase();
  if (entry === '') return '';
  const m = /^(\[[0-9a-f:.]+\]|[^:\[\]]+?)\.?(:\d{1,5})?$/.exec(entry);
  const name = m?.[1] ?? '';
  if (!m || (!name.startsWith('[') && !HOSTNAME.test(name)) || (m[2] && Number(m[2].slice(1)) > 65535)) {
    throw new HostConfigError(`ALLOWED_HOSTS: "${raw.trim()}" is not host or host:port (no scheme or path).`);
  }
  return `${name}${m[2] ?? ''}`;
}

/**
 * Resolves the names from the environment. `publicBaseUrl` is the parsed PUBLIC_BASE_URL (the default
 * card host's game URL), `appHost` the host of APP_BASE_URL, `port` the listen port (for the local
 * defaults of ALLOWED_HOSTS). Throws HostConfigError on a configuration that would leave a name unlocked,
 * make the private name public, or point a link or the redirect at a name that does not serve the game:
 * with PUBLIC_HOST set, PUBLIC_BASE_URL must be on a public name that is not a redirect host (on an
 * alias other than PUBLIC_HOST only a warning). Every ALLOWED_HOSTS entry must be host or host:port.
 */
export function resolveHosts(env: HostEnv, publicBaseUrl: string, appHost: string | null, port: number): HostConfig {
  const warnings: string[] = [];
  const base = new URL(publicBaseUrl);
  const rawPublic = normalizeName(env.PUBLIC_HOST ?? '');
  const publicHost = rawPublic !== '' ? rawPublic : null;
  const appHostname = appHost === null ? null : new URL(`http://${appHost}`).hostname;
  if (publicHost !== null && (publicHost === appHostname || publicHost === appHost)) {
    throw new HostConfigError(`PUBLIC_HOST ${publicHost} is the private name (APP_BASE_URL); the private name must never be public. Use another name, or leave PUBLIC_HOST unset.`);
  }
  const aliases = nameList(env.PUBLIC_ALIASES, 'PUBLIC_ALIASES');
  const redirectHosts = nameList(env.REDIRECT_HOSTS, 'REDIRECT_HOSTS');
  const cardMap = cardHostMap(env.CARD_HOSTS);

  if (publicHost === null && (aliases.length > 0 || redirectHosts.length > 0 || cardMap.size > 0)) {
    throw new HostConfigError('PUBLIC_ALIASES, CARD_HOSTS and REDIRECT_HOSTS need PUBLIC_HOST (the main public name).');
  }
  if (publicHost !== null && !HOSTNAME.test(publicHost)) throw new HostConfigError(`PUBLIC_HOST "${publicHost}" is not a host name.`);
  for (const a of aliases) {
    if (a === publicHost) throw new HostConfigError(`PUBLIC_ALIASES: ${a} is already PUBLIC_HOST.`);
    if (a === appHostname) throw new HostConfigError(`PUBLIC_ALIASES: ${a} is the private name (APP_BASE_URL); it must never be public.`);
  }
  for (const r of redirectHosts) {
    if (!aliases.includes(r)) throw new HostConfigError(`REDIRECT_HOSTS: ${r} is not in PUBLIC_ALIASES.`);
  }
  const publicNames = publicHost === null ? [] : [publicHost, ...aliases];
  for (const [id, name] of cardMap) {
    if (!publicNames.includes(name)) throw new HostConfigError(`CARD_HOSTS: ${id}=${name} is not a public name (PUBLIC_HOST or PUBLIC_ALIASES).`);
    if (redirectHosts.includes(name)) throw new HostConfigError(`CARD_HOSTS: ${name} only redirects (REDIRECT_HOSTS); a card cannot point there.`);
  }
  if (publicHost !== null) {
    // The default card links and the redirect go to PUBLIC_BASE_URL: it must be a name that serves the game.
    if (base.hostname === appHostname) {
      throw new HostConfigError(`PUBLIC_BASE_URL (${base.host}) is the private name (APP_BASE_URL): QR codes would send the internet to the tailnet.`);
    }
    if (!publicNames.includes(base.hostname)) {
      throw new HostConfigError(`PUBLIC_BASE_URL (${base.host}) is not a public name (PUBLIC_HOST or PUBLIC_ALIASES).`);
    }
    if (redirectHosts.includes(base.hostname)) {
      throw new HostConfigError(`PUBLIC_BASE_URL (${base.host}) is a redirect host (REDIRECT_HOSTS): the redirect would loop to itself.`);
    }
    if (base.hostname !== publicHost) {
      warnings.push(`PUBLIC_BASE_URL (${base.host}) is not on PUBLIC_HOST (${publicHost}): the default card links and the redirect go there.`);
    }
  }

  const cardSites = {} as Record<CardHostId, string>;
  for (const id of CARD_HOST_IDS) {
    const name = cardMap.get(id);
    if (id === DEFAULT_CARD_HOST || name === undefined) {
      cardSites[id] = base.href;
      if (id !== DEFAULT_CARD_HOST && publicHost !== null) warnings.push(`CARD_HOSTS has no ${id}: its links use PUBLIC_BASE_URL.`);
      continue;
    }
    const site = new URL(base.href);
    site.hostname = name;
    cardSites[id] = site.href;
  }

  const allowedHosts = new Set(
    (env.ALLOWED_HOSTS ? env.ALLOWED_HOSTS.split(',') : [`localhost:${port}`, `127.0.0.1:${port}`]).map(allowedHostEntry).filter((h) => h !== ''),
  );
  for (const site of Object.values(cardSites)) allowedHosts.add(new URL(site).host);
  if (appHost) allowedHosts.add(appHost);
  for (const name of publicNames) allowedHosts.add(name);

  const allowedOrigins = new Set<string>();
  for (const host of allowedHosts) {
    allowedOrigins.add(`https://${host}`);
    if (LOCAL_HOSTNAMES.has(host.replace(/:\d+$/, ''))) allowedOrigins.add(`http://${host}`);
  }
  if (base.protocol === 'http:') allowedOrigins.add(base.origin);
  // The public names only serve the game: no admin form is ever posted from one of them.
  for (const origin of [...allowedOrigins]) {
    if (publicNames.includes(new URL(origin).hostname)) allowedOrigins.delete(origin);
  }

  return { appHost, publicHost, publicNames, redirectHosts, redirectOrigin: base.origin, cardSites, allowedHosts, allowedOrigins, warnings };
}
