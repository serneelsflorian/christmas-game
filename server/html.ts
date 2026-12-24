// HTML pages of the admin (/admin). Every user-provided value goes through esc().

import {
  CARD_EYEBROW_MAX_LENGTH,
  CARD_TITLE_MAX_LENGTH,
  type Difficulty,
  DIFFICULTIES,
  DEFAULT_FROM,
  FROM_MAX_LENGTH,
  GREETING_MAX_LENGTH,
  MESSAGE_MAX_LENGTH,
  MESSAGE_MAX_LINE_BREAKS,
  signOff,
  startCardTexts,
} from '../src/levelConfig.ts';
import { ranked, timeText } from '../src/race/time.ts';
import { CARD_SCENES, type CardSceneId, DEFAULT_SCENE, isCardSceneId, sceneName, thingsOf } from '../src/sceneList.ts';
import { foldingGuide } from './foldingGuide.ts';
import { PHOTO_MAX_BYTES } from './photo.ts';
import { PRINT_LIMITS, PRINT_MESSAGE_MAX_LINE_BREAKS, type PrintField, printTexts } from './printTexts.ts';
import { CARD_HOST_IDS, type CardHostId, DEFAULT_CARD_HOST, isCardHostId } from './hosts.ts';
import type { RaceStore, RaceTime } from './race.ts';
import { standardTexts } from './sceneTexts.ts';
import { WISH_MESSAGE } from '../src/wishes.ts';
import { cardEyebrowOf, cardHostOf, cardTitleOf, difficultyOf, fromOf, greetingOf, jigsawExtOf, messageOf, noPresentOf, photoExtOf, printOf, raceOf, sceneOf, type ImageKind, type Recipient } from './store.ts';
import { sceneThumb } from './sceneThumb.ts';

export function esc(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function csrfField(token: string): string {
  return `<input type="hidden" name="csrf" value="${esc(token)}">`;
}

const ADMIN_CSS = `
  body { font: 15px/1.4 system-ui, sans-serif; margin: 2rem auto; max-width: 980px; padding: 0 1rem; color: #222; }
  h1 { font-size: 1.4rem; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border-bottom: 1px solid #ddd; padding: .5rem; text-align: left; vertical-align: top; }
  td.qr svg { width: 120px; height: 120px; display: block; }
  code { font-size: 12px; word-break: break-all; }
  .error { background: #fde8e8; border: 1px solid #e0a0a0; padding: .5rem .75rem; }
  .notice { background: #eef6ee; border: 1px solid #a0c8a0; padding: .5rem .75rem; }
  .warn { background: #fff6dc; border: 1px solid #e0c870; padding: .5rem .75rem; }
  .bar { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; }
  form.inline { display: inline; }
  input[type=text], input[type=password] { padding: .35rem; font-size: 15px; }
  button { padding: .35rem .8rem; font-size: 15px; cursor: pointer; }
  a.button { display: inline-block; padding: .4rem .9rem; color: #fff; background: #17513b; border-radius: 4px; text-decoration: none; }
  button.danger { color: #fff; background: #b3261e; border: 1px solid #8c1d17; }
  input.wide { width: 100%; max-width: 40rem; box-sizing: border-box; }
  textarea { font: inherit; padding: .35rem; width: 100%; max-width: 40rem; }
  fieldset { border: 1px solid #ddd; margin: 1rem 0; max-width: 42rem; }
  label.block { display: block; margin: .75rem 0 .25rem; font-weight: 600; }
  img.photo { max-width: 240px; max-height: 240px; display: block; border: 1px solid #ccc; margin: .5rem 0; }
  .hint { color: #555; font-size: 13px; }
  .scenes { display: flex; gap: .75rem; flex-wrap: wrap; }
  .scenes label { display: flex; flex-direction: column; align-items: center; gap: .25rem; padding: .4rem; border: 2px solid #ddd; border-radius: 6px; cursor: pointer; }
  .scenes label:has(input:checked) { border-color: #2f7a5b; background: #eef6ee; }
  .scenes label:has(input:focus-visible) { outline: 2px solid #1a5fb4; outline-offset: 2px; }
  .scenes img { display: block; width: 64px; height: auto; border: 1px solid #ccc; }
`;

/**
 * Admin label of a difficulty. The number of things comes from the scene list (src/sceneList.ts); when
 * scenes differ, the label leaves the number out rather than show a wrong one.
 */
export function difficultyLabel(d: Difficulty): string {
  const counts = new Set(CARD_SCENES.map((sc) => thingsOf(sc.id)[d]));
  const n = counts.size === 1 ? [...counts][0] : null;
  // F12 (difficulty.md section 9): normal takes a first-time adult about 3 minutes in every scene.
  if (d === 'normal') return n === null ? 'Normal (about 3 min)' : `Normal (${n} things, about 3 min)`;
  return n === null ? 'Easy (fewer things)' : `Easy (${n} things)`;
}

/**
 * F11: one radio button per scene, each with its thumbnail (served from /admin/scenes/<id>.svg or .webp,
 * same origin, behind the login) and its name as the label. Works without JavaScript.
 * F13: thumbnails differ in height (the kitchen's is cropped, 128 x 190): 64 px wide, height from the SVG.
 * `selected` null checks no radio: the form then sends no scene and the stored one is kept.
 */
export function scenePicker(selected: CardSceneId | null, note = ''): string {
  const options = CARD_SCENES.map(
    (sc) => `<label><input type="radio" name="scene" value="${esc(sc.id)}"${sc.id === selected ? ' checked' : ''}>
      <img src="${esc(sceneThumb(sc.id).href)}" alt="" width="64"> <span>${esc(sc.name)}</span></label>`,
  ).join('\n    ');
  return `<fieldset>
    <legend>Scene</legend>
    ${note ? `<p class="hint">${esc(note)}</p>\n    ` : ''}<div class="scenes">
    ${options}
    </div>
  </fieldset>`;
}

/**
 * F19: one radio button per card host, labelled with the host name its links use (`sites`: the game URL
 * of every card host). `selected` null checks no radio: the form then sends none and the stored one is kept.
 */
export function cardHostPicker(selected: CardHostId | null, sites: Readonly<Record<CardHostId, string>>, note = ''): string {
  const options = CARD_HOST_IDS.map(
    (id) => `<label><input type="radio" name="cardHost" value="${esc(id)}"${id === selected ? ' checked' : ''}> ${esc(id)}${
      id === DEFAULT_CARD_HOST ? ' (default)' : ''
    } <small>${esc(new URL(sites[id]).host)}</small></label>`,
  ).join('<br>\n    ');
  return `<fieldset>
    <legend>Card host</legend>
    ${note ? `<p class="hint">${esc(note)}</p>\n    ` : ''}${options}
    <div class="hint">The QR code, the printed card and the link use this name. Changing it keeps the token: links on
    every name keep working, but a card printed before the change shows the old name.</div>
  </fieldset>`;
}

/** F26: the checkbox for the race. The hidden 0 tells the server that the form had the checkbox (server/index.ts checkboxField). */
export function racePicker(checked: boolean): string {
  return `<fieldset>
    <legend>Race</legend>
    <input type="hidden" name="race" value="0">
    <label><input type="checkbox" name="race" value="1"${checked ? ' checked' : ''}> Takes part in the race</label>
    <div class="hint">Everybody who takes part tidies the same room against the clock and sees the others' names and best
    times. Off: this card has no race and is not on the scoreboard; a time that is there already is kept.</div>
  </fieldset>`;
}

/** F28: the checkbox for a card without a present, with the same hidden 0. */
export function noPresentPicker(checked: boolean): string {
  return `<fieldset>
    <legend>Present or wishes</legend>
    <input type="hidden" name="noPresent" value="0">
    <label><input type="checkbox" name="noPresent" value="1"${checked ? ' checked' : ''}> No present, only christmas wishes</label>
    <div class="hint">On: neither the game nor the printed card promises a present, and the big box opens to a christmas wish.
    The grey standard texts change once this is saved. Texts you typed yourself stay as they are.</div>
  </fieldset>`;
}

/** "1:52.3" */
const raceTime = (ms: number): string => timeText(ms).replace(',', '.');
const WHEN = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Brussels' });

/** F26: the times of the race, ranked as the players see them, with below those the times that are not on the board. */
function raceSection(recipients: readonly Recipient[], times: Pick<RaceStore, 'get'>): string {
  const timed = recipients.flatMap((r) => {
    const time = times.get(r.id);
    return time ? [{ r, name: r.name, ms: time.ms, at: time.at }] : [];
  });
  const row = (x: (typeof timed)[number], rank: string) => `<tr>
  <td>${rank}</td>
  <td>${esc(x.name)}${rank ? '' : '<br><small>does not take part, not on the scoreboard</small>'}</td>
  <td>${raceTime(x.ms)}</td>
  <td>${esc(WHEN.format(new Date(x.at)))}</td>
  <td><a href="/admin/race/${esc(x.r.id)}/remove">Remove…</a></td>
</tr>`;
  const rows = [
    ...ranked(timed.filter((x) => raceOf(x.r))).map((x) => row(x, String(x.rank))),
    ...timed.filter((x) => !raceOf(x.r)).map((x) => row(x, '')),
  ];
  const taking = recipients.filter(raceOf).length;
  return `<h2 id="race">Race</h2>
<p>${taking} of ${recipients.length} recipient${recipients.length === 1 ? '' : 's'} ${taking === 1 ? 'takes' : 'take'} part. Each one's best time counts.</p>
${
  rows.length === 0
    ? '<p>No times yet.</p>'
    : `<table class="race">
<thead><tr><th></th><th>Name</th><th>Best time</th><th>Set on</th><th></th></tr></thead>
<tbody>
${rows.join('\n')}
</tbody>
</table>
<p><a href="/admin/race/clear">Clear all times…</a></p>`
}`;
}

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<style>${ADMIN_CSS}</style>
</head>
<body>
${body}
</body>
</html>
`;
}

export function renderLogin(error?: string): string {
  return page(
    'Admin login',
    `<h1>Christmas game admin</h1>
${error ? `<p class="error">${esc(error)}</p>` : ''}
<form method="post" action="/admin/login">
  <label>Password <input type="password" name="password" autocomplete="current-password" autofocus required></label>
  <button type="submit">Log in</button>
</form>`,
  );
}

export interface IndexView {
  recipients: readonly { r: Recipient; url: string; svg: string; file: string; cardWarnings: readonly string[] }[];
  /** F19: the game URL of every card host, for the picker labels. */
  cardSites: Readonly<Record<CardHostId, string>>;
  /** F26: the race times. */
  times: Pick<RaceStore, 'get'>;
  privateDir: string;
  csrf: string;
  error?: string;
  notice?: string;
  nameValue?: string;
  /** F11: the scene picked in the add form, shown again after a validation error. */
  sceneValue?: string;
  /** F19: the card host picked in the add form, shown again after a validation error. */
  cardHostValue?: string;
  /** F26: the race checkbox of the add form, the same. */
  raceValue?: boolean;
  /** F28: the checkbox for no present, the same. */
  noPresentValue?: boolean;
}

export function renderIndex(v: IndexView): string {
  const rows = v.recipients
    .map(
      ({ r, url, svg, file, cardWarnings }) => `<tr>
  <td><strong>${esc(r.name)}</strong><br><small>added ${esc(r.createdAt)}</small>${
    cardWarnings.length ? `<p class="warn"><small>Printed card: ${cardWarnings.map(esc).join(' ')}</small></p>` : ''
  }</td>
  <td class="qr">${svg}</td>
  <td><code>${esc(url)}</code><br><small>file: qr/${esc(file)}.svg</small></td>
  <td>
    <a href="/admin/qr/${esc(r.id)}.svg?download=1">SVG</a> ·
    <a href="/admin/qr/${esc(r.id)}.png?download=1">PNG</a><br><br>
    <a href="/admin/recipients/${esc(r.id)}/card.pdf"><strong>Download card (PDF)</strong></a><br><br>
    <a href="/admin/recipients/${esc(r.id)}"><strong>Level and present…</strong></a><br>
    <small>${esc(levelSummary(r))}</small><br><br>
    <a href="/admin/recipients/${esc(r.id)}/remove">Remove…</a>
  </td>
</tr>`,
    )
    .join('\n');
  const cardIssues = v.recipients.filter((x) => x.cardWarnings.length > 0).length;

  return page(
    'Christmas game admin',
    `<div class="bar">
  <h1>Christmas game admin</h1>
  <form class="inline" method="post" action="/admin/logout">${csrfField(v.csrf)}<button type="submit">Log out</button></form>
</div>
${v.error ? `<p class="error">${esc(v.error)}</p>` : ''}
${v.notice ? `<p class="notice">${esc(v.notice)}</p>` : ''}
<p class="warn">Tokens never change once created. After the cards are printed, do not remove and re-add a
recipient: that creates a new token and the printed QR code stops working.</p>

<h2>Add recipient</h2>
<form method="post" action="/admin/recipients">
  ${csrfField(v.csrf)}
  <label>Display name (shown in the game) <input type="text" name="name" maxlength="40" required value="${esc(v.nameValue ?? '')}"></label>
  ${scenePicker(isCardSceneId(v.sceneValue) ? v.sceneValue : DEFAULT_SCENE)}
  ${cardHostPicker(isCardHostId(v.cardHostValue) ? v.cardHostValue : DEFAULT_CARD_HOST, v.cardSites)}
  ${noPresentPicker(v.noPresentValue ?? false)}
  ${racePicker(v.raceValue ?? true)}
  <button type="submit">Add</button>
</form>

<h2>Recipients (${v.recipients.length})</h2>
<p class="bar">
  ${v.recipients.length > 0 ? '<a class="button" href="/admin/cards.pdf">Download all cards (PDF)</a>' : ''}
  <a href="/admin/folding">How to print and fold</a>
  <a href="/admin/sheet">Open printable QR sheet</a>
  <a href="/admin/sheet?download=1">Download QR sheet (HTML)</a>
  <a href="#race">Race times</a>
</p>
${
  cardIssues > 0
    ? `<p class="warn">${cardIssues} printed card${cardIssues === 1 ? ' needs' : 's need'} a look before printing (see below).</p>`
    : ''
}
<p><small>Data folder (DATA_DIR): ${esc(v.privateDir)} (recipients.json, qr/, qr-sheet.html, race.json)</small></p>
${
  v.recipients.length === 0
    ? '<p>No recipients yet.</p>'
    : `<table>
<thead><tr><th>Name</th><th>QR code</th><th>Link</th><th>Actions</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`
}

${raceSection(v.recipients.map((x) => x.r), v.times)}`,
  );
}

/** One line for the list: scene, difficulty and what the present holds so far. */
export function levelSummary(r: Recipient): string {
  const parts = [sceneName(sceneOf(r)), difficultyOf(r) === 'easy' ? 'easy' : 'normal'];
  if (noPresentOf(r)) {
    // F28: complete without a message or photo, so only what is there is named
    parts.push('no present, only wishes');
    if (messageOf(r)) parts.push('own wish');
    if (photoExtOf(r)) parts.push('photo');
  } else {
    parts.push(messageOf(r) ? 'message' : 'no message');
    parts.push(photoExtOf(r) ? 'photo' : 'no photo');
  }
  if (jigsawExtOf(r)) parts.push('jigsaw'); // F14: only when set, so the line is as before otherwise
  if (!raceOf(r)) parts.push('not in the race'); // F26
  return parts.join(' · ');
}

export interface EditView {
  r: Recipient;
  csrf: string;
  /** F19: the game URL of every card host, for the picker labels. */
  cardSites: Readonly<Record<CardHostId, string>>;
  photo: { type: string } | null;
  /** F14: the stored jigsaw photo, or null (absent: none). */
  jigsaw?: { type: string } | null;
  /** F23: what to look at before printing the card, as saved. */
  printWarnings?: readonly string[];
  error?: string;
  notice?: string;
  /** The submitted values, shown again after a validation error. */
  values?: {
    greeting: string;
    difficulty: string;
    message: string;
    from: string;
    scene?: string | null;
    cardHost?: string | null;
    cardTitle?: string | null;
    cardEyebrow?: string | null;
    race?: boolean | null;
    noPresent?: boolean | null;
  } & Partial<Record<PrintField, string | null>>;
}

const IMAGE_TEXT: Record<ImageKind, { legend: string; none: string; alt: string; remove: string; replace: string; add: string; hint: string }> = {
  photo: {
    legend: 'Photo (optional)',
    none: 'No photo yet.',
    alt: 'The present photo for',
    remove: 'Remove photo',
    replace: 'Replace the photo',
    add: 'Add a photo',
    hint: '',
  },
  jigsaw: {
    legend: 'Jigsaw photo (optional)',
    none: 'No jigsaw photo: the present opens right after the tidy-up.',
    alt: 'The jigsaw photo for',
    remove: 'Remove jigsaw photo',
    replace: 'Replace the jigsaw photo',
    add: 'Add a jigsaw photo',
    hint: 'After the tidy-up, the game cuts it into a jigsaw (fewer pieces on easy) that is solved before the present opens.',
  },
};

/** The upload, preview and remove block of one stored image: the present photo (F6) or the jigsaw photo (F14). */
function imageFieldset(r: Recipient, kind: ImageKind, stored: { type: string } | null, csrf: string): string {
  const t = IMAGE_TEXT[kind];
  const mb = PHOTO_MAX_BYTES / (1024 * 1024);
  return `<fieldset>
  <legend>${esc(t.legend)}</legend>
  ${
    stored
      ? `<img class="photo" src="/admin/recipients/${esc(r.id)}/${kind}" alt="${esc(t.alt)} ${esc(r.name)}">
  <form method="post" action="/admin/recipients/${esc(r.id)}/${kind}/remove">
    ${csrfField(csrf)}
    <button type="submit" class="danger">${esc(t.remove)}</button>
  </form>`
      : `<p>${esc(t.none)}</p>`
  }
  <form method="post" action="/admin/recipients/${esc(r.id)}/${kind}" enctype="multipart/form-data">
    ${csrfField(csrf)}
    <label class="block" for="${kind}">${esc(stored ? t.replace : t.add)}</label>
    <input id="${kind}" type="file" name="${kind}" accept="image/jpeg,image/png,image/webp" required>
    <button type="submit">Upload</button>
    <div class="hint">${t.hint ? `${esc(t.hint)} ` : ''}JPEG, PNG or WebP, at most ${mb} MB. Location and camera data (EXIF, XMP, comments) are removed
    before it is stored. A JPEG keeps its rotation; PNG and WebP keep none, so turn those upright before uploading.
    Only this recipient's link can load it.</div>
  </form>
</fieldset>`;
}

/** F23: the texts of the printed card, its download and what is wrong with it. `scene`: the one picked in the form. */
function printFieldset(v: EditView, scene: CardSceneId): string {
  const { r } = v;
  const own = printOf(r);
  const standard = printTexts({ name: r.name, from: fromOf(r), scene, noPresent: noPresentOf(r) });
  const value = (k: PrintField) => esc(v.values?.[k] ?? own[k]);
  const input = (k: PrintField, label: string, placeholder: string, hint: string) => `<label class="block" for="${k}">${label}</label>
    <input id="${k}" name="${k}" type="text" class="wide" maxlength="${PRINT_LIMITS[k]}" value="${value(k)}" placeholder="${esc(placeholder.replace(/\n/g, ' '))}" autocomplete="off">
    <div class="hint">At most ${PRINT_LIMITS[k]} characters. ${hint}</div>`;
  const warnings = v.printWarnings ?? [];
  return `<fieldset>
    <legend>Printed card</legend>
    <div class="hint">The texts of the card on paper, apart from the ones in the game. Leave one empty for its standard text, shown
    in grey. Type <code>{name}</code> where ${esc(r.name)}'s name should come. The picture on the front is the scene's.</div>
    ${warnings.length > 0 ? `<div class="warn" id="print-warnings"><strong>Look at the card before you print it:</strong><ul>${warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
    ${input('printTitle', 'Title on the front', standard.title, 'A long title gets smaller letters.')}
    <label class="block" for="printMessage">Message inside</label>
    <textarea id="printMessage" name="printMessage" rows="6" maxlength="${PRINT_LIMITS.printMessage}" placeholder="${esc(standard.message)}">${value('printMessage')}</textarea>
    <div class="hint">At most ${PRINT_LIMITS.printMessage} characters and ${PRINT_MESSAGE_MAX_LINE_BREAKS} line breaks. Line breaks are kept; an empty line starts a new paragraph.
    The standard text is the same for every scene.</div>
    ${input('printClosing', 'Closing', standard.closing, `The "Signed by" name (${esc(standard.from)}) comes below it.`)}
    ${input('printInstruction', 'Line next to the QR code', standard.instruction, '')}
    <p><a class="button" href="/admin/recipients/${esc(r.id)}/card.pdf">Download card (PDF)</a> <a href="/admin/folding">How to print and fold</a></p>
    <div class="hint">The PDF has the saved texts: save your changes first. It holds ${esc(r.name)}'s private link.</div>
  </fieldset>`;
}

/** Per-recipient level and present: start card text, difficulty, present message and photo. */
export function renderEdit(v: EditView): string {
  const { r } = v;
  const greeting = v.values?.greeting ?? greetingOf(r);
  const cardTitle = v.values?.cardTitle ?? cardTitleOf(r);
  const cardEyebrow = v.values?.cardEyebrow ?? cardEyebrowOf(r);
  const difficulty = v.values?.difficulty ?? difficultyOf(r);
  const message = v.values?.message ?? messageOf(r);
  const from = v.values?.from ?? fromOf(r);
  // A stored scene this build does not know (written by a newer build) gets no checked radio, so a
  // save that does not touch the picker keeps it (the game plays the living room meanwhile).
  const storedUnknown = r.scene !== undefined && !isCardSceneId(r.scene);
  const submitted = v.values?.scene;
  const scene: CardSceneId | null = submitted != null ? (isCardSceneId(submitted) ? submitted : null) : storedUnknown ? null : sceneOf(r);
  const wishes = noPresentOf(r); // F28: as saved, like the printed card
  const standard = standardTexts(scene ?? DEFAULT_SCENE, wishes);
  // F22: what an empty field shows on the card, and what the saved card says now
  const plain = startCardTexts({ name: r.name, greeting: '' }, standard);
  const saved = startCardTexts({ name: r.name, greeting: '', cardTitle: cardTitleOf(r) }, standardTexts(sceneOf(r)));
  // The note sits inside the scene picker fieldset; no radio is pre-checked (that would overwrite the stored id on save).
  const sceneNote = storedUnknown ? 'Scene not available in this version, saving keeps it.' : '';
  // F19: the same for the card host.
  const hostUnknown = r.cardHost !== undefined && !isCardHostId(r.cardHost);
  const submittedHost = v.values?.cardHost;
  const cardHost: CardHostId | null =
    submittedHost != null ? (isCardHostId(submittedHost) ? submittedHost : null) : hostUnknown ? null : cardHostOf(r);
  const hostNote = hostUnknown ? 'Card host not available in this version, saving keeps it.' : '';
  const options = DIFFICULTIES.map(
    (d) => `<label><input type="radio" name="difficulty" value="${esc(d)}"${d === difficulty ? ' checked' : ''}> ${esc(difficultyLabel(d))}</label>`,
  ).join('<br>\n    ');
  return page(
    `${r.name}: level and present`,
    `<p><a href="/admin">← All recipients</a></p>
<h1>${esc(r.name)}: level and present</h1>
${v.error ? `<p class="error">${esc(v.error)}</p>` : ''}
${v.notice ? `<p class="notice">${esc(v.notice)}</p>` : ''}
<p class="hint">The start card says "${esc(saved.title)}". Changes here show the next time the link is opened;
the token stays the same, and so does the QR code unless the card host changes.</p>

<form method="post" action="/admin/recipients/${esc(r.id)}">
  ${csrfField(v.csrf)}
  <fieldset>
    <legend>Start card and level</legend>
    <div class="hint">The three texts of the start card, from top to bottom. Leave one empty for its standard text, shown
    in grey. Type <code>{name}</code> where ${esc(r.name)}'s name should come.</div>
    <label class="block" for="cardEyebrow">Small line above the title</label>
    <input id="cardEyebrow" name="cardEyebrow" type="text" class="wide" maxlength="${CARD_EYEBROW_MAX_LENGTH}" value="${esc(cardEyebrow)}" placeholder="${esc(cardTitle.trim() ? '' : plain.eyebrow)}" autocomplete="off">
    <div class="hint">At most ${CARD_EYEBROW_MAX_LENGTH} characters. With a title of its own and this left empty, the card
    shows no small line.</div>
    <label class="block" for="cardTitle">Title</label>
    <input id="cardTitle" name="cardTitle" type="text" class="wide" maxlength="${CARD_TITLE_MAX_LENGTH}" value="${esc(cardTitle)}" placeholder="${esc(plain.title)}" autocomplete="off">
    <div class="hint">At most ${CARD_TITLE_MAX_LENGTH} characters. A long title gets smaller letters. The browser tab shows it too.</div>
    <label class="block" for="greeting">Intro text</label>
    <textarea id="greeting" name="greeting" rows="3" maxlength="${GREETING_MAX_LENGTH}" placeholder="${esc(plain.body)}">${esc(greeting)}</textarea>
    <div class="hint">At most ${GREETING_MAX_LENGTH} characters, one paragraph. The standard text belongs to the
    scene${standard.defaultGreeting ? ` ("${esc(standard.defaultGreeting)}")` : ''}.</div>
    <p><strong>Difficulty</strong><br>
    ${options}</p>
  </fieldset>
  ${scenePicker(scene, sceneNote)}
  ${cardHostPicker(cardHost, v.cardSites, hostNote)}
  ${noPresentPicker(v.values?.noPresent ?? wishes)}
  ${racePicker(v.values?.race ?? raceOf(r))}
  <fieldset>
    <legend>${wishes ? 'Christmas wish' : 'Present'}</legend>
    <label class="block" for="message">${wishes ? 'Your own christmas wish (optional)' : 'Message on the present card'}</label>
    <textarea id="message" name="message" rows="6" maxlength="${MESSAGE_MAX_LENGTH}"${wishes ? ` placeholder="${esc(WISH_MESSAGE)}"` : ''}>${esc(message)}</textarea>
    <div class="hint">${wishes ? 'There is no present: this is what the big box opens to. Leave it empty for the standard wish, shown in grey. ' : ''}Plain text, at most ${MESSAGE_MAX_LENGTH} characters and ${MESSAGE_MAX_LINE_BREAKS} line breaks
    (${MESSAGE_MAX_LINE_BREAKS + 1} lines). Line breaks are kept.</div>
    <label class="block" for="from">Signed by</label>
    <input id="from" name="from" type="text" maxlength="${FROM_MAX_LENGTH}" value="${esc(from)}" placeholder="${esc(DEFAULT_FROM)}" autocomplete="off">
    <div class="hint">The card ends with "${signOff(sceneOf(r))} ${esc(from || DEFAULT_FROM)}". At most ${FROM_MAX_LENGTH} characters.
    Leave empty for "${esc(DEFAULT_FROM)}". The printed card has this name too.</div>
  </fieldset>
  ${printFieldset(v, scene ?? DEFAULT_SCENE)}
  <button type="submit">Save</button>
</form>

${imageFieldset(r, 'photo', v.photo, v.csrf)}
${imageFieldset(r, 'jigsaw', v.jigsaw ?? null, v.csrf)}`,
  );
}

export function renderConfirmRemove(r: Recipient, csrf: string): string {
  return page(
    'Remove recipient',
    `<h1>Remove ${esc(r.name)}?</h1>
<p class="warn">This deletes the recipient and their token. If their QR code was already printed, it will stop
working. Adding the same name again creates a new, different token. Other recipients are not affected.
A copy of the removed record is kept in removed.json in the data folder. Their race time is deleted.</p>
<form method="post" action="/admin/recipients/${esc(r.id)}/remove">
  ${csrfField(csrf)}
  <button type="submit" class="danger">Yes, remove ${esc(r.name)}</button>
  <a href="/admin">Cancel</a>
</form>`,
  );
}

export function renderConfirmRemoveTime(r: Recipient, time: RaceTime, csrf: string): string {
  return page(
    'Remove race time',
    `<h1>Remove the race time of ${esc(r.name)}?</h1>
<p class="warn">This deletes ${esc(r.name)}'s best time, ${raceTime(time.ms)}. They can race again and set a new one. To keep them
off the scoreboard, turn off "Takes part in the race" on their page.</p>
<form method="post" action="/admin/race/${esc(r.id)}/remove">
  ${csrfField(csrf)}
  <button type="submit" class="danger">Yes, remove this time</button>
  <a href="/admin#race">Cancel</a>
</form>`,
  );
}

export function renderConfirmClearRace(csrf: string): string {
  return page(
    'Clear all race times',
    `<h1>Clear all race times?</h1>
<p class="warn">This deletes everybody's best time. There is no copy. Recipients, cards and links stay as they are.</p>
<form method="post" action="/admin/race/clear">
  ${csrfField(csrf)}
  <button type="submit" class="danger">Yes, clear all times</button>
  <a href="/admin#race">Cancel</a>
</form>`,
  );
}

/** F23: how to print the cards and fold them. */
export function renderFolding(): string {
  return page('How to print and fold the cards', `<p><a href="/admin">← All recipients</a></p>
<h1>How to print and fold the cards</h1>
${foldingGuide()}`);
}

export function renderMessage(title: string, message: string): string {
  return page(title, `<h1>${esc(title)}</h1><p>${esc(message)}</p><p><a href="/admin">Back</a></p>`);
}

/** Printable A4 sheet: a grid of name + QR + link. Self-contained (no external resources). */
export function renderSheet(items: readonly { name: string; url: string; svg: string }[], siteUrls: readonly string[]): string {
  const cells = items
    .map(
      (it) => `<figure class="cell">
  <figcaption>${esc(it.name)}</figcaption>
  <div class="qr">${it.svg}</div>
  <code>${esc(it.url)}</code>
</figure>`,
    )
    .join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>QR sheet</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font: 11pt/1.3 system-ui, sans-serif; margin: 0; color: #000; }
  header { margin: 0 0 6mm; }
  header h1 { font-size: 14pt; margin: 0 0 1mm; }
  header p { margin: 0; font-size: 9pt; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }
  .cell { margin: 0; padding: 3mm; border: 0.3mm dashed #999; text-align: center;
          break-inside: avoid; page-break-inside: avoid; }
  .cell figcaption { font-weight: 600; font-size: 12pt; margin-bottom: 2mm; overflow-wrap: anywhere; }
  .cell .qr svg { width: 45mm; height: 45mm; display: block; margin: 0 auto; }
  .cell code { display: block; margin-top: 1.5mm; font-size: 6.5pt; overflow-wrap: anywhere; color: #333; }
  @media screen { body { max-width: 210mm; margin: 1rem auto; padding: 0 12mm; } }
</style>
</head>
<body>
<header>
  <h1>Christmas game QR codes (${items.length})</h1>
  <p>Each code opens ${siteUrls.map(esc).join(' or ')} with that person's private link. Keep this sheet private. Print at 100% scale.</p>
</header>
<main class="grid">
${cells || '<p>No recipients yet.</p>'}
</main>
</body>
</html>
`;
}
