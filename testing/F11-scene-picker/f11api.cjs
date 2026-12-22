// F11: scene picker in the admin, scene in the level API, backward compatibility with a main
// recipients file, unknown ids, token format, found:false, thumbnail access.
// Server on :5174 must run with PUBLIC_HOST=nestchristmas.scaffoldes.be and
// PUBLIC_BASE_URL=https://nestchristmas.scaffoldes.be/play/ (F19: the link must be on a public name).
// Env: REPO, DATA_DIR (a copy of a recipients file written by main), MAIN_FOUND_FALSE (hex of main's
// {"found":false} body), RESTART. Usage: node f11api.cjs <outDir>
const { chromium } = require('playwright');
const fs = require('fs');
const http = require('http');
const { execSync } = require('child_process');
const BASE = 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const REPO = process.env.REPO;
const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
const res = []; const ok = (n, p, d) => { res.push({ n, p, d }); console.log(p ? 'PASS' : 'FAIL', n, '|', d); };
const file = () => JSON.parse(fs.readFileSync(process.env.DATA_DIR + '/recipients.json', 'utf8'));
const recs = () => { const j = file(); return Array.isArray(j) ? j : j.recipients; };
const api = async (body, ep = 'level') => { const r = await fetch(`${BASE}/play/api/${ep}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' }, body: typeof body === 'string' ? body : JSON.stringify(body) }); return { status: r.status, body: Buffer.from(await r.arrayBuffer()) }; };
// raw request with a chosen Host header (fetch can't set Host)
const raw = (path, host, cookie) => new Promise(res => { const req = http.request({ host: '127.0.0.1', port: 5174, path, headers: { Host: host, ...(cookie ? { Cookie: cookie } : {}) } }, r => { const ch = []; r.on('data', c => ch.push(c)); r.on('end', () => res({ status: r.statusCode, type: r.headers['content-type'], len: Buffer.concat(ch).length })); }); req.end(); });

(async () => {
  const before = recs();
  // ---- 2. backward compatibility
  const anna = before.find(r => r.name === 'Anna van Dijk'), bert = before.find(r => r.name === 'Bert');
  const la = JSON.parse((await api({ token: anna.token })).body), lb = JSON.parse((await api({ token: bert.token })).body);
  ok('2a Recipients file from main (no scene field) loads; both get living-room with their data intact', before.every(r => !('scene' in r)) && la.found && la.scene === 'living-room' && la.difficulty === 'normal' && la.present?.hasPhoto && lb.scene === 'living-room' && lb.difficulty === 'easy', `Anna ${JSON.stringify(la)} | Bert ${JSON.stringify(lb)}`);

  // ---- 3. token format and found:false unchanged
  const variants = [{ token: 'A'.repeat(22) }, { token: 'abc' }, { token: '' }, {}, { token: 5 }];
  const bodies = await Promise.all(variants.map(v => api(v)));
  const mainHex = process.env.MAIN_FOUND_FALSE;
  ok('3a {"found":false} byte-identical for unknown/malformed tokens and identical to main', bodies.every(b => b.status === 200 && b.body.toString('hex') === mainHex), bodies.map(b => `${b.status} ${b.body}`).join(' | ') + ` (main: ${Buffer.from(mainHex, 'hex')})`);
  const play = await fetch(BASE + '/play/'); const playHtml = await play.text();
  ok('3b /play/ still served', play.status === 200 && /id="app"/.test(playHtml), `HTTP ${play.status}`);

  // ---- 1. admin picker
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1000, height: 1300 } });
  const a = await ctx.newPage(); const errs = []; a.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await a.goto(BASE + '/admin'); await a.fill('input[name=password]', PW); await a.click('button[type=submit]');
  const addPicker = await a.$$eval('form[action="/admin/recipients"] input[name=scene]', es => es.map(e => ({ v: e.value, checked: e.checked, img: e.closest('label').querySelector('img')?.getAttribute('src'), loaded: e.closest('label').querySelector('img')?.naturalWidth > 0 })));
  await a.screenshot({ path: OUT + '/01-admin-add-form-scene-picker.png', fullPage: true });
  await a.fill('input[name=name]', 'Céline'); await a.check('form[action="/admin/recipients"] input[name=scene][value=living-room]');
  await a.click('form[action="/admin/recipients"] button[type=submit]');
  const celine = recs().find(r => r.name === 'Céline');
  const lc = JSON.parse((await api({ token: celine.token })).body);
  ok('1a Add form shows the scene picker with a loading thumbnail; the choice saves and the API returns it', addPicker.length >= 1 && addPicker.every(p => p.img && p.loaded) && addPicker.some(p => p.v === 'living-room' && p.checked) && celine.scene === 'living-room' && lc.scene === 'living-room', `picker ${JSON.stringify(addPicker)}; stored scene "${celine.scene}"; API scene "${lc.scene}"; token ${celine.token.length} chars, /^[A-Za-z0-9_-]{22}$/ ${/^[A-Za-z0-9_-]{22}$/.test(celine.token)}`);
  await a.goto(BASE + '/admin/recipients/' + anna.id);
  const editPicker = await a.$$eval('input[name=scene]', es => es.map(e => ({ v: e.value, checked: e.checked, loaded: e.closest('label').querySelector('img')?.naturalWidth > 0 })));
  await a.screenshot({ path: OUT + '/02-admin-level-page-scene-picker.png', fullPage: true });
  await a.check('input[name=scene][value=living-room]');
  await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${anna.id}"] button[type=submit]`)]);
  const annaAfter = recs().find(r => r.id === anna.id);
  const la2 = JSON.parse((await api({ token: anna.token })).body);
  ok('1b "Level and present…" shows the picker (living-room checked for an old recipient); saving stores the scene and keeps everything else', editPicker.some(p => p.v === 'living-room' && p.checked && p.loaded) && annaAfter.scene === 'living-room' && annaAfter.token === anna.token && annaAfter.message === anna.message && JSON.stringify(annaAfter.photo) === JSON.stringify(anna.photo) && la2.scene === 'living-room', `picker ${JSON.stringify(editPicker)}; stored ${JSON.stringify({ scene: annaAfter.scene, sameToken: annaAfter.token === anna.token, sameMessage: annaAfter.message === anna.message })}`);
  // forged scene in the forms
  await a.goto(BASE + '/admin');
  await a.fill('input[name=name]', 'Forged'); await a.$eval('form[action="/admin/recipients"] input[name=scene]', e => { e.value = 'beach'; e.checked = true; });
  const [r1] = await Promise.all([a.waitForNavigation(), a.click('form[action="/admin/recipients"] button[type=submit]')]);
  const addForged = { status: r1.status(), stored: !!recs().find(r => r.name === 'Forged'), msg: ((await a.innerText('body')).match(/Unknown scene[^\n]*/) || [''])[0] };
  await a.goto(BASE + '/admin/recipients/' + bert.id);
  await a.$eval('input[name=scene]', e => { e.value = '../../etc'; e.checked = true; });
  const [r2] = await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${bert.id}"] button[type=submit]`)]);
  const bertStored = recs().find(r => r.id === bert.id);
  ok('2b A forged scene id in the admin forms is refused', addForged.status === 400 && !addForged.stored && /Unknown scene/.test(addForged.msg) && r2.status() === 400 && !('scene' in bertStored), `add "beach": HTTP ${addForged.status} "${addForged.msg}", stored ${addForged.stored}; level page "../../etc": HTTP ${r2.status()}, Bert scene field ${JSON.stringify(bertStored.scene)}`);

  // ---- 2c unknown stored scene id (file edited by hand, as after a removed scene)
  execSync('pkill -f "^node .*server/index.ts"; sleep 1');
  const j = file(); const list = Array.isArray(j) ? j : j.recipients; list.find(r => r.id === bert.id).scene = 'beach'; list.find(r => r.id === anna.id).scene = 42;
  fs.writeFileSync(process.env.DATA_DIR + '/recipients.json', JSON.stringify(j, null, 2));
  execSync(process.env.RESTART);
  const lb2 = JSON.parse((await api({ token: bert.token })).body), la3 = JSON.parse((await api({ token: anna.token })).body);
  await a.goto(BASE + '/admin'); if (await a.$('input[name=password]')) { await a.fill('input[name=password]', PW); await a.click('button[type=submit]'); }
  const listText = await a.innerText('body');
  await a.goto(BASE + '/admin/recipients/' + bert.id);
  const bertPicker = await a.$$eval('input[name=scene]', es => es.map(e => ({ v: e.value, checked: e.checked })));
  await a.screenshot({ path: OUT + '/03-admin-unknown-scene.png', fullPage: true });
  ok('2c Unknown stored scene ids ("beach", 42) fall back to living-room; the server starts and the admin works', lb2.found && lb2.scene === 'living-room' && la3.scene === 'living-room' && /Bert/.test(listText), `Bert API scene ${lb2.scene}, Anna API scene ${la3.scene}; level page picker ${JSON.stringify(bertPicker)}`);

  // ---- 3c thumbnails
  const cookie = (await ctx.cookies()).map(c => `${c.name}=${c.value}`).join('; ');
  const tIn = await raw('/admin/scenes/living-room.svg', '127.0.0.1:5174', cookie);
  const tOut = await raw('/admin/scenes/living-room.svg', '127.0.0.1:5174');
  const tUnknown = await raw('/admin/scenes/beach.svg', '127.0.0.1:5174', cookie);
  const tTrav = await raw('/admin/scenes/..%2f..%2fpackage.svg', '127.0.0.1:5174', cookie);
  const tPub = await raw('/admin/scenes/living-room.svg', 'nestchristmas.scaffoldes.be', cookie);
  const tPub2 = await raw('/play/../admin/scenes/living-room.svg', 'nestchristmas.scaffoldes.be', cookie);
  const tPlayPath = await raw('/play/scenes/living-room.svg', 'nestchristmas.scaffoldes.be');
  const tPlay = await raw('/play/', 'nestchristmas.scaffoldes.be');
  ok('3c Scene thumbnails need the admin login and are 404 on the public name', tIn.status === 200 && /svg/.test(tIn.type) && tOut.status !== 200 && tUnknown.status === 404 && tTrav.status === 404 && tPub.status === 404 && tPub2.status === 404 && tPlayPath.status === 404 && tPlay.status === 200,
    `logged in ${tIn.status} ${tIn.type} ${tIn.len} B; no login ${tOut.status}; unknown id ${tUnknown.status}; traversal ${tTrav.status}; public name ${tPub.status} (with cookie), ${tPub2.status} (dot-segment), /play/scenes/… ${tPlayPath.status}; public /play/ ${tPlay.status}`);
  ok("1c No console errors in the admin (besides the 400 answers to the two forged forms)", errs.filter(e => !/status of 400/.test(e)).length === 0 && errs.length === 2, errs.join(' | ') || 'none');
  fs.writeFileSync(OUT + '/api-results.json', JSON.stringify(res, null, 1));
  await b.close();
})().catch(e => { console.error(e); fs.writeFileSync(OUT + '/api-results.json', JSON.stringify(res, null, 1)); process.exit(2); });
