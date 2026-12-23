// Run with `npm test`. Keeps the app's own internet list, the platform manifest and the
// platform compose file in step, and checks the internet guard and the static path rules.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { cardQr } from './cards.ts';
import { CARD_HOST_IDS, DEFAULT_CARD_HOST, resolveHosts } from './hosts.ts';
import { GAME_PATH, INTERNET_PATHS, isInternetPath, isOffListInternetRequest, redirectLocation } from './internet.ts';
import { resolveStaticPath, slashRedirectLocation } from './static.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name: string): string => readFileSync(path.join(ROOT, name), 'utf8');
const manifest = read('scaffoldes.app.yaml');
const platformCompose = read('docker-compose.platform.yml');

// The items of one list in the manifest's exposure part: "    - /path" lines under
// "  <key>:". Plain text on purpose: no YAML parser in the app.
function manifestList(key: string): string[] {
  const lines = manifest.split('\n');
  const start = lines.findIndex((line) => new RegExp(`^  ${key}:`).test(line));
  assert.ok(start > -1, `exposure.${key} is in scaffoldes.app.yaml`);
  const inline = /\[(.*)\]/.exec(lines[start]);
  if (inline) return inline[1].split(',').map((s) => s.trim()).filter((s) => s !== '');
  const items: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\s*#/.test(line) || line.trim() === '') continue;
    const item = /^ {4}- (\S+)/.exec(line);
    if (!item) break;
    items.push(item[1]);
  }
  return items;
}

function manifestValue(key: string): string {
  return new RegExp(`^\\s*${key}:\\s*(\\S+)`, 'm').exec(manifest)?.[1] ?? '';
}

function composeEnv(key: string): string {
  return new RegExp(`^\\s+${key}:\\s*"?([^"\\s]+)"?`, 'm').exec(platformCompose)?.[1] ?? '';
}

describe('scaffoldes.app.yaml (what the internet can reach on the platform)', () => {
  it('lists exactly the app internet paths as public paths, all anonymous', () => {
    assert.deepEqual(manifestList('public_paths'), [...INTERNET_PATHS]);
    assert.deepEqual(manifestList('anonymous'), [...INTERNET_PATHS]);
    assert.deepEqual(manifestList('sign_in'), []);
  });

  it('uses public-paths with a private name and public names that match the compose environment', () => {
    assert.equal(manifestValue('level'), 'public-paths');
    const privateName = manifestValue('url');
    const publicName = manifestValue('public_host');
    assert.equal(privateName, 'christmas-card-admin.scaffoldes.be');
    assert.equal(publicName, 'christmas-card.scaffoldes.be');
    assert.notEqual(privateName, publicName);
    assert.equal(composeEnv('PUBLIC_HOST'), publicName);
    assert.equal(composeEnv('APP_BASE_URL'), `https://${privateName}`);
    assert.equal(composeEnv('PUBLIC_BASE_URL'), `https://${publicName}${GAME_PATH}`);
  });

  it('lists the same public aliases in the manifest and in PUBLIC_ALIASES (F19)', () => {
    const aliases = manifestList('public_aliases');
    assert.deepEqual(aliases, ['steven-card.scaffoldes.be', 'nestchristmas.scaffoldes.be']);
    assert.deepEqual(composeEnv('PUBLIC_ALIASES').split(','), aliases);
    assert.ok(!aliases.includes(manifestValue('url')), 'the private name is never public');
    assert.ok(!aliases.includes(manifestValue('public_host')));
  });

  it('gives every public name a role and lets the server answer every name (F19)', () => {
    const aliases = manifestList('public_aliases');
    const cardNames = composeEnv('CARD_HOSTS').split(',').map((pair) => pair.split('=')[1]);
    const redirects: string[] = composeEnv('REDIRECT_HOSTS').split(',').filter((n) => n !== '');
    // Cut-over step 1: empty (nestchristmas is a plain alias that serves the game); step 2: nestchristmas only.
    assert.ok(redirects.every((n): boolean => n === 'nestchristmas.scaffoldes.be'), redirects.join(','));
    // An alias is a card host, a redirect host, or a plain alias (neither); never both.
    for (const alias of aliases) assert.ok(!(cardNames.includes(alias) && redirects.includes(alias)), `${alias}: not a card host and a redirect at once`);
    for (const name of [...cardNames, ...redirects]) assert.ok(aliases.includes(name), `${name} is a manifest alias`);
    const allowed = composeEnv('ALLOWED_HOSTS').split(',');
    for (const name of [manifestValue('url'), manifestValue('public_host'), ...aliases]) assert.ok(allowed.includes(name), `ALLOWED_HOSTS has ${name}`);
  });

  it('resolves the compose environment in the app to the manifest names, every public name locked (F19)', () => {
    const env = Object.fromEntries(['PUBLIC_HOST', 'PUBLIC_ALIASES', 'CARD_HOSTS', 'REDIRECT_HOSTS', 'ALLOWED_HOSTS'].map((k) => [k, composeEnv(k)]));
    const hosts = resolveHosts(env, composeEnv('PUBLIC_BASE_URL'), new URL(composeEnv('APP_BASE_URL')).host, 3000);
    const publicNames = [manifestValue('public_host'), ...manifestList('public_aliases')];
    assert.deepEqual(hosts.warnings, []);
    assert.deepEqual([...hosts.publicNames], publicNames);
    assert.deepEqual([...hosts.redirectHosts], composeEnv('REDIRECT_HOSTS').split(',').filter((n) => n !== ''));
    assert.equal(hosts.redirectOrigin, 'https://christmas-card.scaffoldes.be');
    assert.deepEqual(hosts.cardSites, {
      'christmas-card': 'https://christmas-card.scaffoldes.be/play/',
      'steven-card': 'https://steven-card.scaffoldes.be/play/',
    });
    for (const name of publicNames) {
      assert.ok(hosts.allowedHosts.has(name), name);
      assert.ok(![...hosts.allowedOrigins].some((o) => new URL(o).hostname === name), `no POST origin on ${name}`);
      assert.equal(isOffListInternetRequest('/admin', { host: name }, hosts.publicNames), true, name);
    }
    assert.ok(hosts.allowedOrigins.has(`https://${manifestValue('url')}`));
  });

  it('keeps every card link a version 5 QR code with a 22-character token (F19)', () => {
    const hosts = resolveHosts(
      Object.fromEntries(['PUBLIC_HOST', 'PUBLIC_ALIASES', 'CARD_HOSTS', 'REDIRECT_HOSTS', 'ALLOWED_HOSTS'].map((k) => [k, composeEnv(k)])),
      composeEnv('PUBLIC_BASE_URL'),
      null,
      3000,
    );
    assert.equal(CARD_HOST_IDS[0], DEFAULT_CARD_HOST);
    for (const id of CARD_HOST_IDS) {
      const url = `${hosts.cardSites[id]}#${'q8KxZ0vR3mTfLw9JpYc2aA'}`;
      assert.equal(cardQr(url).version, 5, url);
    }
  });

  it('serves the game below a public path, built for that path', () => {
    assert.ok(isInternetPath(GAME_PATH));
    assert.match(platformCompose, new RegExp(`VITE_BASE:\\s*"?${GAME_PATH.replace(/\//g, '\\/')}"?`));
  });

  it('names the platform compose file and publishes no port', () => {
    assert.equal(manifestValue('compose'), 'docker-compose.platform.yml');
    assert.doesNotMatch(platformCompose, /^\s*ports:/m);
    assert.doesNotMatch(platformCompose, /^\s*env_file:/m);
  });
});

describe('internet guard', () => {
  const names = ['christmas-card.scaffoldes.be', 'steven-card.scaffoldes.be', 'nestchristmas.scaffoldes.be'];
  const admin = 'christmas-card-admin.scaffoldes.be';
  const h = (host: string, xfh?: string) => ({ host, 'x-forwarded-host': xfh });

  it('lets the game through on every public name', () => {
    for (const pub of names) {
      for (const p of ['/play', '/play/', '/play/assets/index-abc.js', '/play/api/level']) {
        assert.equal(isOffListInternetRequest(p, h(pub), names), false, `${pub}${p}`);
      }
    }
  });

  it('refuses everything else on every public name, whatever header names it', () => {
    for (const pub of names) {
      for (const p of ['/', '/admin', '/admin/login', '/healthz', '/playground', '/christmas-game/', '/play%2f..']) {
        assert.equal(isOffListInternetRequest(p, h(pub), names), true, `${pub}${p}`);
        assert.equal(isOffListInternetRequest(p, h(`${pub}:443`), names), true, p);
        assert.equal(isOffListInternetRequest(p, h(`${pub.toUpperCase()}.`), names), true, p);
        assert.equal(isOffListInternetRequest(p, h(admin, pub), names), true, p);
        assert.equal(isOffListInternetRequest(p, h(admin, `other.example, ${pub}`), names), true, p);
        assert.equal(isOffListInternetRequest(p, { host: [admin, pub] as unknown as string }, names), true, p);
      }
    }
  });

  it('leaves the private name and local use alone', () => {
    assert.equal(isOffListInternetRequest('/admin', h(admin), names), false);
    assert.equal(isOffListInternetRequest('/admin', h('evil-christmas-card.scaffoldes.be'), names), false, 'whole names only');
    assert.equal(isOffListInternetRequest('/admin', h(names[0]), []), false);
  });
});

describe('the redirect of an old public name (F19)', () => {
  const OLD = ['nestchristmas.scaffoldes.be'];
  const TARGET = 'https://christmas-card.scaffoldes.be';
  const loc = (raw: string, host = OLD[0]) => {
    const u = new URL(raw, 'http://localhost');
    return redirectLocation(u.pathname, u.search, { host }, OLD, TARGET);
  };

  it('keeps path and query, on the default card host', () => {
    assert.equal(loc('/play/'), 'https://christmas-card.scaffoldes.be/play/');
    assert.equal(loc('/play'), 'https://christmas-card.scaffoldes.be/play');
    assert.equal(loc('/play/?coach'), 'https://christmas-card.scaffoldes.be/play/?coach');
    assert.equal(loc('/play/assets/index-1.js?v=2&x=%20y'), 'https://christmas-card.scaffoldes.be/play/assets/index-1.js?v=2&x=%20y');
    assert.equal(loc('/play/', 'NESTCHRISTMAS.scaffoldes.be:443'), 'https://christmas-card.scaffoldes.be/play/');
  });

  it('only redirects /play paths on a redirect name', () => {
    for (const p of ['/', '/admin', '/healthz', '/playground', '/christmas-game/']) assert.equal(loc(p), null, p);
    assert.equal(loc('/play/', 'christmas-card.scaffoldes.be'), null);
    assert.equal(loc('/play/', 'steven-card.scaffoldes.be'), null);
    assert.equal(loc('/play/', 'christmas-card-admin.scaffoldes.be'), null);
    assert.equal(redirectLocation('/play/', '', { host: OLD[0] }, [], TARGET), null);
  });

  it('is no open redirect: the target host never comes from the request', () => {
    for (const raw of ['/play//evil.example/', '/play/..//evil.example', '/play/?//evil.example', '/play/?%0d%0aSet-Cookie:x=1', '/play/@evil.example', '/play/%2f%2fevil.example']) {
      const l = loc(raw);
      if (l === null) continue;
      assert.equal(new URL(l).origin, TARGET, `${raw} -> ${l}`);
      assert.ok(!/[\r\n]/.test(l), l);
    }
    assert.equal(redirectLocation('/play/', '?a\r\nb', { host: OLD[0] }, OLD, TARGET), 'https://christmas-card.scaffoldes.be/play/?ab');
    assert.equal(loc('/play/../admin'), null, 'dot segments are resolved before the check');
  });
});

describe('static paths', () => {
  const dist = path.join(ROOT, 'dist');
  it('maps plain paths inside dist/', () => {
    assert.equal(resolveStaticPath(dist, '/'), path.join(dist, 'index.html'));
    assert.equal(resolveStaticPath(dist, '/assets/a.js'), path.join(dist, 'assets/a.js'));
  });
  it('refuses traversal, encoded traversal, dotfiles and bad encodings', () => {
    for (const p of ['/../private/recipients.json', '/%2e%2e/private/x', '/..%2f..%2fetc%2fpasswd', '/.env', '/a/%00', '/%ZZ', '/a\\..\\b']) {
      assert.equal(resolveStaticPath(dist, p), null, p);
    }
  });
});

describe('the /play -> /play/ redirect (F18 coach flag)', () => {
  const loc = (raw: string) => slashRedirectLocation('/play', new URL(raw, 'http://localhost').search);
  it('keeps the query string, so /play?coach#<token> keeps its flag', () => {
    assert.equal(loc('/play?coach'), '/play/?coach');
    assert.equal(loc('/play?coach=1&x=2'), '/play/?coach=1&x=2');
  });
  it('adds nothing without a query', () => {
    assert.equal(loc('/play'), '/play/');
    assert.equal(loc('/play?'), '/play/');
  });
  it('never leaves the prefix and never carries CR / LF or a fragment', () => {
    for (const raw of ['/play?//evil.example', '/play?%0d%0aSet-Cookie:x=1', '/play?a#frag', '/play?http://evil.example/']) {
      const l = loc(raw);
      assert.ok(l.startsWith('/play/?') || l === '/play/', l);
      assert.ok(!/[\r\n#]/.test(l), l);
      assert.equal(new URL(l, 'http://localhost').host, 'localhost', l);
    }
    assert.equal(slashRedirectLocation('/play', '?a\r\nb#c'), '/play/?abc', 'stripped');
  });
});
