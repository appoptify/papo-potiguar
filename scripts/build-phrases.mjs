#!/usr/bin/env node
// =====================================================================
//  Papo Potiguar — lista stałych zwrotów PT do nagrania (public/data/phrases.json)
//
//  Zbiera teksty, które apka mówi poza słówkami i lekcjami:
//   - wyzwania mówienia (public/data/challenges.json: pytanie + przykładowa odpowiedź),
//   - zwroty z kodu: sayPt('…') w src/views, tablice PRAISE / OOPS (Tryb Auto),
//     powitania GREETINGS (Start).
//  Nazwa pliku nagrania wynika z tekstu (audio/p/<tekst-bez-akcentów>.mp3), więc
//  dopisanie nowego zwrotu nie zmienia ścieżek już nagranych. Apka szuka nagrania
//  po tekście (src/lib/voice.ts, phraseKey) — ten sam klucz co tutaj.
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/data/phrases.json');

// Ten sam klucz co phraseKey() w src/lib/voice.ts (spoken() + bez interpunkcji).
const spoken = (t) => t.replace(/\s*\([^)]*\)/g, '').replace(/\s+\/\s+/g, ', ').replace(/[…_]+/g, ' ').replace(/\s+/g, ' ').trim();
export const phraseKey = (t) => spoken(t).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
const slug = (t) => phraseKey(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, '').trim().replace(/ +/g, '-').slice(0, 60);

const items = [];
const add = (pt, pl, from) => { if (pt && pt.trim()) items.push({ pt: pt.trim(), pl, from }); };

// 1. Wyzwania mówienia
const challenges = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/challenges.json'), 'utf8'));
for (const c of challenges) { add(c.pt, c.pl, c.id); add(c.example, undefined, c.id + ':example'); }

// 2. Zwroty z kodu
const strings = (src) => [...src.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'"));
const views = path.join(ROOT, 'src/views');
for (const f of fs.readdirSync(views).filter((n) => n.endsWith('.ts')).sort()) {
  const src = fs.readFileSync(path.join(views, f), 'utf8');
  for (const m of src.matchAll(/sayPt\('((?:[^'\\]|\\.)*)'\)/g)) add(m[1], undefined, f);
  for (const name of ['PRAISE', 'OOPS']) {
    const m = src.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`));
    if (m) for (const s of strings(m[1])) add(s, undefined, `${f}:${name}`);
  }
  const g = src.match(/const GREETINGS[^=]*=\s*\[([\s\S]*?)\n\];/);
  if (g) for (const row of g[1].matchAll(/\[\s*'((?:[^'\\]|\\.)*)',\s*'(?:[^'\\]|\\.)*',\s*'((?:[^'\\]|\\.)*)'\s*\]/g)) add(row[1], row[2], `${f}:GREETINGS`);
}

// bez duplikatów (po kluczu), stabilne nazwy plików
const seen = new Map();
const out = [];
for (const it of items) {
  const key = phraseKey(it.pt);
  if (seen.has(key)) continue;
  let id = slug(it.pt) || 'zwrot';
  if ([...seen.values()].includes(id)) { let n = 2; while ([...seen.values()].includes(`${id}-${n}`)) n++; id = `${id}-${n}`; }
  seen.set(key, id);
  out.push({ id, pt: it.pt, ...(it.pl ? { pl: it.pl } : {}), audio: `audio/p/${id}.mp3` });
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log(`build-phrases: ${out.length} zwrotów → public/data/phrases.json (${out.reduce((s, p) => s + p.pt.length, 0)} znaków)`);
