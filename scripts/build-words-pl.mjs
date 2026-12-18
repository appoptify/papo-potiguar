#!/usr/bin/env node
// Kurs Mariny: składa public/data/pl/words.json z data/pl/words/batch-XX.txt (format: docs/SLOWNICTWO-BRIEF-PL.md 5).
// rank|pl|pt|en|pron_pt|kind|region|topic|accept_pl|accept_pt|accept_en|ex_pl|ex_pt|ex_en|ex_pron_pt|note
// Wynik w neutralnych polach apki: t = polski (język nauki), n = portugalski (język ucznia).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'data', 'pl', 'words');
const OUT = path.join(ROOT, 'public', 'data', 'pl', 'words.json');
const FIELDS = ['rank', 'pl', 'pt', 'en', 'pron_pt', 'kind', 'region', 'topic', 'accept_pl', 'accept_pt', 'accept_en', 'ex_pl', 'ex_pt', 'ex_en', 'ex_pron_pt', 'note'];

// Lekcje: data/pl/lessons/part-N.json → public/data/pl/lessons.json (ułożone wg requires_rank).
const LSRC = path.join(ROOT, 'data', 'pl', 'lessons');
const parts = fs.existsSync(LSRC) ? fs.readdirSync(LSRC).filter((f) => /^part-\d+\.json$/.test(f)).sort() : [];
if (parts.length) {
  const lessons = parts.flatMap((f) => JSON.parse(fs.readFileSync(path.join(LSRC, f), 'utf8')));
  lessons.sort((a, b) => a.requires_rank - b.requires_rank || a.id.localeCompare(b.id));
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(path.join(path.dirname(OUT), 'lessons.json'), JSON.stringify(lessons, null, 1) + '\n');
  console.log(`build-words-pl: ${lessons.length} lekcji → public/data/pl/lessons.json`);
}

const files = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter((f) => /^batch-\d+\.txt$/.test(f)).sort() : [];
if (!files.length) { console.log('build-words-pl: brak plików data/pl/words/batch-XX.txt — pomijam.'); process.exit(0); }

const split = (s) => s.split(' / ').map((x) => x.trim()).filter(Boolean);
const list = (s) => (s || '').split(';').map((x) => x.trim()).filter(Boolean);
const uniq = (a) => [...new Set(a)];
const errors = [];
const words = [];

for (const f of files) {
  const lines = fs.readFileSync(path.join(SRC, f), 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (!line.trim() || line.startsWith('#')) return;
    const parts = line.split('|').map((p) => p.trim());
    if (parts.length !== FIELDS.length) { errors.push(`${f}:${i + 1}: ${parts.length} pól zamiast ${FIELDS.length}: ${line.slice(0, 80)}`); return; }
    const r = Object.fromEntries(FIELDS.map((k, j) => [k, parts[j]]));
    const rank = parseInt(r.rank, 10);
    const id = 'w' + String(rank).padStart(4, '0');
    words.push({
      id, rank,
      t: r.pl, n: r.pt, en: r.en, pron: r.pron_pt,
      kind: r.kind, region: r.region, topic: r.topic,
      accept_t: uniq([...split(r.pl), ...list(r.accept_pl)]),
      accept_n: uniq([...split(r.pt), ...list(r.accept_pt)]),
      accept_en: uniq([...split(r.en), ...list(r.accept_en)]),
      ex_t: r.ex_pl, ex_n: r.ex_pt, ex_en: r.ex_en, ex_pron: r.ex_pron_pt,
      ...(r.note ? { note: r.note } : {}),
      audio: `audio/pl/w/${id}.mp3`, ex_audio: `audio/pl/e/${id}.mp3`, slow_audio: `audio/pl/ws/${id}.mp3`, ex_slow_audio: `audio/pl/es/${id}.mp3`,
    });
  });
}
if (errors.length) { console.error('build-words-pl: BŁĘDY\n  ' + errors.join('\n  ')); process.exit(1); }
words.sort((a, b) => a.rank - b.rank);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(words, null, 1) + '\n');
console.log(`build-words-pl: ${words.length} pozycji → public/data/pl/words.json`);
