// F2 test: print cards. Needs the server on 127.0.0.1:5174 with an empty DATA_DIR and
// PUBLIC_BASE_URL=https://nestchristmas.scaffoldes.be/play/. Usage: node f2test.cjs <outDir>
const { chromium } = require('playwright');
const jsQR = require('jsqr');
const { PNG } = require('pngjs');
const fs = require('fs');
const { execSync } = require('child_process');
const REPO = process.env.REPO || process.cwd();
const BASE = 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
const results = [];
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail || ''); };
const MM = 96 / 25.4;
const SHEET_POS = [[6.5, 11], [107.5, 11], [6.5, 148.5], [107.5, 148.5]];
const NAMES = ['Anna', 'Bert', 'Céline', 'Dirk', 'Marie-Josée'];
const LONG = 'Alexandrina Vanderpypen'; // 23 characters

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1000, height: 1200 }, deviceScaleFactor: 3 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(page.url() + ': ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('requestfailed: ' + r.url()));

  await page.goto(BASE + '/admin');
  await page.fill('input[name=password]', PW);
  await page.click('button[type=submit]');
  const add = async n => { await page.fill('input[name=name]', n); await page.click('form[action="/admin/recipients"] button[type=submit]'); };
  for (const n of NAMES) await add(n);
  const rec = JSON.parse(fs.readFileSync(process.env.DATA_DIR + '/recipients.json', 'utf8'));
  const list = Array.isArray(rec) ? rec : rec.recipients;
  const tokenOf = Object.fromEntries(list.map(r => [r.name, r.token]));

  // --- valid data
  await page.goto(BASE + '/admin/cards', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: OUT + '/01-cards-page-top.png' });
  const info = await page.evaluate(() => {
    const px2 = v => +v.toFixed(2);
    return [...document.querySelectorAll('.sheet')].map(s => {
      const sr = s.getBoundingClientRect();
      return { w: px2(sr.width), h: px2(sr.height), cards: [...s.querySelectorAll('svg.card')].map(c => { const r = c.getBoundingClientRect(); return { x: px2(r.x - sr.x), y: px2(r.y - sr.y), w: px2(r.width), h: px2(r.height), text: c.textContent.replace(/\s+/g, ' ').trim(), v: c.dataset.qrVersion }; }) };
    });
  });
  const warnVisible = await page.$eval('#warn', e => !e.hidden && getComputedStyle(e).display !== 'none').catch(() => false);
  ok('No "Do not print yet" box for valid data', !warnVisible);
  const allCards = info.flatMap(s => s.cards);
  ok('One card per recipient, 4 per A4 sheet', info.length === 2 && info[0].cards.length === 4 && info[1].cards.length === 1, info.map(s => s.cards.length).join(' + '));
  const sheetOk = info.every(s => Math.abs(s.w / MM - 210) < 0.1 && Math.abs(s.h / MM - 297) < 0.1);
  ok('Sheet is A4 (210 x 297 mm)', sheetOk, info.map(s => `${(s.w / MM).toFixed(2)} x ${(s.h / MM).toFixed(2)}`).join(', '));
  const sizeOk = allCards.every(c => Math.abs(c.w / MM - 96) < 0.1 && Math.abs(c.h / MM - 137.5) < 0.1);
  ok('Cards are 96 x 137.5 mm', sizeOk, [...new Set(allCards.map(c => `${(c.w / MM).toFixed(2)} x ${(c.h / MM).toFixed(2)}`))].join(', '));
  const posOk = info.every(s => s.cards.every((c, i) => Math.abs(c.x / MM - SHEET_POS[i][0]) < 0.1 && Math.abs(c.y / MM - SHEET_POS[i][1]) < 0.1));
  ok('Card positions match the template (6.5/107.5 mm x 11/148.5 mm)', posOk, info[0].cards.map(c => `(${(c.x / MM).toFixed(1)}, ${(c.y / MM).toFixed(1)})`).join(' '));
  const namesOk = NAMES.every((n, i) => allCards[i] && allCards[i].text.includes(n));
  ok('Cards show the names added in the admin, in order', namesOk, allCards.map(c => c.text.slice(0, 80)).join(' | '));

  // QR decode per card
  const cards = await page.$$('svg.card');
  const qrLines = []; let qrOk = true;
  for (let i = 0; i < cards.length; i++) {
    await cards[i].scrollIntoViewIfNeeded();
    const buf = await cards[i].screenshot({ path: i < 4 ? `${OUT}/0${2 + i}-card-${i + 1}.png` : undefined });
    const png = PNG.sync.read(buf);
    const code = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    const expected = `https://nestchristmas.scaffoldes.be/play/#${tokenOf[NAMES[i]]}`;
    const good = !!code && code.data === expected;
    qrOk = qrOk && good;
    qrLines.push(`${NAMES[i]}: ${good ? 'matches' : 'MISMATCH ' + (code && code.data)} (QR version ${allCards[i].v})`);
  }
  fs.writeFileSync(OUT + '/qr-decoded.txt', qrLines.join('\n') + '\n');
  ok("Every QR decodes to exactly https://nestchristmas.scaffoldes.be/play/#<that recipient's token>", qrOk, qrLines.join('; '));

  // print to PDF
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: OUT + '/print-preview.pdf', preferCSSPageSize: true, printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  const pdfInfo = execSync(`pdfinfo "${OUT}/print-preview.pdf"`).toString();
  const pages = +pdfInfo.match(/Pages:\s+(\d+)/)[1];
  const size = pdfInfo.match(/Page size:\s+(.*)/)[1];
  ok('Print to PDF gives one A4 page per sheet, help/warn hidden', pages === 2 && /59[45]\.\d+ x 841\.\d+/.test(size), `${pages} pages, ${size}`);
  execSync(`pdftoppm -r 600 -f 1 -l 1 -png "${OUT}/print-preview.pdf" "${OUT}/print-page"`);
  // Crop marks: grey (#B8ADA8) pixels where MARKS_SVG puts them, all >= 6.5 mm from the edge.
  const p1 = PNG.sync.read(fs.readFileSync(fs.readdirSync(OUT).filter(f => /^print-page-0?1\.png$/.test(f)).map(f => OUT + '/' + f)[0]));
  const dpmm = p1.width / 210;
  const isMark = (x, y) => { const k = (Math.round(y * dpmm) * p1.width + Math.round(x * dpmm)) * 4; const [r, g, b] = [p1.data[k], p1.data[k + 1], p1.data[k + 2]]; return r < 235 && Math.abs(r - 0xB8) < 40 && Math.abs(b - 0xA8) < 40; };
  const marks = [[6.5, 8.5], [6.5, 288.5], [102.5, 8.5], [102.5, 288.5], [107.5, 8.5], [107.5, 288.5], [203.5, 8.5], [203.5, 288.5], [105, 11], [105, 148.5], [105, 286]];
  const found = marks.filter(([x, y]) => [-0.3,-0.2,-0.1, 0, 0.1,0.2,0.3].some(d => isMark(x + d, y) || isMark(x, y + d)));
  let edgeInk = 0;
  for (let y = 0; y < p1.height; y++) for (let x = 0; x < p1.width; x++) {
    if (x > 5 * dpmm && x < p1.width - 5 * dpmm && y > 5 * dpmm && y < p1.height - 5 * dpmm) continue;
    const k = (y * p1.width + x) * 4; if (p1.data[k] < 240 || p1.data[k + 1] < 240 || p1.data[k + 2] < 240) edgeInk++;
  }
  ok('PDF crop marks are inside the printable area', found.length === 11 && edgeInk === 0, `${found.length}/11 marks found in the PDF, outermost at 6.5 mm from the edge, ${edgeInk} inked pixels in the outer 5 mm`);

  // download
  await page.goto(BASE + '/admin');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('a[href="/admin/cards?download=1"]')]);
  const saved = OUT + '/_cards.html'; await dl.saveAs(saved);
  const html = fs.readFileSync(saved, 'utf8');
  const p2 = await ctx.newPage();
  const offErr = []; p2.on('console', m => { if (m.type() === 'error') offErr.push(m.text()); }); p2.on('requestfailed', r => offErr.push('failed ' + r.url()));
  await p2.goto('file://' + saved); await p2.evaluate(() => document.fonts.ready);
  const offline = await p2.evaluate(() => ({ cards: document.querySelectorAll('svg.card').length, fredoka: [...document.fonts].filter(f => /fredoka/i.test(f.family) && f.status === 'loaded').length }));
  ok('cards.html downloads and works offline (fonts embedded)', dl.suggestedFilename() === 'cards.html' && offline.cards === 5 && offline.fredoka > 0 && offErr.length === 0, `${dl.suggestedFilename()}, ${(html.length / 1024).toFixed(0)} KB, ${offline.cards} cards, ${offline.fredoka} Fredoka faces loaded, errors: ${offErr.join(', ') || 'none'}`);
  await p2.close(); fs.unlinkSync(saved);

  // too-long name -> warning, then gone again after removal
  await page.goto(BASE + '/admin');
  await add(LONG);
  await page.goto(BASE + '/admin/cards');
  const warnText = await page.$eval('#warn', e => e.innerText).catch(() => '');
  await page.screenshot({ path: OUT + '/06-warning-long-name.png' });
  ok('"Do not print yet" box shows for a name over 20 characters', /Do not print yet/.test(warnText) && warnText.includes(LONG), warnText.replace(/\s+/g, ' '));
  const rec2 = JSON.parse(fs.readFileSync(process.env.DATA_DIR + '/recipients.json', 'utf8'));
  const longId = (Array.isArray(rec2) ? rec2 : rec2.recipients).find(r => r.name === LONG).id;
  await page.goto(`${BASE}/admin/recipients/${longId}/remove`);
  await page.click(`form[action="/admin/recipients/${longId}/remove"] button[type=submit]`);
  await page.goto(BASE + '/admin/cards');
  ok('Box is gone again after removing that name', !(await page.$('#warn')));

  // sample data: the design sheet without recipients.local.js
  const sp = await ctx.newPage();
  await sp.goto('file://' + REPO + '/design/card/sheet.html'); await sp.waitForTimeout(500);
  const sampleWarn = await sp.evaluate(() => { const w = document.querySelector('.warn, #warn'); return w && !w.hidden && getComputedStyle(w).display !== 'none' ? w.innerText : ''; });
  await sp.screenshot({ path: OUT + '/07-warning-sample-data.png' });
  ok('"Do not print yet" box shows for sample data (design/card/sheet.html)', /Do not print yet/i.test(sampleWarn) && /SAMPLE/.test(sampleWarn), sampleWarn.replace(/\s+/g, ' ').slice(0, 200));
  await sp.close();

  const filtered = errors.filter(e => !/status of 401/.test(e) && !/requestfailed: .*download=1/.test(e));
  ok('No console errors', filtered.length === 0, filtered.join(' | '));
  fs.writeFileSync(OUT + '/results.json', JSON.stringify(results, null, 1));
  await browser.close();
  if (results.some(r => !r.pass)) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(2); });
