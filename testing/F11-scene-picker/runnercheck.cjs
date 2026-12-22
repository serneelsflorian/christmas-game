// Checks the server started from a copy of exactly the files the Dockerfile's runner stage copies.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage();
  await p.goto('http://127.0.0.1:3000/admin'); await p.fill('input[name=password]', 'runner-layout-test-pw-123'); await p.click('button[type=submit]');
  const picker = await p.$$eval('input[name=scene]', es => es.map(e => ({ v: e.value, loaded: e.closest('label').querySelector('img').naturalWidth > 0 })));
  const t = await p.request.get('http://127.0.0.1:3000/admin/scenes/living-room.svg');
  console.log(JSON.stringify({ picker, thumb: t.status(), type: t.headers()['content-type'] }));
  await b.close();
})();
