// Run with `npm test`. Keeps the app's own internet list, the platform manifest and the
// platform compose file in step, and checks the internet guard and the static path rules.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { GAME_PATH, INTERNET_PATHS, isInternetPath, isOffListInternetRequest } from './internet.ts';
import { resolveStaticPath } from './static.ts';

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

  it('uses public-paths with two different names that match the compose environment', () => {
    assert.equal(manifestValue('level'), 'public-paths');
    const privateName = manifestValue('url');
    const publicName = manifestValue('public_host');
    assert.notEqual(privateName, publicName);
    assert.equal(composeEnv('PUBLIC_HOST'), publicName);
    assert.equal(composeEnv('APP_BASE_URL'), `https://${privateName}`);
    assert.equal(composeEnv('PUBLIC_BASE_URL'), `https://${publicName}${GAME_PATH}`);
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
  const pub = 'nestchristmas.scaffoldes.be';
  const h = (host: string, xfh?: string) => ({ host, 'x-forwarded-host': xfh });

  it('lets the game through on the public name', () => {
    for (const p of ['/play', '/play/', '/play/assets/index-abc.js']) {
      assert.equal(isOffListInternetRequest(p, h(pub), pub), false, p);
    }
  });

  it('refuses everything else on the public name, whatever header names it', () => {
    for (const p of ['/', '/admin', '/admin/login', '/healthz', '/playground', '/christmas-game/', '/play%2f..']) {
      assert.equal(isOffListInternetRequest(p, h(pub), pub), true, p);
      assert.equal(isOffListInternetRequest(p, h(`${pub}:443`), pub), true, p);
      assert.equal(isOffListInternetRequest(p, h(`${pub}.`), pub), true, p);
      assert.equal(isOffListInternetRequest(p, h('nestchristmas-admin.scaffoldes.be', pub), pub), true, p);
    }
  });

  it('leaves the private name and local use alone', () => {
    assert.equal(isOffListInternetRequest('/admin', h('nestchristmas-admin.scaffoldes.be'), pub), false);
    assert.equal(isOffListInternetRequest('/admin', h(pub), null), false);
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
