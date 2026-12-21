// PR 25 (fix/f7-present-copy): photo-only present, empty-present copy, photo refetch for a waiting
// reveal, and a regression at 390x844, 430x932 and 360x600. Env: REPO, DATA_DIR, IN, RESTART.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const { execSync } = require('child_process');
const BASE = 'http://127.0.0.1:5174';
const OUT = process.argv[2];
const REPO = process.env.REPO;
const PW = fs.readFileSync(REPO + '/.env', 'utf8').match(/ADMIN_PASSWORD=(.*)/)[1].trim();
const LEVEL = JSON.parse(fs.readFileSync(REPO + '/design/targets.json', 'utf8'));
const spotOf = id => LEVEL.items.find(i => i.id === id).target.spot;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const res = []; const ok = (n, p, d) => { res.push({ n, p, d }); console.log(p ? 'PASS' : 'FAIL', n, '|', d); };
let calls = 0;
(async () => {
  const b = await chromium.launch();
  const a = await (await b.newContext()).newPage();
  await a.goto(BASE + '/admin'); await a.fill('input[name=password]', PW); await a.click('button[type=submit]');
  const recs = () => { const j = JSON.parse(fs.readFileSync(process.env.DATA_DIR + '/recipients.json', 'utf8')); return Array.isArray(j) ? j : j.recipients; };
  const by = n => recs().find(r => r.name === n);
  for (const [name, msg, photo] of [['Photo Only', '', 'portrait.jpg'], ['Empty', '', null], ['Both', 'A weekend in the Ardennes!\nLook under the stairs.', 'landscape.jpg'], ['Message Only', 'Your present is a cinema voucher. Enjoy the film!', null]]) {
    await a.goto(BASE + '/admin'); await a.fill('input[name=name]', name); await a.click('form[action="/admin/recipients"] button[type=submit]');
    const r = by(name);
    await a.goto(BASE + '/admin/recipients/' + r.id); await a.check('input[name=difficulty][value=easy]'); await a.fill('#message', msg);
    await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${r.id}"] button[type=submit]`)]);
    if (photo) { await a.goto(BASE + '/admin/recipients/' + r.id); await a.setInputFiles('#photo', process.env.IN + '/' + photo); await Promise.all([a.waitForNavigation(), a.click(`form[action="/admin/recipients/${r.id}/photo"] button[type=submit]`)]); }
  }
  async function play(name, w, h, opts = {}) {
    if (calls + 3 > 55) { execSync(process.env.RESTART); calls = 0; } calls += 3;
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const p = await ctx.newPage(); const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message));
    const photoReqs = [];
    await p.route('**/api/photo', async rt => { photoReqs.push(Date.now()); if (opts.photo) return opts.photo(rt, photoReqs.length); return rt.continue(); });
    const cdp = await ctx.newCDPSession(p);
    const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const c = s => p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const tap = async s => { const q = await c(s); await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
    await p.goto(BASE + '/play/#' + by(name).token); await p.waitForSelector('text=Start tidying');
    await tap('text=Start tidying'); await sleep(600);
    const ids = (await p.$$eval('.item', es => es.map(e => e.dataset.id))).filter(i => i !== 'gift-final').concat('gift-final');
    for (const id of ids) { const f = await c(`.item[data-id="${id}"] .art`), t = await c(`.ghost[data-spot="${spotOf(id)}"]`); await touch('touchStart', f.x, f.y); await sleep(200); for (let s = 1; s <= 10; s++) { await touch('touchMove', f.x + (t.x - f.x) * s / 10, f.y + (t.y + 24 - f.y) * s / 10); await sleep(16); } await touch('touchEnd'); await sleep(id === 'gift-final' ? 1200 : 600); }
    const tapAt = Date.now();
    if (opts.onTap) opts.onTap();
    await tap('.bubble');
    await p.waitForFunction(() => { const c = document.querySelector('.reveal-card'), e = document.querySelector('.error-card'); return (c && +getComputedStyle(c).opacity > 0.99) || (e && +getComputedStyle(e).opacity > 0.99); }, null, { timeout: 15000 }).catch(() => {});
    await sleep(1600);
    const info = await p.evaluate(() => {
      const c = document.querySelector('.reveal-card'); const e = document.querySelector('.error-card');
      const vis = el => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
      const img = c?.querySelector('.photo-slot img');
      const msg = c?.querySelector('.message');
      const bs = c ? [...c.querySelectorAll('.reveal-actions button')] : [];
      return { card: c ? +getComputedStyle(c).opacity : 0, error: e && +getComputedStyle(e).opacity > 0.5 ? e.innerText.replace(/\s+/g, ' ') : '', text: c ? c.innerText.replace(/\s+/g, ' ') : '',
        photo: !!img && img.naturalWidth > 0 && vis(c.querySelector('.photo-slot')), photoH: vis(c?.querySelector('.photo-slot')) ? Math.round(c.querySelector('.photo-slot').getBoundingClientRect().height) : 0,
        msgShown: vis(msg) && msg.innerText.trim().length > 0, msgBlock: vis(msg),
        inside: c ? (() => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })() : false,
        buttons: bs.length === 2 && bs.every(x => { const r = x.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }) };
    });
    info.photoRequests = photoReqs.map(t => t - tapAt);
    await p.screenshot({ path: `${OUT}/${opts.shot}` });
    info.errs = errs;
    await ctx.close();
    return info;
  }
  // 1 photo only
  { const i = await play('Photo Only', 390, 844, { shot: '01-photo-only.png' });
    ok('1 Photo but no message: photo shown, no message block, no wrapping placeholder', i.card === 1 && i.photo && !i.msgBlock && !/still being wrapped/.test(i.text) && i.errs.length === 0, `${i.text}; photo ${i.photo} (${i.photoH} px); message block ${i.msgBlock}; errors ${i.errs.join(' | ') || 'none'}`); }
  // 2 empty
  { const i = await play('Empty', 390, 844, { shot: '02-empty-present.png' });
    ok('2 No message, no photo: "Your present is still being wrapped. Come back soon!"', i.card === 1 && i.text.includes('Your present is still being wrapped. Come back soon!') && !i.photo && i.errs.length === 0, i.text); }
  // 3a early load still pending, then fails on the network after the tap -> one fresh fetch -> photo
  { let abortFirst; const i = await play('Photo Only', 390, 844, { shot: '03a-refetch-after-pending-fail.png',
      photo: async (rt, n) => { if (n === 1) { await new Promise(r => { abortFirst = r; setTimeout(r, 60000); }); return rt.abort('failed'); } return rt.continue(); },
      onTap: () => setTimeout(() => abortFirst && abortFirst(), 2500) });
    ok('3a Early photo load still pending at the tap, fails on the network 2.5 s later: the waiting reveal fetches once more and shows the photo', i.card === 1 && i.photo && !i.error && i.photoRequests.length === 2 && i.errs.filter(e => !/Failed to load resource|ERR_FAILED/.test(e)).length === 0, `photo requests at ${i.photoRequests.join(', ')} ms from the tap; photo shown ${i.photo}; error card "${i.error}"; console: ${i.errs.join(' | ') || 'none'}`); }
  // 3b early load already failed before the tap -> fetched again on the tap
  { const i = await play('Photo Only', 390, 844, { shot: '03b-refetch-after-early-fail.png', photo: async (rt, n) => n === 1 ? rt.abort('failed') : rt.continue() });
    ok('3b Early photo load already failed before the tap: fetched again on the tap and shown', i.card === 1 && i.photo && !i.error && i.photoRequests.length === 2, `photo requests at ${i.photoRequests.join(', ')} ms from the tap; photo shown ${i.photo}`); }
  // 3c both fetches fail -> error card (no endless retry)
  { const i = await play('Photo Only', 390, 844, { shot: '03c-both-fail-error.png', photo: async (rt, n) => { if (n === 1) { await sleep(9000); } return rt.abort('failed'); } });
    ok('3c Both the early and the fresh fetch fail: error card, only one extra fetch', /ribbon is stuck/i.test(i.error) && i.photoRequests.length === 2, `photo requests at ${i.photoRequests.join(', ')} ms; error "${i.error}"`); }
  // 4 regression
  for (const [w, h] of [[390, 844], [430, 932], [360, 600]]) {
    const i = await play('Both', w, h, { shot: `04-both-${w}x${h}.png` });
    ok(`4 Message + photo at ${w}x${h}`, i.card === 1 && i.photo && i.msgShown && i.text.includes('A weekend in the Ardennes!') && i.inside && i.buttons && i.errs.length === 0, `photo ${i.photoH} px, message shown ${i.msgShown}, card inside ${i.inside}, buttons on screen ${i.buttons}`);
    const j = await play('Message Only', w, h, { shot: `05-message-only-${w}x${h}.png` });
    ok(`4 Message only at ${w}x${h}`, j.card === 1 && !j.photo && j.text.includes('cinema voucher') && !/still being wrapped/.test(j.text) && j.inside && j.buttons && j.errs.length === 0, `${j.text.slice(0, 90)}; card inside ${j.inside}, buttons ${j.buttons}`);
  }
  fs.writeFileSync(OUT + '/results.json', JSON.stringify(res, null, 1));
  await b.close();
})().catch(e => { console.error(e); fs.writeFileSync(OUT + '/results.json', JSON.stringify(res, null, 1)); process.exit(2); });
