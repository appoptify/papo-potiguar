#!/usr/bin/env node
// Lokalny test dymny: vite preview + Playwright (globalny), odwiedza trasy, zbiera błędy konsoli,
// robi zrzuty do katalogu podanego w --out. Twardy limit czasu 90 s. Nie używać w GitHub Actions.
import { preview } from 'vite';
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('Brak Playwright — pomijam.'); process.exit(0); }

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const out = outIdx >= 0 ? args[outIdx + 1] : null;
const cIdx = args.indexOf('--course');
const courseArg = cIdx >= 0 ? args[cIdx + 1] : null; // --course pl → kurs Mariny
const routes = args.filter((a, i) => !a.startsWith('--') && (outIdx < 0 || i !== outIdx + 1) && (cIdx < 0 || i !== cIdx + 1));
if (out) fs.mkdirSync(out, { recursive: true });

const kill = setTimeout(() => { console.error('Limit czasu 90 s'); process.exit(1); }, 90_000);
const server = await preview({ preview: { port: 4179, strictPort: false } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
if (courseArg) await ctx.addInitScript((c) => localStorage.setItem('papo.course', c), courseArg);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
for (const r of routes.length ? routes : ['']) {
  await page.goto(url + '#/' + r, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const txt = (await page.innerText('body')).slice(0, 300).replace(/\s+/g, ' ');
  console.log(`[${r || 'home'}] ${txt}`);
  if (out) await page.screenshot({ path: `${out}/${(r || 'home').replace(/[^a-z0-9]+/gi, '_')}.png`, fullPage: true });
}
console.log(errors.length ? 'BŁĘDY:\n' + errors.join('\n') : 'Brak błędów konsoli.');
await browser.close();
await new Promise((r) => server.httpServer.close(r));
clearTimeout(kill);
process.exit(errors.length ? 1 : 0);
