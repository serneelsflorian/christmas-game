// F7 retest of 4b ("Signed by" capped at 40 in the form and the server) + smoke run.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const REPO = process.env.REPO;
const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
const LEVEL = JSON.parse(fs.readFileSync(REPO + '/design/targets.json', 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const res = []; const ok = (n, p, d) => { res.push({ n, p, d }); console.log(p ? 'PASS' : 'FAIL', n, '|', d); };
(async () => {
  const b = await chromium.launch();
  const a = await (await b.newContext()).newPage();
  await a.goto(BASE + '/admin'); await a.fill('input[name=password]', PW); await a.click('button[type=submit]');
  await a.fill('input[name=name]', 'Anna'); await a.click('form[action="/admin/recipients"] button[type=submit]');
  const rec = () => { const j = JSON.parse(fs.readFileSync(process.env.DATA_DIR + '/recipients.json', 'utf8')); return (Array.isArray(j) ? j : j.recipients)[0]; };
  const r = rec();
  const save = async (from, raw) => { await a.goto(BASE + '/admin/recipients/' + r.id); if (raw) await a.$eval('#from', (e, v) => { e.removeAttribute('maxlength'); e.value = v; }, from); else { await a.fill('#from', ''); await a.type('#from', from); }
    await a.fill('#message', 'Smoke test present.'); const [resp] = await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${r.id}"] button[type=submit]`)]); return resp.status(); };
  await a.goto(BASE + '/admin/recipients/' + r.id);
  const ml = await a.$eval('#from', e => e.maxLength);
  await a.type('#from', 'C'.repeat(45)); const typed = (await a.inputValue('#from')).length;
  await a.screenshot({ path: OUT + '/19-signed-by-form-40.png' });
  const s41 = await save('B'.repeat(41), true); const st41 = rec().from;
  const s40 = await save('Florian, Sofie, Lotte, Bram and grandma!', false); const st40 = rec().from;
  ok('4b form caps at 40', ml === 40 && typed === 40, `maxlength=${ml}; typing 45 keeps ${typed}`);
  ok('4a server still caps at 40', s41 === 400 && st41 !== 'B'.repeat(41) && st40 === 'Florian, Sofie, Lotte, Bram and grandma!', `41 -> ${s41}; 40 typed -> ${s40}, stored "${st40}"`);
  // smoke: play the token
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const p = await ctx.newPage(); const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message));
  const cdp = await ctx.newCDPSession(p);
  const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const c = s => p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const tap = async s => { const q = await c(s); await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
  await p.goto(BASE + '/play/#' + r.token); await p.waitForSelector('text=Start tidying');
  const startTxt = (await p.innerText('.start-card')).replace(/\s+/g, ' ');
  await tap('text=Start tidying'); await sleep(600);
  const ids = (await p.$$eval('.item', es => es.map(e => e.dataset.id))).filter(i => i !== 'gift-final').concat('gift-final');
  for (const id of ids) { const f = await c(`.item[data-id="${id}"] .art`), t = await c(`.ghost[data-spot="${LEVEL.items.find(i => i.id === id).target.spot}"]`); await touch('touchStart', f.x, f.y); await sleep(200); for (let s = 1; s <= 10; s++) { await touch('touchMove', f.x + (t.x - f.x) * s / 10, f.y + (t.y + 24 - f.y) * s / 10); await sleep(16); } await touch('touchEnd'); await sleep(id === 'gift-final' ? 1200 : 650); }
  const done = await p.$eval('.counter-text', e => e.textContent);
  await tap('.bubble'); await sleep(2800);
  const card = await p.$eval('.reveal-card', e => e.innerText.replace(/\s+/g, ' '));
  const sigLines = await p.$eval('.reveal-card .signature', e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)));
  await p.screenshot({ path: OUT + '/20-smoke-reveal-12b8a1a.png' });
  ok('Smoke: token loads, level completes, reveal shows name, message and signature', startTxt.includes('Anna') && done === 'All tidy!' && card.includes('For Anna') && card.includes('Smoke test present.') && card.includes('With love, Florian, Sofie, Lotte, Bram and grandma!') && sigLines <= 2, `start "${startTxt.slice(0, 60)}"; ${done}; card "${card}"; signature ${sigLines} lines`);
  ok('Smoke: no console errors', errs.length === 0, errs.join(' | ') || 'none');
  fs.writeFileSync(OUT + '/retest-12b8a1a.json', JSON.stringify(res, null, 1));
  await b.close();
})().catch(e => { console.error(e); process.exit(2); });
