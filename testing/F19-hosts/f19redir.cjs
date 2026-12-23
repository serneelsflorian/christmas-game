// F19 step 2 in a browser: the printed nestchristmas test card lands on christmas-card with its #token.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = process.argv[2]; const DATA = process.env.DATA_DIR;
const r = JSON.parse(fs.readFileSync(path.join(DATA, 'recipients.json'), 'utf8')).recipients.find((x) => x.name === 'Anna');
(async () => {
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP *.scaffoldes.be 127.0.0.1'] });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await c.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://nestchristmas.scaffoldes.be:5174/play/#${r.token}`); await p.waitForSelector('text=Start tidying');
  const u = new URL(p.url()); const t = (await p.textContent('body')).replace(/\s+/g, ' ');
  await p.screenshot({ path: OUT + '/R6-nestchristmas-redirected-anna.png' });
  const pass = u.host === 'christmas-card.scaffoldes.be:5174' && u.hash === '#' + r.token && /Anna/.test(t) && errs.length === 0;
  const res = { id: 'R6', name: 'Step 2 in a browser: the old nestchristmas link lands on christmas-card with the #token kept and opens the level', pass, detail: `landed ${u.host}${u.pathname}, token kept ${u.hash === '#' + r.token}, card "${t.trim().slice(0, 40)}", errors ${errs.length}` };
  console.log((pass ? 'PASS ' : 'FAIL ') + JSON.stringify(res)); fs.writeFileSync(OUT + '/f19-redirect-browser-results.json', JSON.stringify([res], null, 1)); await b.close();
})();
