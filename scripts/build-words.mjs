#!/usr/bin/env node
// Składa public/data/words.json z plików źródłowych data/words/batch-XX.txt.
// Format linii (pola rozdzielone „|”, listy w polach accept_* rozdzielone „;”):
// rank|pt|pl|en|pron_pl|kind(word/phrase)|region|topic|accept_pt|accept_pl|accept_en|ex_pt|ex_pl|ex_en|ex_pron_pl|note
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'data', 'words');
const OUT = path.join(ROOT, 'public', 'data', 'words.json');
const FIELDS = ['rank', 'pt', 'pl', 'en', 'pron_pl', 'kind', 'region', 'topic', 'accept_pt', 'accept_pl', 'accept_en', 'ex_pt', 'ex_pl', 'ex_en', 'ex_pron_pl', 'note'];

const files = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter((f) => /^batch-\d+\.txt$/.test(f)).sort() : [];
if (!files.length) { console.log('build-words: brak plików batch-XX.txt — pomijam.'); process.exit(0); }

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
    const w = {
      id, rank,
      pt: r.pt, pl: r.pl, en: r.en, pron_pl: r.pron_pl,
      kind: r.kind, region: r.region, topic: r.topic,
      accept_pt: uniq([...split(r.pt), ...list(r.accept_pt)]),
      accept_pl: uniq([...split(r.pl), ...list(r.accept_pl)]),
      accept_en: uniq([...split(r.en), ...list(r.accept_en)]),
      ex_pt: r.ex_pt, ex_pl: r.ex_pl, ex_en: r.ex_en, ex_pron_pl: r.ex_pron_pl,
      audio: `audio/w/${id}.mp3`, ex_audio: `audio/e/${id}.mp3`, slow_audio: `audio/ws/${id}.mp3`, ex_slow_audio: `audio/es/${id}.mp3`,
    };
    if (r.note) w.note = r.note;
    words.push(w);
  });
}
words.sort((a, b) => a.rank - b.rank);
if (errors.length) { console.error('build-words: BŁĘDY formatu:\n' + errors.join('\n')); process.exit(1); }
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(words, null, 1) + '\n');
console.log(`build-words: ${words.length} pozycji → public/data/words.json`);
