// F16: capture each scene dimmed (progress 0, 0.5) and lit (1) on a server, frozen motion, for a pixel compare.
const { chromium, devices } = require('playwright'); const fs = require('fs');
const [BASE, OUT, DATA] = process.argv.slice(2);
const recs = JSON.parse(fs.readFileSync(DATA + '/recipients.json', 'utf8')).recipients;
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  for (const [scene, who] of [['living-room', 'Carl'], ['kitchen', 'Koen'], ['attic', 'Abe'], ['porch', 'Pim'], ['bedroom', 'Ben'], ['living-room-easy', 'Dora']]) {
    const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(BASE + '/play/#' + recs.find(r => r.name === who).token); await p.waitForSelector('text=Start tidying');
    await p.click('text=Start tidying'); await sleep(1500);
    for (const pr of [0, 0.5, 1]) {
      await p.evaluate(pr => document.getElementById('app').style.setProperty('--progress', String(pr)), pr); await sleep(1600);
      await p.screenshot({ path: `${OUT}/${scene}-p${pr}.png`, animations: 'disabled', caret: 'hide' });
    }
    await ctx.close();
  }
  await b.close();
})();
