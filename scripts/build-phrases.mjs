#!/usr/bin/env node
// =====================================================================
//  Papo Potiguar — lista stałych zwrotów do nagrania (public/data/phrases.json, public/data/pl/phrases.json)
//
//  Zbiera teksty, które apka mówi poza słówkami i lekcjami (osobno dla kursu PT i PL):
//   - wyzwania mówienia (challenges.json: pytanie + przykładowa odpowiedź),
//   - zwroty apki z src/content/app-<kurs>.json (powitania, pochwały, Tryb Auto, rozgrzewka).
//  Nazwa pliku nagrania wynika z tekstu (audio/p/<tekst-bez-akcentów>.mp3), więc
//  dopisanie nowego zwrotu nie zmienia ścieżek już nagranych. Apka szuka nagrania
//  po tekście (src/lib/voice.ts, phraseKey) — ten sam klucz co tutaj.
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Ten sam klucz co phraseKey() w src/lib/voice.ts (spoken() + bez interpunkcji).
const spoken = (t) => t.replace(/\s*\([^)]*\)/g, '').replace(/\s+\/\s+/g, ', ').replace(/[…_]+/g, ' ').replace(/\s+/g, ' ').trim();
export const phraseKey = (t) => spoken(t).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
const slug = (t) => phraseKey(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9 ]/g, '').trim().replace(/ +/g, '-').slice(0, 60);

// Kurs Radka (pt): stare nazwy pól (pt/pl), audio/p/. Kurs Mariny (pl): pola t/n, audio/pl/p/.
const COURSES = [
  { id: 'pt', data: 'public/data', audio: 'audio/p', legacy: true },
  { id: 'pl', data: 'public/data/pl', audio: 'audio/pl/p', legacy: false },
];

for (const c of COURSES) {
  const items = [];
  const add = (t, n, from) => { if (t && t.trim()) items.push({ t: t.trim(), n, from }); };

  // 1. Wyzwania mówienia
  const chPath = path.join(ROOT, c.data, 'challenges.json');
  const challenges = fs.existsSync(chPath) ? JSON.parse(fs.readFileSync(chPath, 'utf8')) : [];
  for (const ch of challenges) { add(ch.t ?? ch.pt, ch.n ?? ch.pl, ch.id); add(ch.example, undefined, ch.id + ':example'); }

  // 2. Zwroty apki (src/content/app-<kurs>.json): powitania, pochwały, „prawie”, pozostałe zwroty
  const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content', `app-${c.id}.json`), 'utf8'));
  for (const s of Object.values(app.say)) add(s, undefined, 'say');
  for (const s of app.praise) add(s, undefined, 'praise');
  for (const s of app.oops) add(s, undefined, 'oops');
  for (const [t, , n] of app.greetings) add(t, n, 'greetings');

  // bez duplikatów (po kluczu), stabilne nazwy plików
  const seen = new Map();
  const out = [];
  for (const it of items) {
    const key = phraseKey(it.t);
    if (seen.has(key)) continue;
    let id = slug(it.t) || 'zwrot';
    if ([...seen.values()].includes(id)) { let n = 2; while ([...seen.values()].includes(`${id}-${n}`)) n++; id = `${id}-${n}`; }
    seen.set(key, id);
    const audio = `${c.audio}/${id}.mp3`;
    out.push(c.legacy ? { id, pt: it.t, ...(it.n ? { pl: it.n } : {}), audio } : { id, t: it.t, ...(it.n ? { n: it.n } : {}), audio });
  }
  if (!fs.existsSync(path.join(ROOT, c.data))) continue;
  const OUT = path.join(ROOT, c.data, 'phrases.json');
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`build-phrases [${c.id}]: ${out.length} zwrotów → ${path.relative(ROOT, OUT)} (${out.reduce((s, p) => s + (p.t ?? p.pt).length, 0)} znaków)`);
}
