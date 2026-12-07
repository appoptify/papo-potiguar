#!/usr/bin/env node
// Jednorazowo: łączy listę ogólną i regionalną w kolejność rank 1–1000 (data/words/master.txt).
// Rank 1–150: co 10. pozycja regionalna; dalej przeplot ~34% (Bresenham).
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL('../data/words/' + f, import.meta.url), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const gen = read('general.txt').map((pt) => ({ pt, region: 'geral' }));
const reg = read('regional.txt').map((l) => { const [pt, r] = l.split('|'); return { pt, region: r === 't' ? 'natal' : 'nordeste' }; });
const out = [];
let gi = 0, ri = 0;
for (let rank = 1; rank <= 150; rank++) out.push(rank % 10 === 0 ? reg[ri++] : gen[gi++]);
const restReg = reg.length - ri, restGen = gen.length - gi, total = restReg + restGen;
let acc = 0;
for (let k = 0; k < total; k++) {
  acc += restReg;
  if (acc >= total && ri < reg.length) { acc -= total; out.push(reg[ri++]); } else if (gi < gen.length) out.push(gen[gi++]); else out.push(reg[ri++]);
}
if (out.length !== 1000) { console.error('Liczba haseł:', out.length, 'gen', gen.length, 'reg', reg.length); process.exit(1); }
fs.writeFileSync(new URL('../data/words/master.txt', import.meta.url), out.map((w, i) => `${i + 1}|${w.pt}|${w.region}`).join('\n') + '\n');
console.log('master.txt: 1000 haseł, regionalne:', out.filter((w) => w.region !== 'geral').length);
