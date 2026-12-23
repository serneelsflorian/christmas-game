// Visual upgrade harness (plan section 6). Same frames for any build, SVG or rendered scenes.
// node --experimental-strip-types vscene.cjs OUT   Env: BASE, REPO, DATA_DIR, RESTART, SCENES, MODES, SIZES (390x844,..), QUERY (e.g. ?look), WHAT (shots,size,blind), CONTROL=1
const { chromium, devices } = require('playwright'); const fs = require('fs'); const { execSync } = require('child_process');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const { REPO, DATA_DIR, BASE, RESTART } = process.env; const QUERY = process.env.QUERY || '';
const list = (k, d) => (process.env[k] || d).split(',').filter(Boolean);
const WHO = { 'living-room': { normal: 'Carl', easy: 'Bert' }, kitchen: { normal: 'Koen', easy: 'Kat' }, attic: { normal: 'Abe', easy: 'Amy' }, porch: { normal: 'Pim', easy: 'Pol' }, bedroom: { normal: 'Ben', easy: 'Bo' }, office: { normal: 'Oli', easy: 'Ola' } };
const tpath = s => REPO + (s === 'living-room' ? '/design/targets.json' : `/design/scenes/${s}/targets.json`);
const sleep = ms => new Promise(r => setTimeout(r, ms)); const cen = b => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const tok = n => JSON.parse(fs.readFileSync(DATA_DIR + '/recipients.json', 'utf8')).recipients.find(r => r.name === n).token;
const RF = OUT + `/results${process.env.SHARD || ''}.json`; const results = {}; const save = () => fs.writeFileSync(RF, JSON.stringify(results, null, 1));
let pages = 0;
(async () => {
  const R = await import(REPO + '/src/rules.ts'); const b = await chromium.launch({ args: ['--host-resolver-rules=MAP *.scaffoldes.be 127.0.0.1'] });
  async function open(scene, mode, w, h) {
    if (RESTART && ++pages > 8) { execSync(RESTART); pages = 1; }
    const T = JSON.parse(fs.readFileSync(tpath(scene), 'utf8')); const DEF = Object.fromEntries(T.items.map(i => [i.id, i])); const OCC = R.frontOccluders(T);
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: h }, reducedMotion: 'reduce', extraHTTPHeaders: { 'CF-Connecting-IP': [10, 0, 0, 0].map(x => x || 1 + Math.floor(Math.random() * 250)).join('.') } }); /* own rate-limit bucket per page, so shards need no server restart */ const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => { for (const k of ['tidy-normal', 'tidy-easy', 'jigsaw-normal', 'jigsaw-easy']) localStorage.setItem('cg-guide:' + k, 'seen'); localStorage.setItem('cg-music', 'off'); });
    const cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable'); const net = {}; 
    cdp.on('Network.responseReceived', e => { net[e.requestId] = { url: e.response.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 120), type: e.response.mimeType, status: e.response.status, bytes: 0, t: e.timestamp }; });
    cdp.on('Network.loadingFinished', e => { if (net[e.requestId]) net[e.requestId].bytes = e.encodedDataLength; });
    const touch = (t, x, y) => cdp.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const tap = async s => { const q = await p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); await touch('touchStart', q.x, q.y); await sleep(40); await touch('touchEnd'); };
    const view = () => p.evaluate(() => { const r = document.getElementById('app').getBoundingClientRect(); const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(document.querySelectorAll('.stage')[1].style.transform); return { left: r.left + +m[1], top: r.top + +m[2], scale: +m[3] }; });
    const items = () => p.evaluate(() => [...document.querySelectorAll('.stage .item')].map(e => { const cs = getComputedStyle(e); const [x, y] = cs.translate.split(' ').map(parseFloat); return { id: e.dataset.id, state: e.dataset.state, x, y, rot: cs.rotate === 'none' ? 0 : parseFloat(cs.rotate), back: !!e.closest('.items--back') }; }));
    const scr = (v, q) => ({ x: v.left + q.x * v.scale, y: v.top + q.y * v.scale });
    async function place(id) { const d = DEF[id]; const to = d.decoy ? cen(T.basket) : cen(d.target);
      for (let n = 0; n < 3; n++) { const v = await view(), its = await items(), me = its.find(i => i.id === id); if (me.state === 'placed') return true;
        const c = [...its.filter(i => i.back), ...its.filter(i => !i.back)].filter(i => ['loose', 'locked', 'moving'].includes(i.state)).map(i => ({ id: i.id, cx: i.x, cy: i.y, width: DEF[i.id].width, height: DEF[i.id].height, rotation: i.rot, back: i.back }));
        const r = me.rot * Math.PI / 180; let g = scr(v, me);
        for (const [fx, fy] of [[0, 0], [.25, 0], [-.25, 0], [0, .25], [0, -.25], [.3, .3], [-.3, -.3], [.3, -.3], [-.3, .3], [.4, 0], [-.4, 0], [0, .4], [0, -.4]]) { const lx = fx * d.width, ly = fy * d.height; const q = { x: me.x + lx * Math.cos(r) - ly * Math.sin(r), y: me.y + lx * Math.sin(r) + ly * Math.cos(r) }; if (R.pickAt(q, c, 44 / v.scale, OCC) === id) { g = scr(v, q); break; } }
        const t = scr(v, to); t.y += 24; await touch('touchStart', g.x, g.y); await sleep(160); for (let s = 1; s <= 8; s++) { await touch('touchMove', g.x + (t.x - g.x) * s / 8, g.y + (t.y - g.y) * s / 8); await sleep(16); } await touch('touchEnd'); await sleep(d.locked ? 1200 : 420); }
      return (await items()).find(i => i.id === id).state === 'placed'; }
    const shot = async n => { await p.screenshot({ path: `${OUT}/${n}.png`, animations: 'disabled', caret: 'hide' }); };
    await p.goto(BASE + '/play/' + QUERY + '#' + tok(WHO[scene][mode])); await p.waitForSelector('text=Start tidying');
    return { T, DEF, p, ctx, errs, net, tap, items, place, shot, view };
  }
  const WHAT = list('WHAT', 'shots,size');
  for (const scene of list('SCENES', Object.keys(WHO).join())) for (const mode of list('MODES', 'normal,easy')) for (const [i, sz] of list('SIZES', '390x844,360x740,390x664').entries()) {
    const [w, h] = sz.split('x').map(Number); const S = await open(scene, mode, w, h); const key = `${scene}-${mode}-${sz}`; const r = results[key] = {};
    await sleep(600);
    if (WHAT.includes('shots')) await S.shot(`${key}-0card`);
    await S.tap('text=Start tidying'); await sleep(5200); // start rings are gone after 4 s
    if (WHAT.includes('size')) { const n = Object.values(S.net); r.totalKB = Math.round(n.reduce((a, x) => a + x.bytes, 0) / 1024); r.imageKB = Math.round(n.filter(x => /^image\//.test(x.type)).reduce((a, x) => a + x.bytes, 0) / 1024); r.requests = n.length; r.failed = n.filter(x => x.status >= 400).map(x => x.url); r.files = n.map(x => `${Math.round(x.bytes / 1024)} KB ${x.type} ${x.url}`); }
    if (process.env.CONTROL) await S.p.addStyleTag({ content: '.stage .item .art{transform:translateX(0.5px)}' });
    if (WHAT.includes('shots')) await S.shot(`${key}-1off`);
    const ids = (await S.items()).map(x => x.id); const order = ids.filter(x => !S.DEF[x].locked).concat(ids.filter(x => S.DEF[x].locked)); const half = Math.ceil((order.length - 1) / 2); const failed = [];
    const blind = async pose => { const st = await S.p.addStyleTag({ content: '*{visibility:hidden !important} html,body{visibility:visible !important;background:#d8d8d8 !important} .vb,.vb *{visibility:visible !important;opacity:1}' });
      for (const id of ids) { const bx = await S.p.evaluate(id => { document.querySelectorAll('.vb').forEach(e => e.classList.remove('vb')); const a = document.querySelector(`.stage .item[data-id="${id}"] .art`); a.classList.add('vb'); const r = a.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }, id);
        const m = 6, x = Math.max(0, bx.x - m), y = Math.max(0, bx.y - m); await S.p.screenshot({ path: `${OUT}/blind-${scene}-${pose}-${id}.png`, animations: 'disabled', clip: { x, y, width: Math.min(w, bx.x + bx.width + m) - x, height: Math.min(h, bx.y + bx.height + m) - y } }); }
      await st.evaluate(e => e.remove()); await S.p.evaluate(() => document.querySelectorAll('.vb').forEach(e => e.classList.remove('vb'))); };
    if (WHAT.includes('blind') && mode === 'normal' && i === 0) await blind('loose');
    if (WHAT.includes('shots') || WHAT.includes('blind')) for (const [k, id] of order.entries()) { if (!await S.place(id)) failed.push(id); if (k + 1 === half && WHAT.includes('shots')) { await sleep(3500); await S.shot(`${key}-2half`); } }
    if (WHAT.includes('blind') && mode === 'normal' && i === 0) await blind('placed');
    if (WHAT.includes('shots')) { await sleep(3500); await S.shot(`${key}-3on`); }
    r.notPlaced = failed; r.errors = S.errs; console.log(key, JSON.stringify({ ...r, files: undefined })); save(); await S.ctx.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
