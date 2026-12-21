// F4 test: room scene and drag-and-snap, portrait mobile viewport with touch input.
// Usage: node f4test.cjs <outDir> [baseUrl]
const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const BASE = process.argv[3] || 'http://127.0.0.1:4173/christmas-game/#AAAAAAAAAAAAAAAAAAAAAA';
const results = [];
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail || ''); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LIFT = 24;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const consoleErrors = []; const requests = [];
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', e => consoleErrors.push('pageerror: ' + e.message));
  page.on('request', r => requests.push(r.url()));
  page.on('requestfailed', r => consoleErrors.push('requestfailed: ' + r.url()));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await sleep(800);
  await page.screenshot({ path: OUT + '/01-start.png' });

  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 5, radiusY: 5, force: 1 }] });
  async function drag(from, to, steps = 12) {
    await touch('touchStart', from.x, from.y); await sleep(220);
    for (let i = 1; i <= steps; i++) { await touch('touchMove', from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps); await sleep(16); }
    await sleep(80);
  }
  const centre = sel => page.$eval(sel, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const itemC = id => centre(`.item[data-id="${id}"] .art`);
  const state = id => page.$eval(`.item[data-id="${id}"]`, e => e.dataset.state);
  const counter = () => page.$eval('.counter-text', e => e.textContent.replace(/\u2009/g, ' ').trim());
  const scrollState = () => page.evaluate(() => ({ sx: scrollX, sy: scrollY, vv: visualViewport.scale, vy: visualViewport.offsetTop }));

  const level = JSON.parse(fs.readFileSync((process.env.REPO || process.cwd()) + '/design/targets.json', 'utf8'));
  const ids = level.items.map(i => i.id);
  ok('12 items in targets.json and in DOM', ids.length === 12 && (await page.$$('.item')).length === 12, (await page.$$('.item')).length + ' in DOM');
  ok('Counter starts at "0 / 12"', (await counter()) === '0 / 12', await counter());
  ok('Present is locked at start', (await state('gift-final')) === 'locked', await state('gift-final'));

  // Locked present cannot be dragged into place
  const pStart = await itemC('gift-final');
  const pTarget = await centre('.ghost[data-spot="under-tree-center"]');
  await drag(pStart, { x: pTarget.x, y: pTarget.y + LIFT }); await touch('touchEnd'); await sleep(600);
  ok('Locked present does not place early', (await state('gift-final')) !== 'placed' && (await counter()) === '0 / 12', await state('gift-final'));

  // Wrong drop: mug onto a tree bauble spot
  const mugStart = await itemC('mug-cocoa');
  const tree = await centre('.ghost[data-spot="tree-1"]');
  const scroll0 = await scrollState();
  await drag(mugStart, { x: tree.x, y: tree.y + LIFT });
  const scrollMid = await scrollState();
  await page.screenshot({ path: OUT + '/02-dragging-mug-over-tree.png' });
  await touch('touchEnd'); await sleep(150);
  const midGlide = await itemC('mug-cocoa');
  await sleep(700);
  const mugEnd = await itemC('mug-cocoa');
  ok('Wrong drop glides back to start', Math.hypot(mugEnd.x - mugStart.x, mugEnd.y - mugStart.y) < 3 && (await state('mug-cocoa')) === 'loose',
    `end off by ${Math.hypot(mugEnd.x - mugStart.x, mugEnd.y - mugStart.y).toFixed(1)}px, mid-glide off by ${Math.hypot(midGlide.x - mugStart.x, midGlide.y - mugStart.y).toFixed(0)}px`);
  ok('No scroll or zoom while dragging', JSON.stringify(scroll0) === JSON.stringify(scrollMid) && JSON.stringify(scroll0) === JSON.stringify(await scrollState()), JSON.stringify(scrollMid));

  // Drag a book onto the wrong group, then all 11 correctly
  let n = 0; const order = ids.filter(i => i !== 'gift-final');
  for (const id of order) {
    const def = level.items.find(i => i.id === id);
    const from = await itemC(id);
    const to = await centre(`.ghost[data-spot="${def.target.spot}"]`);
    await drag(from, { x: to.x, y: to.y + LIFT }); await touch('touchEnd'); await sleep(650);
    const st = await state(id); const at = await itemC(id);
    n++;
    const snapped = st === 'placed' && Math.hypot(at.x - to.x, at.y - to.y) < 3;
    const c = await counter();
    ok(`Drag ${id} snaps into ${def.target.spot}`, snapped && c === `${n} / 12`, `state=${st}, counter="${c}"`);
    if (n === 6) await page.screenshot({ path: OUT + '/03-half-placed.png' });
  }
  await sleep(400);
  await page.screenshot({ path: OUT + '/04-present-unlocked.png' });
  ok('Present unlocks after the other 11', (await state('gift-final')) === 'loose', await state('gift-final'));
  ok('Counter reads "11 / 12" before the present', (await counter()) === '11 / 12', await counter());

  const from = await itemC('gift-final');
  await drag(from, { x: pTarget.x, y: pTarget.y + LIFT }); await touch('touchEnd'); await sleep(1200);
  const done = await page.evaluate(() => ({ cls: document.querySelector('#app').className, bubble: !document.querySelector('.bubble').hidden, sr: document.querySelector('.counter .sr-only').textContent, text: document.querySelector('.counter-text').textContent }));
  await page.screenshot({ path: OUT + '/05-all-tidy.png' });
  ok('Present places last and level finishes', (await state('gift-final')) === 'placed' && /is-done/.test(done.cls) && done.bubble, JSON.stringify(done));

  const bub = await centre('.bubble');
  await page.touchscreen.tap(bub.x, bub.y); await sleep(600);
  const rev = await page.$('.reveal-layer .reveal-card');
  await page.screenshot({ path: OUT + '/06-reveal-placeholder.png' });
  ok('"Tap to open" fires the reveal placeholder', !!rev, rev ? await rev.innerText() : 'no .reveal-card');

  const fontReqs = requests.filter(u => /\.woff2?($|\?)/.test(u));
  const google = requests.filter(u => /fonts\.(googleapis|gstatic)\.com/.test(u));
  const fredoka = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => /fredoka/i.test(f.family) && f.status === 'loaded').map(f => f.weight); });
  ok('Fredoka loads self-hosted, no Google Fonts', fredoka.length > 0 && google.length === 0 && fontReqs.every(u => u.startsWith(new URL(BASE).origin)), `loaded weights ${[...new Set(fredoka)]}, font files ${fontReqs.map(u => u.split('/').pop()).join(', ')}, google=${google.length}`);
  const external = requests.filter(u => !u.startsWith(new URL(BASE).origin) && !u.startsWith('data:'));
  ok('No requests to other hosts', external.length === 0, external.join(', '));
  ok('No console errors', consoleErrors.length === 0, consoleErrors.join(' | '));

  fs.writeFileSync(OUT + '/results.json', JSON.stringify(results, null, 1));
  await browser.close();
  if (results.some(r => !r.pass)) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(2); });
