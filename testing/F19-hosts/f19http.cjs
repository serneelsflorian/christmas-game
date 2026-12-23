// F19 hosts (PR 60): HTTP-level checks against the local server (srv19.sh). Usage: node f19http.cjs OUTDIR [step1|step2]
const net = require('net'); const fs = require('fs'); const path = require('path');
const OUT = process.argv[2]; const STEP = process.argv[3] || 'step1'; fs.mkdirSync(OUT, { recursive: true });
const DATA = process.env.DATA_DIR; const PASS = process.env.ADMIN_PASSWORD;
const P = 5174; const CC = 'christmas-card.scaffoldes.be', SC = 'steven-card.scaffoldes.be', NC = 'nestchristmas.scaffoldes.be', ADM = 'christmas-card-admin.scaffoldes.be';
const PUB = [CC, SC, NC];
const recips = () => JSON.parse(fs.readFileSync(path.join(DATA, 'recipients.json'), 'utf8')).recipients;
const by = (n) => recips().find((r) => r.name === n);
const results = []; const rec = (id, name, pass, detail) => { results.push({ id, name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${name} | ${detail}`); };
function raw(lines, body = '') {
  return new Promise((res, rej) => {
    const s = net.connect(P, '127.0.0.1'); const chunks = [];
    s.on('data', (d) => chunks.push(d)); s.on('error', rej);
    s.on('end', () => { const buf = Buffer.concat(chunks); const i = buf.indexOf('\r\n\r\n'); const head = buf.slice(0, i).toString('latin1').split('\r\n');
      const status = +head[0].split(' ')[1]; const h = {}; for (const l of head.slice(1)) { const k = l.slice(0, l.indexOf(':')).toLowerCase(); h[k] = (h[k] ? h[k] + ', ' : '') + l.slice(l.indexOf(':') + 1).trim(); }
      let b = buf.slice(i + 4); if ((h['transfer-encoding'] || '').includes('chunked')) { const parts = []; let j = 0; while (j < b.length) { const e = b.indexOf('\r\n', j); const n = parseInt(b.slice(j, e).toString(), 16); if (!n) break; parts.push(b.slice(e + 2, e + 2 + n)); j = e + 4 + n; } b = Buffer.concat(parts); }
      res({ status, h, body: b }); });
    s.write(lines.join('\r\n') + `\r\nContent-Length: ${Buffer.byteLength(body)}\r\nConnection: close\r\n\r\n` + body);
  });
}
const req = (method, host, p, headers = {}, body = '') => raw([`${method} ${p} HTTP/1.1`, ...(host == null ? [] : [`Host: ${host}`]), ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`)], body);
const hp = (h) => (h.includes(':') ? h : `${h}:${P}`);
(async () => {
  const anna = by('Anna');
  // ---- G: game on every public name ----
  if (STEP === 'step1') {
    const pages = {}; for (const h of PUB) pages[h] = await req('GET', hp(h), '/play/');
    rec('G1', 'GET /play/ answers 200 with the same game on christmas-card, steven-card and nestchristmas (no 301 yet)', PUB.every((h) => pages[h].status === 200 && pages[h].body.equals(pages[CC].body)) && /<!doctype html>/i.test(pages[CC].body.toString()),
      PUB.map((h) => `${h.split('.')[0]} ${pages[h].status} ${pages[h].body.length}B`).join('; '));
    const asset = /src="(\/play\/assets\/[^"]+\.js)"/.exec(pages[CC].body.toString())[1];
    const as = {}; for (const h of PUB) as[h] = await req('GET', hp(h), asset);
    rec('G2', 'The game script loads on every public name', PUB.every((h) => as[h].status === 200 && as[h].body.equals(as[CC].body)), `${asset}: ` + PUB.map((h) => as[h].status).join('/'));
    const lv = {}; for (const h of PUB) lv[h] = await req('POST', hp(h), '/play/api/level', { Origin: `http://${hp(h)}`, 'Content-Type': 'application/json' }, JSON.stringify({ token: anna.token }));
    const j = PUB.map((h) => { try { return JSON.parse(lv[h].body); } catch { return null; } });
    rec('G3', 'The level API gives the same recipient level for one token on all three names', j.every((x) => x && x.found === true && JSON.stringify(x) === JSON.stringify(j[0])) && j[0].name === 'Anna',
      PUB.map((h, i) => `${h.split('.')[0]} ${lv[h].status} found=${j[i] && j[i].found}`).join('; ') + `; name ${j[0] && j[0].name}, scene ${j[0] && j[0].scene}`);
    const jg = {}; for (const h of PUB) jg[h] = await req('POST', hp(h), '/play/api/jigsaw', { Origin: `http://${hp(h)}`, 'Content-Type': 'application/json' }, JSON.stringify({ token: anna.token }));
    rec('G4', 'The jigsaw photo API gives the same image bytes on all three names', PUB.every((h) => jg[h].status === 200 && jg[h].body.length > 50 && jg[h].body.equals(jg[CC].body)), PUB.map((h) => `${jg[h].status} ${jg[h].h['content-type']} ${jg[h].body.length}B`).join('; '));
    const bad = {}; for (const h of PUB) bad[h] = await req('POST', hp(h), '/play/api/level', { 'Content-Type': 'application/json' }, JSON.stringify({ token: 'AAAAAAAAAAAAAAAAAAAAAA' }));
    rec('G5', 'An unknown token is unknown on every name', PUB.every((h) => /"found":\s*false/.test(bad[h].body)), PUB.map((h) => `${bad[h].status} ${bad[h].body.toString().slice(0, 30)}`).join('; '));
  } else {
    const r1 = await req('GET', hp(NC), '/play/?from=card&x=%20y');
    rec('R1', 'Step 2: nestchristmas /play/ answers 301 to christmas-card, path and query kept', r1.status === 301 && r1.h.location === `http://${CC}:${P}/play/?from=card&x=%20y`, `${r1.status} Location ${r1.h.location}; cache ${r1.h['cache-control']}`);
    const r2 = await req('GET', hp(NC), '/play'); const r3 = await req('GET', hp(NC), '/play/assets/x.js');
    rec('R2', 'Step 2: /play and deeper paths move too; the target is fixed config', r2.status === 301 && r2.h.location === `http://${CC}:${P}/play` && r3.status === 301 && r3.h.location.endsWith('/play/assets/x.js'), `/play -> ${r2.status} ${r2.h.location}; asset -> ${r3.status} ${r3.h.location}`);
    const r4 = await req('GET', hp(NC), '/admin'); const r5 = await req('GET', hp(NC), '/');
    rec('R3', 'Step 2: nestchristmas outside /play is still an empty 404, not a redirect', r4.status === 404 && r4.body.length === 0 && r5.status === 404 && !r4.h.location, `/admin ${r4.status} ${r4.body.length}B; / ${r5.status}`);
    const r6 = await req('GET', hp(CC), '/play/'); const r7 = await req('GET', hp(SC), '/play/');
    rec('R4', 'Step 2: christmas-card and steven-card still serve the game', r6.status === 200 && r7.status === 200 && r6.body.equals(r7.body), `${r6.status}/${r7.status}`);
    const r8 = await req('GET', hp(NC), '/play/', { 'X-Forwarded-Host': 'evil.example' }); const r9 = await req('GET', 'localhost:5174', '/play/', { 'X-Forwarded-Host': NC });
    rec('R5', 'Step 2: no open redirect from forwarded headers', r8.h.location === `http://${CC}:${P}/play/` && (r9.status === 200 || (r9.status === 301 && r9.h.location.startsWith(`http://${CC}:${P}/`))), `XFH evil -> ${r8.status} ${r8.h.location}; localhost+XFH nest -> ${r9.status} ${r9.h.location || ''}`);
    fs.writeFileSync(path.join(OUT, 'f19-http-step2-results.json'), JSON.stringify(results, null, 1)); return;
  }
  // ---- L: public names are /play-only ----
  const paths = ['/', '/admin', '/admin/', '/admin/login', '/admin/sheet', '/admin/cards', `/admin/qr/${anna.id}.svg`, `/admin/recipients/${anna.id}`, '/healthz', '/favicon.ico', '/playground', '/play/../admin', '/%61dmin', '/PLAY/', '//admin'];
  const leaks = []; let n = 0;
  for (const h of PUB) for (const hv of [hp(h), h, h.toUpperCase() + `:${P}`, h + '.:' + P]) for (const p of paths) {
    const r = await req('GET', hv, p); n++; if (!(r.status === 404 && r.body.length === 0) && !(p === '/play/../admin' && r.status === 404)) leaks.push(`${hv}${p} ${r.status} ${r.body.length}B`);
  }
  rec('L1', 'On every public name (any case, trailing dot, with or without port) everything outside /play is an empty 404', leaks.length === 0, `${n} requests; leaks: ${leaks.slice(0, 6).join(', ') || 'none'}`);
  const xf = []; for (const h of PUB) for (const p of ['/admin', '/admin/login', '/']) { const r = await req('GET', 'localhost:5174', p, { 'X-Forwarded-Host': h }); if (r.status !== 404) xf.push(`${h}${p} ${r.status}`); }
  rec('L2', 'A private Host with X-Forwarded-Host naming a public name is locked too', xf.length === 0, xf.join(', ') || '9 of 9 are 404');
  const ok = []; for (const hv of ['localhost:5174', `${ADM}:${P}`]) { const a = await req('GET', hv, '/admin'); const l = await req('GET', hv, '/admin/login'); ok.push(`${hv} /admin ${a.status}->${a.h.location} /admin/login ${l.status}`); }
  rec('L3', 'The private names still serve the admin', ok.every((s) => /\/admin 30\d->\/admin\/login \/admin\/login 200/.test(s)), ok.join('; '));
  const unk = await req('GET', 'evil.example', '/play/');
  rec('L4', 'A host that is not configured is refused', unk.status >= 400 && unk.status < 500, `evil.example /play/ -> ${unk.status}`);
  // ---- P: admin POSTs from public origins ----
  const login = await req('POST', 'localhost:5174', '/admin/login', { Origin: 'http://localhost:5174', 'Content-Type': 'application/x-www-form-urlencoded' }, `password=${encodeURIComponent(PASS)}`);
  const cookie = String(login.h['set-cookie']).split(';')[0];
  const csrf = /name="csrf" value="([^"]+)"/.exec((await req('GET', 'localhost:5174', '/admin', { Cookie: cookie })).body.toString())[1];
  const before = fs.readFileSync(path.join(DATA, 'recipients.json'), 'utf8');
  const form = (extra) => new URLSearchParams({ csrf, greeting: 'hacked', difficulty: 'easy', message: 'x', from: 'x', cardHost: 'steven-card', ...extra }).toString();
  const out = [];
  for (const h of PUB) {
    for (const origin of [`https://${h}`, `http://${hp(h)}`]) {
      const a = await req('POST', 'localhost:5174', `/admin/recipients/${anna.id}`, { Origin: origin, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, form());
      const b = await req('POST', 'localhost:5174', '/admin/recipients', { Origin: origin, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, new URLSearchParams({ csrf, name: 'Mallory' }).toString());
      const c = await req('POST', 'localhost:5174', '/admin/login', { Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded' }, `password=${encodeURIComponent(PASS)}`);
      out.push(`${origin}: save ${a.status}, add ${b.status}, login ${c.status}`);
    }
    const d = await req('POST', hp(h), `/admin/recipients/${anna.id}`, { Origin: `https://${h}`, Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, form());
    const e = await req('POST', hp(h), '/admin/login', { Origin: `http://localhost:5174`, 'Content-Type': 'application/x-www-form-urlencoded' }, `password=${encodeURIComponent(PASS)}`);
    out.push(`Host ${h}: save ${d.status} ${d.body.length}B, login ${e.status} ${e.body.length}B`);
  }
  const after = fs.readFileSync(path.join(DATA, 'recipients.json'), 'utf8');
  rec('P1', 'Admin POSTs (save, add, login) with a public Origin get 403; on a public Host they get an empty 404; nothing is stored', out.every((s) => /Host/.test(s) ? /save 404 0B, login 404 0B/.test(s) : /save 403, add 403, login 403/.test(s)) && before === after, out.join(' | ') + `; recipients.json unchanged ${before === after}`);
  const ctl = await req('POST', 'localhost:5174', `/admin/recipients/${anna.id}`, { Origin: 'http://localhost:5174', Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, form({ greeting: '', difficulty: by('Anna').difficulty || 'normal', message: by('Anna').message || '', from: by('Anna').from || '', cardHost: 'christmas-card' }));
  rec('P2', 'Control: the same save from the private origin works', ctl.status === 303, `localhost save -> ${ctl.status}`);
  // ---- D: duplicate Host headers ----
  const dup = [];
  for (const [a, b] of [['localhost:5174', 'localhost:5174'], ['localhost:5174', hp(CC)], [hp(CC), 'localhost:5174'], [hp(SC), hp(SC)], [hp(NC), `${ADM}:${P}`]]) for (const p of ['/admin', '/play/', '/healthz']) {
    const r = await raw([`GET ${p} HTTP/1.1`, `Host: ${a}`, `host: ${b}`]); dup.push({ a, b, p, s: r.status, len: r.body.length, conn: r.h.connection });
  }
  const p2 = await raw([`POST /admin/login HTTP/1.1`, `Host: localhost:5174`, `Host: ${hp(CC)}`, 'Origin: http://localhost:5174', 'Content-Type: application/x-www-form-urlencoded'], `password=${encodeURIComponent(PASS)}`);
  rec('D1', 'Two Host headers (same or different, any order, any path, GET or POST) get a bare 400', dup.every((d) => d.s === 400 && d.len === 0) && p2.status === 400 && !p2.h['set-cookie'], dup.map((d) => `${d.a.split('.')[0]}+${d.b.split('.')[0]}${d.p}=${d.s}`).join(', ') + `; POST login ${p2.status}, no cookie ${!p2.h['set-cookie']}; Connection ${dup[0].conn}`);
  const one = await raw([`GET /play/ HTTP/1.1`, `Host: ${hp(CC)}`]);
  rec('D2', 'Control: one Host header is served', one.status === 200, `${one.status}`);
  fs.writeFileSync(path.join(OUT, 'f19-http-results.json'), JSON.stringify(results, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
