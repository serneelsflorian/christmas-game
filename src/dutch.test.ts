// F27: everything a player can see or hear is Dutch. The built game (all of its scripts and its page) and the server's
// answers outside the admin are searched for English, and the parts that sentences are made from are checked.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { build, parseSync } from 'vite';
import { cardTag, signature } from './present.ts';
import { GUIDE_TEXT } from './guide/config.ts';
import { JIGSAW_TEXT } from './jigsaw/config.ts';
import { MUSIC_TEXT } from './music/music.ts';
import { itemIdsFor, levelPlan, timeCaption, type SceneLayout } from './rules.ts';
import { DIFFICULTIES, startCardTexts } from './levelConfig.ts';
import { isCardSceneId, RENDERED_LIVE, SCENES } from './sceneList.ts';
import { renderedConfig, type SceneTexts } from './render/manifest.ts';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const json = (file: string) => JSON.parse(read(file));

/** Words that are in nearly every English sentence and in no Dutch one ("is", "in", "of", "open" are in both). */
const ENGLISH =
  /(?<![\w-])(the|your|you|this|that|it|its|and|to|for|from|with|when|here|there|now|again|not|almost|left|tap|drag|take|put|find|look|help|start|piece|pieces|thing|things|spot|present|puzzle|solve|solved|card|christmas|merry|photo|music|tidy|tidied|loading|please|try|minutes?|message|give|goes|how|play|close|show|back|all|more|one|wrong|later|found)(?![\w-])/i;
/** Two words of a sentence, or one with a capital: not a class name, an event, a CSS value or an id. */
const SENTENCE = /^\s*[A-Z][a-z]+[.!?…]?\s*$|[A-Za-z’']{2,}[,.:!?…]?\s+[A-Za-z’'{$]/;

/** Not for players. The scene names are the admin's (src/sceneList.ts); the song titles are the usual ones. */
const ALLOWED = [
  ...SCENES.map((s) => s.name),
  'Jingle Bells',
  'Deck the Halls',
  'We Wish You a Merry Christmas',
  '(orientation: landscape) and (max-height: 500px)',
];
/** "start" is a word of both languages. The texts that use the Dutch one, in full, so an English one is still found. */
const DUTCH_START = ['Start de race', 'Start!'];

interface Node {
  type: string;
  [k: string]: unknown;
}
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && typeof (v as Node).type === 'string';

/** Every text in a script, without comments and without what only a developer sees (errors, the console, the art). */
function textsOf(name: string, code: string): string[] {
  const out: string[] = [];
  const visit = (n: Node): void => {
    if (/^(New|Call)Expression$/.test(n.type) && /^(Error|Super)$/.test(String((n.callee as Node).name ?? (n.callee as Node).type))) return;
    if (n.type === 'CallExpression' && isNode((n.callee as Node).object) && ((n.callee as Node).object as Node).name === 'console') return;
    if (n.type === 'ImportDeclaration') return;
    if (n.type === 'Property' && /^(_.*|order)$/.test(String((n.key as Node).name ?? (n.key as Node).value)) && isNode(n.value) && /Literal$/.test(n.value.type)) return; // the notes in the JSON files
    if (n.type === 'Literal' && typeof n.value === 'string') out.push(n.value);
    if (n.type === 'TemplateLiteral') out.push((n.quasis as { value: { cooked: string } }[]).map((q) => q.value.cooked).join('{…}'));
    for (const v of Object.values(n)) for (const c of Array.isArray(v) ? v : [v]) if (isNode(c)) visit(c);
  };
  const { program, errors } = parseSync(name, code);
  assert.deepEqual(errors, []);
  visit(program as unknown as Node);
  // markup (icons, the turned phone's note): only its texts, without a drawing's <title>, which svg() in src/assets.ts takes out
  return out.flatMap((t) => (/<[a-z]/.test(t) ? [...t.replace(/<title>[^<]*<\/title>/g, '').matchAll(/>([^<>]+)</g)].map((m) => m[1]) : [t]));
}
const CLASSES = /^[a-z\d_ {…}-]*[a-z]-[a-z\d_ {…}-]*$/;
const english = (texts: string[]) => texts.filter((t) => ENGLISH.test(t) && SENTENCE.test(t) && !CLASSES.test(t) && !ALLOWED.includes(t) && !DUTCH_START.includes(t));

/** A small thing (-je) with "de": the noun is the last word before "met", "van" and the like. */
const deTje = (label: string) => /^de .*je$/.test(label.split(/ (?:met|van|voor|aan) /)[0]);

/** Each scene as it can be played: flat, and rendered over it. A room for the race only is rendered, in normal, without a present. */
const versions = SCENES.flatMap(({ id }) => {
  const dir = `design/scenes/${id}/`;
  const flat = json(`${dir}scene.json`) as SceneTexts & { layout: string };
  const layout = (id === 'living-room' ? json('design/targets.json') : json(dir + flat.layout)) as SceneLayout;
  const card = isCardSceneId(id);
  const all = card ? [{ what: `${id} (flat)`, card: card as boolean, cfg: flat as SceneTexts, layout }] : [];
  if (RENDERED_LIVE[id] || !card) {
    const m = json(`${dir}render/render.json`);
    all.push({ what: `${id} (rendered)`, card, cfg: renderedConfig(flat, m), layout: m.layout ? json(`${dir}render/${m.layout}`) : layout });
  }
  return all;
});

describe('F27: Dutch for the players', () => {
  it('the search finds English, and leaves Dutch and code alone', () => {
    const code = `
      // Tap to open
      const a = 'Tap to open', b = \`\${1} pieces left\`, c = 'Solved!', d = '<span>Turn your phone upright</span>', k = 'Start!', l = 'Start the race';
      const i = 'Message', j = 'Give me a tip';
      const e = 'card start-card', f = 'Tik om te openen', g = 'translate(0px, 4px)', h = 'present';
      throw new Error('This is for the console');`;
    assert.deepEqual(english(textsOf('x.ts', code)), ['Tap to open', '{…} pieces left', 'Solved!', 'Turn your phone upright', 'Start the race', 'Message', 'Give me a tip']);
  });

  it('the article check sees a small thing with "de", with a word before it or a part after it', () => {
    assert.deepEqual(['de rode vogeltje', 'de potje met de ster', 'het rode vogeltje', 'de rode laarsjes', 'de doos met het lampje'].map(deTje), [true, true, false, false, false]);
  });

  it('no English in the built game', async () => {
    const built = await build({ logLevel: 'silent', build: { write: false } });
    const files = (Array.isArray(built) ? built : [built]).flatMap((b) => ('output' in b ? b.output : []));
    const scripts = files.filter((f) => f.type === 'chunk');
    const texts = scripts.flatMap((f) => textsOf(f.fileName, f.code));
    // the search does see the texts: one of the code, one of a scene
    for (const t of ['Begin met opruimen', 'de rode kerstbal']) assert.ok(texts.includes(t), t);
    assert.deepEqual(english(texts), []);
    const page = files.find((f) => f.fileName === 'index.html');
    assert.ok(page?.type === 'asset');
    const html = String(page.source);
    assert.match(html, /<html lang="nl">/);
    assert.deepEqual(english([...html.matchAll(/>([^<>]+)<|(?:aria-label|content)="([^"]+)"/g)].map((m) => m[1] ?? m[2])), []);
    for (const f of files) {
      if (f.type !== 'asset' || !f.fileName.endsWith('.css')) continue;
      assert.deepEqual(english([...String(f.source).matchAll(/content:\s*(["'])(.*?)\1/g)].map((m) => m[2])), [], f.fileName);
    }
  });

  it('no English in what the server says next to the game', () => {
    assert.deepEqual(english(textsOf('static.ts', read('server/static.ts'))), []);
    // server/index.ts is mostly the admin; the answers to everyone else are from handle() on
    const index = read('server/index.ts');
    const from = index.indexOf('async function handle(');
    const to = index.indexOf('\nserver.', from); // after it: starting and stopping
    assert.ok(from > 0 && to > from);
    const texts = textsOf('index.ts', index.slice(from, to));
    assert.ok(texts.includes('Er ging iets mis. Probeer het straks nog eens.'));
    // left: an unknown host name (no card points to one) and the admin's own error
    assert.deepEqual(english(texts), ['Unknown host. Add it to ALLOWED_HOSTS if this is intended.', 'Something went wrong. See the server log.']);
  });

  for (const { what, card, cfg, layout } of versions) {
    it(`${what}: every item and place has its article, and fits its sentence`, () => {
      for (const difficulty of card ? DIFFICULTIES : (['normal'] as const)) {
        const plan = levelPlan(layout, undefined, difficulty);
        const ids = [...itemIdsFor(layout, undefined, difficulty), ...plan.decor.map((d) => d.id)];
        assert.ok(ids.length >= 8);
        for (const id of ids) {
          assert.match(cfg.labels[id] ?? '', /^(de|het) \p{Ll}[\p{Ll} ]*\p{Ll}$/u, `${id} (${difficulty})`);
          // adjectives after "het" end in -e too: this is the definite form; a small thing is always "het"
          if (deTje(cfg.labels[id])) assert.fail(`${id}: ${cfg.labels[id]} should be "het"`);
        }
        const names = ids.map((id) => cfg.labels[id]);
        assert.equal(new Set(names).size, names.length, `each item has its own name (${difficulty})`);
      }
      assert.match(cfg.basketWord ?? 'de mand', /^(de|het) \p{Ll}+$/u);
      if (!card) return assert.deepEqual(english([cfg.roomLabel, ...Object.values(cfg.labels)]), []);
      assert.match(cfg.presentPlace, /^(onder|op|aan|bij|in|naast) (de|het) [^.]+$/);
      const texts = [cfg.roomLabel, cfg.defaultGreeting, cfg.cardTitle ?? '', cfg.cardEyebrow ?? ''];
      assert.deepEqual(english([...texts, ...Object.values(cfg.labels), cfg.presentPlace]), []);
      assert.ok([...cfg.defaultGreeting].length <= 200);
    });
  }

  it('no dashes and no contractions with a hyphen', () => {
    const say = (v: unknown): string[] =>
      typeof v === 'string' ? [v] : typeof v === 'function' ? [String((v as (...a: unknown[]) => unknown)(2, 3, true))] : Array.isArray(v) ? v.flatMap(say) : [];
    const texts = [
      ...[GUIDE_TEXT, JIGSAW_TEXT, MUSIC_TEXT].flatMap((t) => Object.values(t).flatMap(say)),
      ...versions.flatMap(({ cfg }) => [cfg.roomLabel, cfg.defaultGreeting ?? '', ...Object.values(cfg.labels)]),
      ...['src/race/ui.ts', 'src/race/time.ts'].flatMap((f) => textsOf(f, read(f)).filter((t) => SENTENCE.test(t) && !CLASSES.test(t))),
    ];
    assert.ok(texts.length > 200);
    for (const t of texts) assert.doesNotMatch(t, /[–—]|\p{L}-(ie|je|ze|we|t|m|r)(?!\p{L})/u);
  });

  it('numbers and names', () => {
    assert.deepEqual([60, 120, 180].map(timeCaption), ['Duurt ongeveer 1 minuut.', 'Duurt ongeveer 2 minuten.', 'Duurt ongeveer 3 minuten.']);
    assert.deepEqual([1, 2].map(GUIDE_TEXT.piecesLeft), ['Nog 1 stukje', 'Nog 2 stukjes']);
    assert.deepEqual([1, 2].map((n) => GUIDE_TEXT.thingsLeft(n, false)), ['Nog 1 ding op te ruimen', 'Nog 2 dingen op te ruimen']);
    assert.deepEqual([1, 2].map((n) => GUIDE_TEXT.thingsLeft(n, true)), ['Nog 1 ding, en dan het grote cadeau', 'Nog 2 dingen, en dan het grote cadeau']);
    assert.equal(startCardTexts({ name: 'Zoë', greeting: '' }, { defaultGreeting: '' }).title, 'Vrolijk kerstfeest, Zoë!');
    assert.deepEqual([cardTag('Zoë'), cardTag(''), signature('Oma', 'porch'), signature('Oma', 'office')], ['Voor\u00A0Zoë', 'Voor\u00A0jou', 'Liefs,\u00A0Oma', 'Groetjes,\u00A0Oma']);
  });
});
