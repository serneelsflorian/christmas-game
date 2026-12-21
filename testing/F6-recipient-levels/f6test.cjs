// F6 test: recipient levels. Needs the server on 127.0.0.1:5174 (VITE_BASE=/play/ build) with an
// empty DATA_DIR. Env: REPO, DATA_DIR, IN (test photos), PAGES_DIST, SERVER_LOG. Usage: node f6test.cjs <outDir>
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const REPO = process.env.REPO || process.cwd();
const BASE = 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const IN = process.env.IN;
const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
const results = [];
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail || ''); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LIFT = 24;
const meta = f => execFileSync('python3', ['-I', '-c', `
import sys, json
from PIL import Image
im = Image.open(sys.argv[1]); ex = dict(im.getexif())
print(json.dumps({"format": im.format, "size": im.size, "exif": {str(k): str(v) for k, v in ex.items()}, "info": {k: str(v)[:60] for k, v in im.info.items() if k not in ("dpi",)}}))`, f]).toString();

(async () => {
  const browser = await chromium.launch();
  const admin = await browser.newContext({ viewport: { width: 1000, height: 1100 } });
  const page = await admin.newPage();
  await page.goto(BASE + '/admin');
  await page.fill('input[name=password]', PW);
  await page.click('button[type=submit]');
  const add = async n => { await page.fill('input[name=name]', n); await page.click('form[action="/admin/recipients"] button[type=submit]'); };
  await add('Anna'); await add('Bert');
  const recs = () => { const j = JSON.parse(fs.readFileSync(process.env.DATA_DIR + '/recipients.json', 'utf8')); return Array.isArray(j) ? j : j.recipients; };
  let [anna, bert] = recs();

  // ---- 1. admin level page
  await page.goto(BASE + '/admin');
  await page.click(`a[href="/admin/recipients/${anna.id}"]`);
  ok('Admin has a "Level and present…" page per recipient', page.url().endsWith('/admin/recipients/' + anna.id));
  const GREETING = 'Hi Anna! The living room needs you.';
  const MESSAGE = 'Your present: a weekend in the Ardennes. Merry Christmas!';
  await page.fill('#greeting', GREETING);
  await page.check('input[name=difficulty][value=easy]');
  await page.fill('#message', MESSAGE);
  await page.click(`form[action="/admin/recipients/${anna.id}"] button[type=submit]`);
  await page.goto(BASE + '/admin/recipients/' + anna.id);
  const saved = { greeting: await page.inputValue('#greeting'), message: await page.inputValue('#message'), difficulty: await page.$eval('input[name=difficulty]:checked', e => e.value) };
  anna = recs().find(r => r.id === anna.id);
  ok('Greeting, difficulty and message save', saved.greeting === GREETING && saved.message === MESSAGE && saved.difficulty === 'easy' && anna.greeting === GREETING && anna.difficulty === 'easy' && anna.message === MESSAGE, JSON.stringify(saved));
  const msgMax = await page.$eval('#message', e => e.maxLength);
  // Server-side caps: submit the real form with maxlength removed, as a crafted request would.
  const submitMsg = async msg => {
    await page.goto(BASE + '/admin/recipients/' + anna.id);
    await page.$eval('#message', (e, v) => { e.removeAttribute('maxlength'); e.value = v; }, msg);
    const [resp] = await Promise.all([page.waitForNavigation(), page.click(`form[action="/admin/recipients/${anna.id}"] button[type=submit]`)]);
    return { status: resp.status(), stored: recs().find(r => r.id === anna.id).message, err: (await page.innerText('body')).match(/The message[^\n]*/)?.[0] ?? '' };
  };
  const over = await submitMsg('x'.repeat(281)), at = await submitMsg('y'.repeat(280));
  await page.screenshot({ path: OUT + '/01b-message-too-long.png' });
  const fiveBreaks = 'line1\nline2\nline3\nline4\nline5\nline6', fourBreaks = 'line1\nline2\nline3\nline4\nline5';
  const lb5 = await submitMsg(fiveBreaks), lb4 = await submitMsg(fourBreaks);
  ok('Message limit 280 characters: form maxlength 280, server refuses 281, accepts 280', msgMax === 280 && over.status === 400 && over.stored !== 'x'.repeat(281) && at.stored === 'y'.repeat(280),
    `maxlength=${msgMax}; 281 chars -> HTTP ${over.status} "${over.err}"; 280 chars -> HTTP ${at.status}, stored ${at.stored.length}`);
  ok('Message limit 4 line breaks: server refuses 5, accepts 4; admin states the limit', lb5.status === 400 && lb5.stored !== fiveBreaks && lb4.stored === fourBreaks && /4 line breaks/.test(await page.innerText('body')),
    `5 breaks -> HTTP ${lb5.status} "${lb5.err}"; 4 breaks -> HTTP ${lb4.status}, stored ${lb4.stored.split('\n').length} lines`);
  await submitMsg(MESSAGE);
  await page.goto(BASE + '/admin/recipients/' + anna.id);

  // photos
  const upload = async file => {
    await page.goto(BASE + '/admin/recipients/' + anna.id);
    await page.setInputFiles('#photo', file);
    const [resp] = await Promise.all([page.waitForNavigation(), page.click(`form[action="/admin/recipients/${anna.id}/photo"] button[type=submit]`)]);
    return { status: resp && resp.status(), text: (await page.innerText('body')).slice(0, 300) };
  };
  const big = await upload(IN + '/big.jpg');
  await page.screenshot({ path: OUT + '/02-photo-too-big.png', fullPage: true });
  ok('Photo over 8 MB is refused', big.status === 413 && /larger than 8 MB/.test(big.text) && !fs.existsSync(path.join(process.env.DATA_DIR, 'photos')) || (big.status === 413 && fs.readdirSync(path.join(process.env.DATA_DIR, 'photos')).length === 0), `${(fs.statSync(IN + '/big.jpg').size / 1048576).toFixed(1)} MB -> HTTP ${big.status}`);
  const inMeta = JSON.parse(meta(IN + '/exif.jpg'));
  const up = await upload(IN + '/exif.jpg');
  const stored = fs.readdirSync(path.join(process.env.DATA_DIR, 'photos')).map(f => path.join(process.env.DATA_DIR, 'photos', f));
  const outMeta = JSON.parse(meta(stored[0]));
  const raw = fs.readFileSync(stored[0]);
  const leaks = ['TestCam', 'SecretModel', 'SECRET', 'Exif'].filter(s => raw.includes(s));
  await page.screenshot({ path: OUT + '/01-admin-level-page.png', fullPage: true });
  ok('JPEG EXIF (camera, GPS, comment) stripped; only the orientation tag kept', up.status === 200 && JSON.stringify(Object.keys(outMeta.exif)) === '["274"]' && outMeta.exif['274'] === '6' && leaks.filter(x => x !== 'Exif').length === 0,
    `uploaded EXIF tags ${Object.keys(inMeta.exif).join(',')} (incl. GPS 34853) -> stored ${path.basename(stored[0])} EXIF ${JSON.stringify(outMeta.exif)}, raw strings found: ${leaks.join(',') || 'none'}`);
  ok('Image not re-encoded (same pixel size)', outMeta.size[0] === inMeta.size[0] && outMeta.size[1] === inMeta.size[1], `in ${inMeta.size} -> stored ${outMeta.size}`);
  await upload(IN + '/meta.png');
  const stored2 = fs.readdirSync(path.join(process.env.DATA_DIR, 'photos')).map(f => path.join(process.env.DATA_DIR, 'photos', f));
  const png = fs.readFileSync(stored2[0]);
  const pngLeak = ['PNG-SECRET', 'tEXt', 'iTXt', 'zTXt', 'eXIf'].filter(s => png.includes(s));
  ok('PNG text/metadata chunks stripped', pngLeak.length === 0 && stored2.length === 1, `${path.basename(stored2[0])}, chunks found: ${pngLeak.join(',') || 'none'}`);
  await upload(IN + '/exif.jpg'); // keep the jpeg for the game
  const photoFile = fs.readdirSync(path.join(process.env.DATA_DIR, 'photos'))[0];

  // ---- 3/4. API: found / unknown / malformed, sizes, timing, cross-recipient
  const api = async (ep, bodyObj, raw) => {
    const t = process.hrtime.bigint();
    const res = await fetch(`${BASE}/play/api/${ep}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' }, body: raw ?? JSON.stringify(bodyObj) });
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, body: buf, ms: Number(process.hrtime.bigint() - t) / 1e6, headers: Object.fromEntries(res.headers) };
  };
  const unknownTok = 'A'.repeat(22);
  const cases = { unknown: { token: unknownTok }, 'unknown 2': { token: 'zZ09_-zZ09_-zZ09_-zZ09' }, 'too short': { token: 'abc' }, 'too long': { token: anna.token + 'x' }, 'bad chars': { token: '!!!!!!!!!!!!!!!!!!!!!!' }, empty: { token: '' }, 'number': { token: 12345 }, 'no token': {}, 'other key': { id: anna.id }, 'token with spaces': { token: ' ' + anna.token } };
  const ref = await api('level', cases.unknown);
  const lines = [];
  let identical = true;
  for (const [k, v] of Object.entries(cases)) {
    const r = await api('level', v);
    const same = r.status === ref.status && r.body.equals(ref.body) && r.headers['content-length'] === ref.headers['content-length'];
    identical = identical && same;
    lines.push(`${k}: HTTP ${r.status}, ${r.body.length} bytes, ${r.body.toString()} ${same ? '(identical)' : '(DIFFERENT)'}`);
  }
  ok('Unknown and malformed tokens get a byte-identical {"found":false}', identical && ref.status === 200 && ref.body.toString() === '{"found":false}', `${Object.keys(cases).length} variants`);
  const pUnknown = await api('photo', cases.unknown), pBad = await api('photo', cases['too short']), pBert = await api('photo', { token: bert.token });
  ok('Photo API: unknown, malformed and photo-less tokens get the same 404', [pBad, pBert].every(r => r.status === pUnknown.status && r.body.equals(pUnknown.body)) && pUnknown.status === 404, `${pUnknown.status} ${pUnknown.body}`);

  const la = await api('level', { token: anna.token }), lb = await api('level', { token: bert.token }), pa = await api('photo', { token: anna.token });
  const A = JSON.parse(la.body), B = JSON.parse(lb.body);
  ok('A valid token returns only that recipient\'s data', A.found && A.name === 'Anna' && A.greeting === GREETING && A.difficulty === 'easy' && A.present.message === MESSAGE && A.present.hasPhoto === true && B.found && B.name === 'Bert' && !JSON.stringify(B).includes('Anna') && !JSON.stringify(A).includes('Bert') && !JSON.stringify(A).includes(anna.token) && !JSON.stringify(A).includes(anna.id), `Anna: ${la.body} | Bert: ${lb.body}`);
  ok('Photo API returns the recipient\'s stripped photo', pa.status === 200 && pa.body.equals(fs.readFileSync(path.join(process.env.DATA_DIR, 'photos', photoFile))), `${pa.status}, ${pa.headers['content-type']}, ${pa.body.length} bytes`);

  // GET with the token in the URL must not work
  const g1 = await fetch(`${BASE}/play/api/level?token=${anna.token}`), g2 = await fetch(`${BASE}/play/api/level`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Sec-Fetch-Site': 'same-origin' }, body: 'token=' + anna.token });
  const g3 = await fetch(`${BASE}/play/api/level?token=${anna.token}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' }, body: '{}' });
  const g3b = await g3.text();
  const xs = await fetch(`${BASE}/play/api/level`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'cross-site', Origin: 'https://evil.example' }, body: JSON.stringify({ token: anna.token }) });
  ok('Token only accepted in a JSON body (not query string, not form); cross-site refused', g1.status === 405 && g2.status === 415 && g3b === '{"found":false}' && xs.status === 403 && !xs.headers.get('access-control-allow-origin'), `GET ?token: ${g1.status}; form body: ${g2.status}; POST ?token + {}: ${g3b}; cross-site: ${xs.status}`);


  // ---- 5. game in a phone: recipient, unknown, malformed, no token
  const phone = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const play = async (hash, shot, opts = {}) => {
    const p = await phone.newPage();
    const errs = [], reqs = [];
    p.on('console', mm => { if (mm.type() === 'error') errs.push(mm.text()); });
    p.on('pageerror', e => errs.push(e.message));
    p.on('request', r => reqs.push({ url: r.url(), body: r.postData() }));
    if (opts.slow) await p.route('**/api/level', async rt => { await sleep(1500); await rt.continue(); });
    await p.goto(BASE + '/play/' + hash);
    let loadingShot = false;
    if (opts.slow) { await sleep(500); const vis = await p.$('.loading-note'); if (vis) { await p.screenshot({ path: OUT + '/03-loading-note.png' }); loadingShot = await vis.innerText(); } }
    await p.waitForSelector('text=Start tidying', { timeout: 10000 });
    await sleep(500);
    const card = await p.evaluate(() => ({ level: document.documentElement.dataset.level, text: document.body.innerText.slice(0, 600) }));
    if (shot) await p.screenshot({ path: `${OUT}/${shot}` });
    return { p, errs, reqs, card, loadingShot };
  };

  const rec = await play('#' + anna.token, '04-start-card-anna.png', { slow: true });
  ok('Loading note shows while the level loads', !!rec.loadingShot, rec.loadingShot || 'not seen');
  ok('Valid token loads the recipient\'s name and greeting on the start card', rec.card.level === 'recipient' && rec.card.text.includes('Anna') && rec.card.text.includes(GREETING), `${rec.card.level}: ${rec.card.text.replace(/\s+/g, ' ').slice(0, 160)}`);
  const apiReqs = rec.reqs.filter(r => /\/api\//.test(r.url));
  const urlLeak = rec.reqs.filter(r => r.url.includes(anna.token));
  ok('Game sends the token only in POST bodies, never in a URL', apiReqs.length > 0 && apiReqs.every(r => r.body && r.body.includes(anna.token)) && urlLeak.length === 0, apiReqs.map(r => r.url.replace(BASE, '')).join(', '));
  await rec.p.tap('text=Start tidying'); await sleep(600);
  const cdp = await phone.newCDPSession(rec.p);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const centre = sel => rec.p.$eval(sel, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const ids = await rec.p.$$eval('.item', es => es.map(e => e.dataset.id));
  ok('Easy difficulty gives 8 items, counter "0 / 8"', ids.length === 8 && (await rec.p.$eval('.counter-text', e => e.textContent.replace(/\u2009/g, ' '))) === '0 / 8', `${ids.length} items: ${ids.join(', ')}`);
  const level = JSON.parse(fs.readFileSync(REPO + '/design/targets.json', 'utf8'));
  for (const id of ids.filter(i => i !== 'gift-final').concat('gift-final')) {
    const spot = level.items.find(i => i.id === id).target.spot;
    const f = await centre(`.item[data-id="${id}"] .art`), t = await centre(`.ghost[data-spot="${spot}"]`);
    await touch('touchStart', f.x, f.y); await sleep(200);
    for (let s = 1; s <= 10; s++) { await touch('touchMove', f.x + (t.x - f.x) * s / 10, f.y + (t.y + LIFT - f.y) * s / 10); await sleep(16); }
    await touch('touchEnd'); await sleep(650);
  }
  const done = await rec.p.evaluate(() => ({ done: document.querySelector('#app').classList.contains('is-done'), counter: document.querySelector('.counter-text').textContent }));
  await rec.p.screenshot({ path: OUT + '/05-anna-all-tidy.png' });
  ok('Recipient level completes with touch at 390x844', done.done, JSON.stringify(done));
  const bub = await centre('.bubble'); await rec.p.touchscreen.tap(bub.x, bub.y); await sleep(1500);
  const reveal = await rec.p.evaluate(() => ({ text: document.querySelector('.reveal-card')?.innerText ?? '', img: [...document.querySelectorAll('.reveal-card img')].map(i => ({ src: i.src.slice(0, 5), w: i.naturalWidth })) }));
  await rec.p.screenshot({ path: OUT + '/06-anna-present.png' });
  ok('Reveal shows the recipient\'s message and photo', reveal.text.includes(MESSAGE) && reveal.img.some(i => i.src === 'blob:' && i.w > 0), JSON.stringify(reveal).slice(0, 200));
  ok('No console errors (recipient level)', rec.errs.length === 0, rec.errs.join(' | '));

  for (const [label, hash, want, shot] of [['unknown token', '#' + unknownTok, 'demo-unknown', '07-demo-unknown.png'], ['malformed token', '#abc123', 'demo-invalid', '08-demo-malformed.png'], ['no token', '', 'demo-none', '09-demo-no-token.png']]) {
    const d = await play(hash, shot);
    ok(`Demo fallback for ${label}`, d.card.level === want && d.errs.length === 0, `${d.card.level}: ${d.card.text.replace(/\s+/g, ' ').slice(0, 140)}; errors: ${d.errs.join(' | ') || 'none'}`);
    await d.p.close();
  }

  // ---- Pages preview: serve the Pages build as https://serneelsflorian.github.io/christmas-game/
  const pages = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const sentToServer = [];
  await pages.route('https://serneelsflorian.github.io/**', async rt => {
    const u = new URL(rt.request().url());
    if (rt.request().method() !== 'GET') { sentToServer.push(u.pathname); return rt.fulfill({ status: 405 }); }
    let f = path.join(process.env.PAGES_DIST, u.pathname.replace(/^\/christmas-game\//, ''));
    if (u.pathname.endsWith('/')) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { sentToServer.push(u.pathname); return rt.fulfill({ status: 404 }); }
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml' }[path.extname(f)] || 'application/octet-stream';
    rt.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': type } });
  });
  const pp = await pages.newPage(); const perr = [];
  pp.on('console', mm => { if (mm.type() === 'error') perr.push(mm.text()); });
  await pp.goto('https://serneelsflorian.github.io/christmas-game/#' + anna.token);
  await pp.waitForSelector('text=Start tidying', { timeout: 10000 }); await sleep(400);
  const pl = await pp.evaluate(() => ({ level: document.documentElement.dataset.level, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200) }));
  await pp.screenshot({ path: OUT + '/10-pages-preview-demo.png' });
  ok('Pages preview: goes straight to the demo, no API call, no errors', pl.level === 'demo-unavailable' && sentToServer.length === 0 && perr.length === 0, `${pl.level}: ${pl.text}; API calls: ${sentToServer.join(',') || 'none'}`);
  await pp.tap('text=Start tidying'); await sleep(500);
  ok('Pages preview: demo level starts (12 items)', (await pp.$$('.item')).length === 12);

  // ---- server log
  const log = fs.readFileSync(process.env.SERVER_LOG, 'utf8');
  ok('No token in the server log', ![anna.token, bert.token].some(t => log.includes(t)), `${log.split('\n').length} log lines`);

  // The API allows 60 requests per client per 10 minutes: restart the server for a fresh window.
  execFileSync('bash', ['-c', `pkill -f "^node .*server/index.ts"; sleep 1; cd "${REPO}" && (DATA_DIR="${process.env.DATA_DIR}" nohup npm start >> "${process.env.SERVER_LOG}" 2>&1 &) ; sleep 3`]);
  // timing: interleave known / unknown / malformed
  const T = { known: [], unknown: [], malformed: [] };
  for (let i = 0; i < 20; i++) {
    for (const [k, b] of [['known', { token: anna.token }], ['unknown', { token: unknownTok }], ['malformed', { token: 'abc' }]]) T[k].push((await api('level', b)).ms);
  }
  const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const m = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +med(v).toFixed(3)]));
  const spread = Math.max(m.known, m.unknown, m.malformed) - Math.min(m.known, m.unknown, m.malformed);
  ok('No timing difference that reveals whether a token exists (HTTP, median of 20 each, interleaved)', spread < 0.5 && Math.abs(m.unknown - m.malformed) < 0.3, `median ms ${JSON.stringify(m)}, spread ${spread.toFixed(3)} ms`);
  fs.writeFileSync(OUT + '/api-responses.txt', lines.join('\n') + `\n\nphoto unknown: ${pUnknown.status} ${pUnknown.body}\nphoto malformed: ${pBad.status} ${pBad.body}\nphoto known, no photo: ${pBert.status} ${pBert.body}\n\ntiming medians (ms, 20 each, interleaved): ${JSON.stringify(m)}\n`);
  fs.writeFileSync(OUT + '/results.json', JSON.stringify(results, null, 1));
  await browser.close();
  if (results.some(r => !r.pass)) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(2); });
