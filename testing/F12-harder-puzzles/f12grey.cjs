const { chromium } = require('playwright'); const fs = require('fs');
const [,, REPO, DATA, OUT] = process.argv;
const T = JSON.parse(fs.readFileSync(REPO + '/design/targets.json', 'utf8'));
const tok = JSON.parse(fs.readFileSync(DATA + '/recipients.json', 'utf8')); const recs = Array.isArray(tok) ? tok : tok.recipients;
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, reducedMotion: 'reduce' })).newPage();
  await p.goto('http://127.0.0.1:5174/play/#' + recs.find(r => r.name === 'Carl').token); await p.waitForSelector('text=Start tidying');
  await p.click('text=Start tidying'); await p.waitForTimeout(5200);
  await p.addStyleTag({ content: 'html{filter:grayscale(1)}' });
  const v = await p.evaluate(() => { const r = document.getElementById('app').getBoundingClientRect(); const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(document.querySelectorAll('.stage')[1].style.transform); return { l: r.left + +m[1], t: r.top + +m[2], s: +m[3] }; });
  const clip = (x, y, w, h) => ({ x: v.l + x * v.s, y: v.t + y * v.s, width: w * v.s, height: h * v.s });
  const tree = T.items.filter(i => /^bauble/.test(i.id)).map(i => i.target);
  const xs = tree.map(t => t.x), ys = tree.map(t => t.y);
  await p.screenshot({ path: OUT + '/G1-tree-medallions-greyscale.png', clip: clip(Math.min(...xs) - 40, Math.min(...ys) - 60, Math.max(...xs) - Math.min(...xs) + 120, Math.max(...ys) - Math.min(...ys) + 120) });
  for (const id of ['bauble-frost', 'bauble-snow']) { const e = await p.$(`.stage .item[data-id="${id}"] .art`); await e.screenshot({ path: `${OUT}/G2-${id}-loose-greyscale.png` }); }
  console.log(JSON.stringify(T.items.filter(i => /^bauble/.test(i.id)).map(i => [i.id, i.target])));
  await b.close();
})();
