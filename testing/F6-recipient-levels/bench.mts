// Times RecipientStore.findByToken directly: known vs unknown vs malformed (interleaved).
// Usage: node --experimental-strip-types bench.mts <repo> <dataDirWithRecipients>
import { cpSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const [repo, data] = process.argv.slice(2);
const { RecipientStore } = await import(path.join(repo, 'server/store.ts'));
const dir = mkdtempSync(path.join(tmpdir(), 'bench-'));
cpSync(path.join(data, 'recipients.json'), path.join(dir, 'recipients.json'));
const store = new RecipientStore(dir, 'https://nestchristmas.scaffoldes.be/play/');
await store.init();
const j = JSON.parse(readFileSync(path.join(dir, 'recipients.json'), 'utf8'));
const known = (Array.isArray(j) ? j : j.recipients)[0].token;
const cases: Record<string, string> = { known, unknown: 'A'.repeat(22), malformed: 'abc', long: 'x'.repeat(5000) };
const t: Record<string, number[]> = Object.fromEntries(Object.keys(cases).map((k) => [k, []]));
for (let i = 0; i < 2000; i++) for (const [k, v] of Object.entries(cases)) for (let b = 0; b < 1; b++) { const s = process.hrtime.bigint(); for (let r = 0; r < 10; r++) store.findByToken(v); t[k].push(Number(process.hrtime.bigint() - s) / 10); }
const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
console.log(JSON.stringify(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Math.round(med(v)) + ' ns']))));
