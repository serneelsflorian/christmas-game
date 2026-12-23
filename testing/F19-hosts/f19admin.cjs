// F19 hosts (PR 60): admin card-host picker drives the QR, sheet, cards and link; token kept. Server: srv19.sh (step 1).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const jsQR = require('jsqr'); const { PNG } = require('pngjs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const DATA = process.env.DATA_DIR; const PASS = process.env.ADMIN_PASSWORD; const BASE = 'http://localhost:5174';
const CC = 'http://christmas-card.scaffoldes.be:5174/play/', SC = 'http://steven-card.scaffoldes.be:5174/play/';
const recips = () => JSON.parse(fs.readFileSync(path.join(DATA, 'recipients.json'), 'utf8')).recipients;
const by = (n) => recips().find((r) => r.name === n);
const results = []; const rec = (id, name, pass, detail) => { results.push({ id, name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${name} | ${detail}`); };
const red = (s) => String(s).replace(/#[A-Za-z0-9_-]{22}/g, '#<token>');
const decode = (buf) => { const png = PNG.sync.read(buf); const c = jsQR(new Uint8ClampedArray(png.data), png.width, png.height); return c ? c.data : null; };
async function qrsOn(page, sel = 'svg') { const out = []; for (const el of await page.$$(sel)) { const bb = await el.boundingBox(); if (!bb || bb.width < 40) continue; try { out.push(decode(await el.screenshot())); } catch { out.push(null); } } return out; }
(async () => {
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP *.scaffoldes.be 127.0.0.1'] });
  const ctx = await b.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE + '/admin/login'); await p.fill('input[name=password]', PASS); await Promise.all([p.waitForNavigation(), p.click('button[type=submit]')]);
  const carl = by('Carl'); const tok = carl.token; const id = carl.id;
  // A1 index + add form
  const html = await p.content();
  const links = recips().map((r) => html.includes(CC + '#' + r.token));
  const addChecked = await p.$eval('form[action="/admin/recipients"] input[name=cardHost]:checked', (e) => e.value).catch(() => null);
  const labels = await p.$$eval('form[action="/admin/recipients"] fieldset:has(input[name=cardHost]) label', (ls) => ls.map((l) => l.textContent.replace(/\s+/g, ' ').trim()));
  await p.locator('form[action="/admin/recipients"]').screenshot({ path: OUT + '/A1-add-form-card-host.png' });
  rec('A1', 'Old recipients (no card host stored) link to christmas-card; the add form offers both hosts with christmas-card checked', links.every(Boolean) && addChecked === 'christmas-card' && labels.length === 2 && recips().every((r) => !('cardHost' in r)),
    `${links.filter(Boolean).length}/${links.length} links on christmas-card; add form checked ${addChecked}; options ${JSON.stringify(labels)}`);
  // A2 edit page of an old recipient
  await p.goto(`${BASE}/admin/recipients/${id}`);
  const editChecked = await p.$eval('input[name=cardHost]:checked', (e) => e.value).catch(() => null);
  await p.locator('fieldset:has(input[name=cardHost])').screenshot({ path: OUT + '/A2-edit-old-recipient-default.png' });
  const qrBefore = (await ctx.request.get(`${BASE}/admin/qr/${id}.png?download=1`)); const decBefore = decode(await qrBefore.body());
  const svgBefore = await (await ctx.request.get(`${BASE}/admin/qr/${id}.svg?download=1`)).text();
  rec('A2', 'The edit page of an old recipient has christmas-card checked, and its QR encodes the christmas-card link', editChecked === 'christmas-card' && decBefore === CC + '#' + tok, `checked ${editChecked}; QR ${red(decBefore)}`);
  // A3 switch to steven-card
  await p.check('input[name=cardHost][value=steven-card]'); await Promise.all([p.waitForNavigation(), p.click('form[action="/admin/recipients/' + id + '"] button[type=submit]')]);
  const after = by('Carl'); const others = recips().filter((r) => r.name !== 'Carl');
  const idx = await p.content(); await p.goto(`${BASE}/admin`);
  const idx2 = await p.content();
  const row = p.locator('tr', { hasText: 'Carl' }).first(); await row.screenshot({ path: OUT + '/A3-index-row-steven-card.png' });
  const rowQr = decode(await row.locator('td.qr svg').screenshot());
  const png = decode(await (await ctx.request.get(`${BASE}/admin/qr/${id}.png?download=1`)).body());
  const svgAfter = await (await ctx.request.get(`${BASE}/admin/qr/${id}.svg?download=1`)).text();
  const disk = fs.readdirSync(path.join(DATA, 'qr')).filter((f) => f.includes(id) || f.toLowerCase().includes('carl'));
  const diskPng = disk.find((f) => f.endsWith('.png')); const diskDec = diskPng ? decode(fs.readFileSync(path.join(DATA, 'qr', diskPng))) : null;
  rec('A3', 'Picking steven-card and saving keeps the token and moves the link, the index QR, the PNG/SVG downloads and the QR files on disk to steven-card', after.token === tok && after.cardHost === 'steven-card' && idx2.includes(SC + '#' + tok) && !idx2.includes(CC + '#' + tok) && rowQr === SC + '#' + tok && png === SC + '#' + tok && svgAfter !== svgBefore && diskDec === SC + '#' + tok,
    `token same ${after.token === tok}; stored ${after.cardHost}; index link ${idx2.includes(SC + '#' + tok) ? 'steven' : '?'}; row QR ${red(rowQr)}; PNG ${red(png)}; SVG changed ${svgAfter !== svgBefore}; disk ${diskPng} -> ${red(diskDec)}`);
  rec('A4', 'Other recipients are untouched', others.every((r) => !('cardHost' in r) && idx2.includes(CC + '#' + r.token)), `${others.length} still on christmas-card`);
  // A5 sheet + cards
  await p.goto(`${BASE}/admin/sheet`); const sheet = await p.content();
  const sheetQrs = await qrsOn(p, 'figure svg'); await p.locator('figure', { hasText: 'Carl' }).first().screenshot({ path: OUT + '/A5-sheet-carl.png' });
  await p.locator('header').screenshot({ path: OUT + '/A5-sheet-header.png' });
  const head = (await p.locator('header').textContent()).replace(/\s+/g, ' ');
  rec('A5', 'The printable sheet shows and encodes the steven-card link for Carl, christmas-card for the rest, and names both sites', sheet.includes(SC + '#' + tok) && sheetQrs.includes(SC + '#' + tok) && sheetQrs.filter((d) => d && d.startsWith(CC)).length === others.length && /christmas-card.*steven-card/.test(head),
    `Carl link ${sheet.includes(SC + '#' + tok)}; QRs decoded ${sheetQrs.filter(Boolean).length}/${sheetQrs.length}, steven ${sheetQrs.filter((d) => d && d.startsWith(SC)).length}, christmas ${sheetQrs.filter((d) => d && d.startsWith(CC)).length}; header "${head.trim().slice(0, 140)}"`);
  await p.goto(`${BASE}/admin/cards`); await p.waitForTimeout(800);
  const cardQrs = await qrsOn(p, 'svg'); const cardsHtml = await p.content();
  const carlCard = p.locator(':is(article,section,div,figure):has(svg)', { hasText: 'Carl' }).last();
  await carlCard.screenshot({ path: OUT + '/A5-card-carl.png' }).catch(() => p.screenshot({ path: OUT + '/A5-cards.png' }));
  rec('A6', 'The print cards page carries the steven-card QR for Carl', cardQrs.includes(SC + '#' + tok) && !cardQrs.includes(CC + '#' + tok), `QRs decoded ${cardQrs.filter(Boolean).length}/${cardQrs.length}; steven ${cardQrs.filter((d) => d && d.startsWith(SC)).map(red).join(',')}; text mentions steven-card ${cardsHtml.includes('steven-card')}`);
  // A7 the new link opens Carl's game on steven-card
  const g = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const gp = await g.newPage();
  await gp.goto(rowQr); await gp.waitForSelector('text=Start tidying', { timeout: 15000 }); await gp.waitForTimeout(500);
  const gt = (await gp.textContent('body')).replace(/\s+/g, ' ');
  await gp.screenshot({ path: OUT + '/A7-steven-card-start-carl.png' });
  rec('A7', 'Scanning the new QR (steven-card link) opens Carl\'s level', /Carl/.test(gt) && new URL(gp.url()).host.startsWith('steven-card'), `url host ${new URL(gp.url()).host}; card text "${gt.slice(0, 80)}"`);
  // A8 the old christmas-card link still works for Carl (token works on both)
  await gp.goto(CC + '#' + tok); await gp.waitForSelector('text=Start tidying'); const gt2 = (await gp.textContent('body')).replace(/\s+/g, ' ');
  rec('A8', 'Carl\'s old christmas-card link still opens the same level', /Carl/.test(gt2), `"${gt2.slice(0, 60)}"`);
  // A9 switch back: original QR again
  await p.goto(`${BASE}/admin/recipients/${id}`); await p.check('input[name=cardHost][value=christmas-card]'); await Promise.all([p.waitForNavigation(), p.click('form[action="/admin/recipients/' + id + '"] button[type=submit]')]);
  const svgBack = await (await ctx.request.get(`${BASE}/admin/qr/${id}.svg?download=1`)).text();
  rec('A9', 'Switching back to christmas-card gives the original QR again, token unchanged', svgBack === svgBefore && by('Carl').token === tok && by('Carl').cardHost === 'christmas-card', `SVG identical to before ${svgBack === svgBefore}; stored ${by('Carl').cardHost}`);
  // A10 add with steven-card
  await p.goto(`${BASE}/admin`); await p.fill('form[action="/admin/recipients"] input[name=name]', 'Stevie'); await p.check('form[action="/admin/recipients"] input[name=cardHost][value=steven-card]');
  await Promise.all([p.waitForNavigation(), p.click('form[action="/admin/recipients"] button[type=submit]')]);
  const st = by('Stevie'); const idx3 = await p.content();
  await p.locator('tr', { hasText: 'Stevie' }).first().screenshot({ path: OUT + '/A10-added-on-steven-card.png' });
  const stQr = decode(await p.locator('tr', { hasText: 'Stevie' }).first().locator('td.qr svg').screenshot());
  rec('A10', 'Adding a recipient with steven-card picked stores it and shows a steven-card link and QR', st && st.cardHost === 'steven-card' && idx3.includes(SC + '#' + st.token) && stQr === SC + '#' + st.token, `stored ${st && st.cardHost}; QR ${red(stQr)}`);
  // A11 tamper: unknown card host refused
  const csrf = await p.$eval('input[name=csrf]', (e) => e.value);
  const bad = await ctx.request.post(`${BASE}/admin/recipients/${id}`, { headers: { Origin: BASE }, form: { csrf, greeting: '', difficulty: 'normal', message: '', from: '', cardHost: 'nestchristmas' } });
  rec('A11', 'An unknown card host value is refused and changes nothing', bad.status() === 400 && by('Carl').cardHost === 'christmas-card', `${bad.status()} "${(await bad.text()).match(/Unknown card host[^<]*/)?.[0]}"`);
  rec('A12', 'No page errors in the admin or game', errs.length === 0, errs.join('; ') || 'none');
  fs.writeFileSync(path.join(OUT, 'f19-admin-results.json'), JSON.stringify(results, null, 1));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
