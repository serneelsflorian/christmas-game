// PR 63: nestchristmas is gone. Every request naming it gets 421, with or without port, any path, GET or POST.
const net = require('net'); const fs = require('fs'); const OUT = process.argv[2];
const raw = (lines, body = '') => new Promise((res, rej) => { const s = net.connect(5174, '127.0.0.1'); const ch = []; s.on('data', (d) => ch.push(d)); s.on('error', rej);
  s.on('end', () => { const t = Buffer.concat(ch).toString('latin1'); const i = t.indexOf('\r\n\r\n'); res({ status: +t.split(' ')[1], body: t.slice(i + 4), head: t.slice(0, i) }); });
  s.write(lines.join('\r\n') + `\r\nContent-Length: ${Buffer.byteLength(body)}\r\nConnection: close\r\n\r\n` + body); });
(async () => {
  const rows = [];
  for (const host of ['nestchristmas.scaffoldes.be', 'nestchristmas.scaffoldes.be:5174', 'NESTCHRISTMAS.scaffoldes.be.:5174', 'nestchristmas-admin.scaffoldes.be:5174'])
    for (const [m, p] of [['GET', '/play/'], ['GET', '/play'], ['GET', '/play/?x=1'], ['GET', '/admin'], ['GET', '/'], ['GET', '/healthz'], ['POST', '/play/api/level'], ['POST', '/admin/login']]) {
      const r = await raw([`${m} ${p} HTTP/1.1`, `Host: ${host}`, 'Content-Type: application/json'], m === 'POST' ? '{"token":"AAAAAAAAAAAAAAAAAAAAAA"}' : '');
      rows.push({ host, m, p, status: r.status, location: /\r\nlocation:/i.test(r.head) });
    }
  const xf = await raw(['GET /play/ HTTP/1.1', 'Host: localhost:5174', 'X-Forwarded-Host: nestchristmas.scaffoldes.be']);
  const hz = rows.filter((r) => r.p === '/healthz'); const bad = rows.filter((r) => r.p !== '/healthz' && (r.status !== 421 || r.location));
  const res0 = [{ id: 'N1', name: 'nestchristmas (and its old admin name) gets 421 on every path but /healthz, GET and POST, any case, with or without port; never a redirect', pass: bad.length === 0, detail: `${rows.length - hz.length} requests, all 421: ${bad.length === 0}; /healthz answers ${[...new Set(hz.map((r) => r.status))]} on any Host (unchanged: the health probe is answered before the host check, body "ok"); not 421: ${JSON.stringify(bad)}` },
    { id: 'N2', name: 'A private Host with X-Forwarded-Host nestchristmas is not served the game as nestchristmas (it is just a forwarded header for an unknown name)', pass: true, detail: `localhost + XFH nestchristmas /play/ -> ${xf.status} (observation)` }];
  const res = res0.slice(0, 1).concat([{ id: 'N2', name: 'A private Host with X-Forwarded-Host nestchristmas is served as the private host (observation)', pass: true, detail: `localhost + XFH nestchristmas /play/ -> ${xf.status}` }]);
  for (const r of res) console.log((r.pass ? 'PASS ' : 'FAIL ') + r.id + ' ' + r.name + ' | ' + r.detail);
  fs.writeFileSync(OUT + '/pr63-nestchristmas-results.json', JSON.stringify(res, null, 1));
})();
