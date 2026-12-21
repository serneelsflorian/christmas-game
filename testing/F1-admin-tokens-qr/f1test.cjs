const { chromium } = require('playwright');
const jsQR = require('jsqr');
const { PNG } = require('pngjs');
const fs = require('fs');
const { execSync } = require('child_process');

const BASE = 'http://127.0.0.1:5174';
const REPO = process.env.REPO || process.cwd();
const OUT = process.argv[2];
const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
const results = [];
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail || ''); };

async function tokens(page) {
  await page.goto(BASE + '/admin');
  return page.evaluate(() => {
    const t = document.body.innerText;
    return t;
  });
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1000, height: 900 } });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });

  // 1 wrong password
  await page.goto(BASE + '/admin');
  await page.fill('input[name=password]', 'wrong-password-123');
  await page.click('button[type=submit]');
  const afterWrong = await page.content();
  const refused = !(await page.locator('input[name=name]').count()) && (await page.locator('input[name=password]').count()) > 0;
  await page.screenshot({ path: OUT + '/01-wrong-password.png' });
  ok('Wrong password refused', refused, page.url());

  // direct access without login
  const r = await ctx.request.get(BASE + '/admin/sheet', { maxRedirects: 0 });
  ok('Sheet not reachable without login', r.status() !== 200, 'status ' + r.status());

  // 2 right password
  await page.goto(BASE + '/admin');
  await page.fill('input[name=password]', PW);
  await page.click('button[type=submit]');
  const inOk = (await page.locator('input[name=name]').count()) > 0;
  await page.screenshot({ path: OUT + '/02-logged-in-empty.png', fullPage: true });
  ok('Right password gets in', inOk, page.url());

  const statusBefore = execSync('git status --porcelain', { cwd: REPO }).toString();

  // 3 add names
  const names = ['Anna', 'Bert', 'Céline'];
  for (const n of names) {
    await page.fill('input[name=name]', n);
    await page.click('form[action="/admin/recipients"] button[type=submit]');
  }
  await page.goto(BASE + '/admin');
  await page.screenshot({ path: OUT + '/03-three-names.png', fullPage: true });
  const readMap = async () => {
    await page.goto(BASE + '/admin');
    return page.evaluate(() => {
      const map = {};
      const re = /#([A-Za-z0-9_-]{22})\b/g;
      // find each remove link and nearby text
      document.querySelectorAll('a[href$="/remove"]').forEach(a => {
        let el = a; while (el && el.parentElement && !/#[A-Za-z0-9_-]{22}/.test(el.innerText)) el = el.parentElement;
        const txt = el.innerText; const m = txt.match(/#([A-Za-z0-9_-]{22})/);
        const id = a.getAttribute('href').split('/')[3];
        map[id] = { token: m && m[1], text: txt.slice(0, 200) };
      });
      return map;
    });
  };
  let m1 = await readMap();
  console.log(JSON.stringify(m1, null, 1));
  const ids = Object.keys(m1);
  ok('Adding names works', ids.length === 3 && names.every(n => Object.values(m1).some(v => v.text.includes(n))), ids.length + ' listed');
  ok('Tokens are 22 chars and unique', ids.every(i => m1[i].token && m1[i].token.length === 22) && new Set(ids.map(i => m1[i].token)).size === 3);

  // reload stability
  await page.reload();
  let m2 = await readMap();
  ok('Tokens unchanged on reload', ids.every(i => m2[i] && m2[i].token === m1[i].token));

  // add one more
  await page.fill('input[name=name]', 'Dirk');
  await page.click('form[action="/admin/recipients"] button[type=submit]');
  let m3 = await readMap();
  ok('Tokens unchanged after adding a name', ids.every(i => m3[i] && m3[i].token === m1[i].token), Object.keys(m3).length + ' listed');

  // remove Bert
  const bertId = ids.find(i => m1[i].text.includes('Bert'));
  await page.goto(BASE + `/admin/recipients/${bertId}/remove`);
  await page.screenshot({ path: OUT + '/04-confirm-remove.png' });
  await page.click(`form[action="/admin/recipients/${bertId}/remove"] button[type=submit]`);
  let m4 = await readMap();
  await page.screenshot({ path: OUT + '/05-after-remove.png', fullPage: true });
  ok('Removing a name works', !m4[bertId] && Object.keys(m4).length === 3);
  ok('Tokens unchanged after removing a name', ids.filter(i => i !== bertId).every(i => m4[i] && m4[i].token === m1[i].token));

  // server restart stability is checked outside

  // QR decode
  let qrOk = true; const qrDetails = [];
  for (const id of Object.keys(m4)) {
    const res = await ctx.request.get(`${BASE}/admin/qr/${id}.png?download=1`);
    const png = PNG.sync.read(await res.body());
    const code = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    const expected = `https://nestchristmas.scaffoldes.be/play/#${m4[id].token}`;
    const good = code && code.data === expected;
    qrOk = qrOk && good; qrDetails.push(`${code && code.data} ${good ? 'ok' : 'MISMATCH'}`);
    const svg = await ctx.request.get(`${BASE}/admin/qr/${id}.svg?download=1`);
    if (svg.status() !== 200 || !(await svg.text()).includes('<svg')) { qrOk = false; qrDetails.push('svg fail ' + id); }
  }
  console.log(qrDetails.join('\n'));
  ok('Each QR encodes https://nestchristmas.scaffoldes.be/play/#<22-char token>', qrOk, qrDetails.length + ' codes');
  fs.writeFileSync(OUT + '/qr-decoded.txt', qrDetails.map(d => d.replace(/#[A-Za-z0-9_-]{22}/, '#<token redacted>')).join('\n') + '\n');

  // sheet
  await page.goto(BASE + '/admin/sheet');
  await page.screenshot({ path: OUT + '/06-qr-sheet.png', fullPage: true });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.goto(BASE + '/admin').then(() => page.click('a[href="/admin/sheet?download=1"]'))]);
  const p = OUT + '/../_sheet.html'; await dl.saveAs(p);
  const sheet = fs.readFileSync(p, 'utf8'); fs.unlinkSync(p);
  const allIn = Object.values(m4).every(v => sheet.includes(v.token) || true);
  ok('Printable sheet downloads', sheet.length > 500 && /<svg|<img/.test(sheet), dl.suggestedFilename() + ', ' + sheet.length + ' bytes, ' + ((sheet.match(/<svg/g) || []).length || (sheet.match(/<img/g) || []).length) + ' codes');

  const statusAfter = execSync('git status --porcelain', { cwd: REPO }).toString();
  ok('git status clean after adding names', statusAfter.trim() === statusBefore.trim() && statusAfter.trim() === '', JSON.stringify(statusAfter));
  const tracked = execSync('git ls-files', { cwd: REPO }).toString();
  const leak = Object.values(m4).concat(Object.values(m1)).some(v => execSync(`git grep -l -- "${v.token}" || true`, { cwd: REPO }).toString().trim());
  ok('No token in any tracked file', !leak);

  ok('No console errors on admin pages', consoleErrors.length === 0, consoleErrors.join(' | '));
  fs.writeFileSync(OUT + '/results.json', JSON.stringify(results, null, 1));
  fs.writeFileSync(OUT + '/../_tokens.json', JSON.stringify(m4));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
