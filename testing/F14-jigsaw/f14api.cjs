// F14 server side: admin jigsaw upload (limits, metadata, CSRF, folder, replace, remove), the level
// API's jigsaw key, POST /play/api/jigsaw (token in body, identical 404s, no cross-recipient leak),
// and the unknown-scene note. Server on :5174 with PUBLIC_HOST=nestchristmas.scaffoldes.be,
// PUBLIC_BASE_URL=https://nestchristmas.scaffoldes.be/play/ (F19: the link must be on a public name) and an
// empty DATA_DIR. Env: REPO, DATA_DIR, IN6 (f6in), IN7 (f7in), RESTART. Usage: node f14api.cjs <outDir>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync, execFileSync } = require('child_process');
const BASE = 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const { REPO, DATA_DIR, IN6, IN7 } = process.env;
const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
const res = []; const ok = (n, p, d) => { res.push({ n, p, d }); console.log(p ? 'PASS' : 'FAIL', n, '|', d); };
const recs = () => { const j = JSON.parse(fs.readFileSync(DATA_DIR + '/recipients.json', 'utf8')); return Array.isArray(j) ? j : j.recipients; };
const by = n => recs().find(r => r.name === n);
const jdir = () => fs.existsSync(DATA_DIR + '/jigsaw') ? fs.readdirSync(DATA_DIR + '/jigsaw').sort() : [];
const pdir = () => fs.existsSync(DATA_DIR + '/photos') ? fs.readdirSync(DATA_DIR + '/photos').sort() : [];
const meta = f => JSON.parse(execFileSync('python3', ['-I', '-c', `
import sys, json
from PIL import Image
im = Image.open(sys.argv[1]); ex = dict(im.getexif())
print(json.dumps({"format": im.format, "size": im.size, "exif": {str(k): str(v) for k, v in ex.items()}}))`, f]).toString());
const api = async (body, ep, headers = {}) => { const r = await fetch(`${BASE}/play/api/${ep}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }); return { status: r.status, type: r.headers.get('content-type'), body: Buffer.from(await r.arrayBuffer()) }; };
const raw = (p, host, cookie) => new Promise(ok2 => { const q = http.request({ host: '127.0.0.1', port: 5174, path: p, headers: { Host: host, ...(cookie ? { Cookie: cookie } : {}) } }, r => { const ch = []; r.on('data', c => ch.push(c)); r.on('end', () => ok2({ status: r.statusCode, len: Buffer.concat(ch).length })); }); q.end(); });

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1000, height: 1300 } });
  const a = await ctx.newPage();
  await a.goto(BASE + '/admin'); await a.fill('input[name=password]', PW); await a.click('button[type=submit]');
  const people = [['Anna', 'normal', 'A weekend in the Ardennes!'], ['Bert', 'easy', ''], ['Carl', 'normal', 'Cinema voucher'], ['Dora', 'easy', 'Book voucher']];
  for (const [name, diff, msg] of people) {
    await a.goto(BASE + '/admin'); await a.fill('input[name=name]', name); await a.click('form[action="/admin/recipients"] button[type=submit]');
    const r = by(name);
    await a.goto(BASE + '/admin/recipients/' + r.id); await a.check(`input[name=difficulty][value=${diff}]`); await a.fill('#message', msg);
    await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${r.id}"] button[type=submit]`)]);
  }
  const upload = async (name, kind, file) => {
    const r = by(name);
    await a.goto(BASE + '/admin/recipients/' + r.id);
    await a.setInputFiles('#' + kind, file);
    const [resp] = await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${r.id}/${kind}"] button[type=submit]`)]);
    return { status: resp && resp.status(), url: a.url(), text: (await a.innerText('body')) };
  };

  // ---------- 1. admin upload ----------
  const anna0 = by('Anna');
  await a.goto(BASE + '/admin/recipients/' + anna0.id);
  const form = await a.evaluate(() => { const f = document.querySelector('input#jigsaw'); return f && { accept: f.accept, name: f.name, csrf: !!f.form.querySelector('input[name=csrf]'), legend: f.closest('fieldset').querySelector('legend').textContent, none: f.closest('fieldset').innerText.includes('No jigsaw photo') }; });
  await a.screenshot({ path: OUT + '/01-admin-no-jigsaw.png', fullPage: true });
  ok('1a Level page has a separate "Jigsaw photo (optional)" block with the same file types and a CSRF field', !!form && form.accept === 'image/jpeg,image/png,image/webp' && form.csrf && /Jigsaw photo/.test(form.legend) && form.none, JSON.stringify(form));

  const big = await upload('Anna', 'jigsaw', IN6 + '/big.jpg');
  await a.screenshot({ path: OUT + '/02-admin-jigsaw-too-big.png', fullPage: true });
  ok('1b Jigsaw photo over 8 MB is refused, nothing stored', big.status === 413 && /larger than 8 MB/.test(big.text) && jdir().length === 0 && !by('Anna').jigsaw, `${(fs.statSync(IN6 + '/big.jpg').size / 1048576).toFixed(1)} MB -> HTTP ${big.status}; jigsaw/ ${JSON.stringify(jdir())}`);
  const notimg = await upload('Anna', 'jigsaw', IN6 + '/notimage.jpg');
  ok('1c A file that is not an image is refused, nothing stored', notimg.status === 400 && jdir().length === 0 && !by('Anna').jigsaw, `HTTP ${notimg.status} "${(notimg.text.match(/(Not|The file|This)[^\n]*/) || [''])[0]}"`);

  const inMeta = meta(IN6 + '/exif.jpg');
  const up = await upload('Anna', 'jigsaw', IN6 + '/exif.jpg');
  await a.screenshot({ path: OUT + '/03-admin-jigsaw-saved.png', fullPage: true });
  const anna = by('Anna');
  const jf = DATA_DIR + '/jigsaw/' + anna.id + '.jpg';
  const outMeta = fs.existsSync(jf) ? meta(jf) : null;
  const rawJ = fs.existsSync(jf) ? fs.readFileSync(jf).toString('latin1') : '';
  const leaks = ['TestCam', 'SecretModel', 'SECRET'].filter(s => rawJ.includes(s));
  const mode = fs.existsSync(jf) ? (fs.statSync(jf).mode & 0o777).toString(8) : '-';
  ok('1d Upload stores DATA_DIR/jigsaw/<id>.jpg (mode 600), not in photos/; EXIF stripped except orientation; "Jigsaw photo saved."', up.status === 200 && /saved=jigsaw/.test(up.url) && /Jigsaw photo saved\./.test(up.text) && JSON.stringify(jdir()) === JSON.stringify([anna.id + '.jpg']) && pdir().length === 0 && mode === '600' && outMeta && JSON.stringify(Object.keys(outMeta.exif)) === '["274"]' && leaks.length === 0 && anna.jigsaw?.ext === 'jpg' && !anna.photo,
    `in EXIF tags ${Object.keys(inMeta.exif).join(',')} -> stored EXIF ${JSON.stringify(outMeta && outMeta.exif)}; raw strings ${leaks.join(',') || 'none'}; jigsaw/ ${JSON.stringify(jdir())}, photos/ ${JSON.stringify(pdir())}, mode ${mode}; record ${JSON.stringify(anna.jigsaw)}`);

  const rep = await upload('Anna', 'jigsaw', IN6 + '/meta.png');
  const png = fs.existsSync(DATA_DIR + '/jigsaw/' + anna.id + '.png') ? fs.readFileSync(DATA_DIR + '/jigsaw/' + anna.id + '.png') : Buffer.alloc(0);
  const pngLeak = ['PNG-SECRET', 'tEXt', 'iTXt', 'zTXt', 'eXIf'].filter(s => png.includes(s));
  ok('1e Replace (jpg -> png): old file removed, PNG text chunks stripped, record updated', rep.status === 200 && JSON.stringify(jdir()) === JSON.stringify([anna.id + '.png']) && pngLeak.length === 0 && png.length > 0 && by('Anna').jigsaw.ext === 'png', `jigsaw/ ${JSON.stringify(jdir())}; chunks found ${pngLeak.join(',') || 'none'}`);
  await upload('Anna', 'jigsaw', IN7 + '/landscape.jpg');
  ok('1e2 Replace again (png -> jpg) leaves exactly one file', JSON.stringify(jdir()) === JSON.stringify([anna.id + '.jpg']), JSON.stringify(jdir()));

  // CSRF and auth
  const before = fs.readFileSync(DATA_DIR + '/jigsaw/' + anna.id + '.jpg');
  const mp = (csrf) => ({ csrf, jigsaw: { name: 'x.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync(IN7 + '/portrait.jpg') } });
  const csrfOk = await a.$eval('input[name=csrf]', e => e.value);
  const r1 = await a.request.post(`${BASE}/admin/recipients/${anna.id}/jigsaw`, { multipart: mp('wrong-token'), headers: { Origin: BASE }, maxRedirects: 0 });
  const r2 = await a.request.post(`${BASE}/admin/recipients/${anna.id}/jigsaw`, { multipart: mp(csrfOk), headers: { Origin: 'https://evil.example' }, maxRedirects: 0 });
  const anon = await b.newContext();
  const r3 = await anon.request.post(`${BASE}/admin/recipients/${anna.id}/jigsaw`, { multipart: mp(csrfOk), headers: { Origin: BASE }, maxRedirects: 0 });
  const r4 = await a.request.post(`${BASE}/admin/recipients/${anna.id}/jigsaw/remove`, { form: { csrf: 'wrong' }, headers: { Origin: BASE }, maxRedirects: 0 });
  const unchanged = fs.readFileSync(DATA_DIR + '/jigsaw/' + anna.id + '.jpg').equals(before) && !!by('Anna').jigsaw;
  ok('1f CSRF: wrong form token, foreign Origin, no session, and a forged remove are all refused; file unchanged', r1.status() === 403 && r2.status() === 403 && r3.status() >= 300 && r3.status() !== 200 && r4.status() === 403 && unchanged, `wrong token ${r1.status()}; Origin evil.example ${r2.status()}; no session ${r3.status()} ${r3.headers().location || ''}; forged remove ${r4.status()}; file unchanged ${unchanged}`);
  const good = await a.request.post(`${BASE}/admin/recipients/${anna.id}/jigsaw`, { multipart: mp(csrfOk), headers: { Origin: BASE }, maxRedirects: 0 });
  ok('1f2 Control: the same request with the right token and Origin is accepted', good.status() === 303 || good.status() === 302, `HTTP ${good.status()} -> ${good.headers().location}`);
  await upload('Anna', 'jigsaw', IN7 + '/landscape.jpg');

  // preview access
  const cookie = (await ctx.cookies()).map(c => `${c.name}=${c.value}`).join('; ');
  const pv = await raw(`/admin/recipients/${anna.id}/jigsaw`, '127.0.0.1:5174', cookie);
  const pvAnon = await raw(`/admin/recipients/${anna.id}/jigsaw`, '127.0.0.1:5174');
  const pvPublic = await raw(`/admin/recipients/${anna.id}/jigsaw`, 'nestchristmas.scaffoldes.be', cookie);
  ok('1g Admin preview: shown when logged in; refused without a session; empty 404 on the public name', pv.status === 200 && pv.len === fs.statSync(DATA_DIR + '/jigsaw/' + anna.id + '.jpg').size && pvAnon.status !== 200 && pvPublic.status === 404 && pvPublic.len === 0, `logged in ${pv.status} (${pv.len} B); no session ${pvAnon.status}; public host ${pvPublic.status} (${pvPublic.len} B)`);

  // present photo independent of the jigsaw photo
  await upload('Anna', 'photo', IN7 + '/portrait.jpg');
  const annaBoth = by('Anna');
  ok('1h Present photo and jigsaw photo are independent (own folders, own record keys)', annaBoth.photo?.ext === 'jpg' && annaBoth.jigsaw?.ext === 'jpg' && JSON.stringify(pdir()) === JSON.stringify([anna.id + '.jpg']) && JSON.stringify(jdir()) === JSON.stringify([anna.id + '.jpg']) && !fs.readFileSync(DATA_DIR + '/photos/' + anna.id + '.jpg').equals(fs.readFileSync(DATA_DIR + '/jigsaw/' + anna.id + '.jpg')), `photos/ ${JSON.stringify(pdir())}, jigsaw/ ${JSON.stringify(jdir())}`);
  await a.goto(BASE + '/admin');
  const summary = await a.innerText('body');
  await a.screenshot({ path: OUT + '/04-admin-list-summary.png', fullPage: true });

  // Bert: jigsaw (portrait), Dora: jigsaw then removed, Carl: present photo only
  await upload('Bert', 'jigsaw', IN7 + '/portrait.jpg');
  await upload('Carl', 'photo', IN6 + '/exif.jpg');
  await upload('Dora', 'jigsaw', IN7 + '/portrait.jpg');
  const dora = by('Dora');
  await a.goto(BASE + '/admin/recipients/' + dora.id);
  await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${dora.id}/jigsaw/remove"] button[type=submit]`)]);
  await a.screenshot({ path: OUT + '/05-admin-jigsaw-removed.png', fullPage: true });
  const doraR = by('Dora');
  ok('1i Remove: record key gone, file deleted, nothing else touched', !('jigsaw' in doraR) && !jdir().includes(dora.id + '.jpg') && doraR.token === dora.token && doraR.message === dora.message && doraR.difficulty === dora.difficulty && /No jigsaw photo/.test(await a.innerText('body')), `record keys ${Object.keys(doraR).join(',')}; jigsaw/ ${JSON.stringify(jdir())}`);
  ok('1j Admin list summary says "jigsaw" only for recipients with one', /Anna[\s\S]*?jigsaw/.test(summary) && (summary.match(/jigsaw/g) || []).length === 1, (summary.match(/[^\n]*·[^\n]*/g) || []).join(' / '));

  // ---------- 2. API ----------
  execSync(process.env.RESTART);
  const L = {}; for (const n of ['Anna', 'Bert', 'Carl', 'Dora']) L[n] = JSON.parse((await api({ token: by(n).token }, 'level')).body);
  ok('2a Level API: jigsaw:{hasPhoto:true} only with a jigsaw photo', JSON.stringify(L.Anna.jigsaw) === '{"hasPhoto":true}' && JSON.stringify(L.Bert.jigsaw) === '{"hasPhoto":true}' && !('jigsaw' in L.Carl) && !('jigsaw' in L.Dora), `Anna ${JSON.stringify(L.Anna)} | Carl ${JSON.stringify(L.Carl)} | Dora ${JSON.stringify(L.Dora)}`);
  fs.writeFileSync(OUT + '/level-carl.json', JSON.stringify(L.Carl));
  fs.writeFileSync(OUT + '/level-dora.json', JSON.stringify(L.Dora));

  const ja = await api({ token: by('Anna').token }, 'jigsaw'), jb = await api({ token: by('Bert').token }, 'jigsaw');
  const fa = fs.readFileSync(DATA_DIR + '/jigsaw/' + by('Anna').id + '.jpg'), fb = fs.readFileSync(DATA_DIR + '/jigsaw/' + by('Bert').id + '.jpg');
  const pa = await api({ token: by('Anna').token }, 'photo');
  ok('2b /play/api/jigsaw returns exactly the token\'s own jigsaw file; /api/photo still returns the present photo', ja.status === 200 && ja.type === 'image/jpeg' && ja.body.equals(fa) && jb.body.equals(fb) && !ja.body.equals(fb) && pa.body.equals(fs.readFileSync(DATA_DIR + '/photos/' + by('Anna').id + '.jpg')) && !pa.body.equals(fa), `Anna ${ja.status} ${ja.type} ${ja.body.length} B = her file; Bert ${jb.body.length} B = his file; Anna /api/photo ${pa.body.length} B = present photo`);

  const variants = [['unknown 22 chars', { token: 'A'.repeat(22) }], ['malformed short', { token: 'abc' }], ['empty', { token: '' }], ['no token', {}], ['number', { token: 5 }], ['Carl (photo, no jigsaw)', { token: by('Carl').token }], ['Dora (jigsaw removed)', { token: by('Dora').token }]];
  const vr = []; for (const [k, v] of variants) vr.push([k, await api(v, 'jigsaw')]);
  const ref = vr[0][1];
  ok('2c Unknown, malformed and no-photo tokens all get the identical 404 {"error":"not_found"}', vr.every(([, r]) => r.status === 404 && r.body.equals(ref.body) && r.type === ref.type) && ref.body.toString() === '{"error":"not_found"}', vr.map(([k, r]) => `${k}: ${r.status} ${r.body}`).join(' | '));
  const bj = await api('{"token":', 'jigsaw'), bp = await api('{"token":', 'photo');
  ok('2c2 Broken JSON gets 400 bad_json, the same as /api/photo (no token involved)', bj.status === 400 && bj.body.equals(bp.body), `jigsaw ${bj.status} ${bj.body}; photo ${bp.status} ${bp.body}`);
  const g1 = await fetch(`${BASE}/play/api/jigsaw?token=${by('Anna').token}`);
  const g2 = await fetch(`${BASE}/play/api/jigsaw?token=${by('Anna').token}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' }, body: '{}' });
  const g3 = await fetch(`${BASE}/play/api/jigsaw`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Sec-Fetch-Site': 'same-origin' }, body: 'token=' + by('Anna').token });
  const xs = await api({ token: by('Anna').token }, 'jigsaw', { 'Sec-Fetch-Site': 'cross-site', Origin: 'https://evil.example' });
  ok('2d Token only in the JSON body: GET ?token 405, POST ?token + {} 404, form body refused, cross-site 403', g1.status === 405 && g2.status === 404 && g3.status >= 400 && g3.status !== 200 && xs.status === 403, `GET ${g1.status}; POST ?token {} ${g2.status}; form ${g3.status}; cross-site ${xs.status}`);
  const pub = await new Promise(ok2 => { const q = http.request({ host: '127.0.0.1', port: 5174, path: '/play/api/jigsaw', method: 'POST', headers: { Host: 'nestchristmas.scaffoldes.be', 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' } }, r => { const ch = []; r.on('data', c => ch.push(c)); r.on('end', () => ok2({ status: r.statusCode, len: Buffer.concat(ch).length })); }); q.end(JSON.stringify({ token: by('Anna').token })); });
  ok('2e /play/api/jigsaw is served on the public name (the game can reach it)', pub.status === 200 && pub.len === fa.length, `public host ${pub.status} ${pub.len} B`);
  // brute: 20 random valid-format tokens never return an image
  let hits = 0; for (let i = 0; i < 20; i++) { const t = require('crypto').randomBytes(16).toString('base64url'); const r = await api({ token: t }, 'jigsaw'); if (r.status !== 404) hits++; }
  ok('2f 20 random well-formed tokens: all 404, no image', hits === 0, `${hits} non-404`);

  // ---------- 5. unknown stored scene ----------
  execSync('pkill -f "^node .*server/index.ts"'); await new Promise(r => setTimeout(r, 1000));
  const file = JSON.parse(fs.readFileSync(DATA_DIR + '/recipients.json', 'utf8'));
  for (const r of (Array.isArray(file) ? file : file.recipients)) if (r.name === 'Dora') r.scene = 'north-pole-2030';
  fs.writeFileSync(DATA_DIR + '/recipients.json', JSON.stringify(file, null, 2));
  execSync(process.env.RESTART);
  await a.goto(BASE + '/admin'); if (await a.$('input[name=password]')) { await a.fill('input[name=password]', PW); await a.click('button[type=submit]'); }
  await a.goto(BASE + '/admin/recipients/' + dora.id);
  const pick = await a.evaluate(() => { const fs_ = document.querySelector('input[name=scene]')?.closest('fieldset'); return { note: fs_ ? fs_.innerText.match(/Scene not available[^\n]*/)?.[0] : null, checked: [...document.querySelectorAll('input[name=scene]')].filter(e => e.checked).map(e => e.value) }; });
  await a.locator('input[name=scene]').first().scrollIntoViewIfNeeded();
  await a.screenshot({ path: OUT + '/06-admin-unknown-scene-note.png', fullPage: true });
  await a.fill('#message', 'Book voucher, changed');
  await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${dora.id}"] button[type=submit]`)]);
  const doraS = by('Dora');
  const ld = JSON.parse((await api({ token: dora.token }, 'level')).body);
  ok('5 Unknown stored scene: note shown in the picker, no radio checked; saving keeps the stored id; game gets living-room', pick.note === 'Scene not available in this version, saving keeps it.' && pick.checked.length === 0 && doraS.scene === 'north-pole-2030' && doraS.message === 'Book voucher, changed' && ld.scene === 'living-room', `note "${pick.note}"; checked ${JSON.stringify(pick.checked)}; after save scene "${doraS.scene}", message "${doraS.message}"; API scene ${ld.scene}`);

  fs.writeFileSync(OUT + '/api-results.json', JSON.stringify(res, null, 1));
  await b.close();
})().catch(e => { console.error(e); fs.writeFileSync(OUT + '/api-results.json', JSON.stringify(res, null, 1)); process.exit(2); });
