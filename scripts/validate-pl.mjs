#!/usr/bin/env node
// Kurs Mariny: walidacja public/data/pl/{words,lessons,challenges,phrases}.json (docs/SLOWNICTWO-BRIEF-PL.md).
// Błędy → kod 1. Ostrzeżenia tylko wypisuje. --partial: dopuszcza mniej niż 1000 słówek. Brak folderu = pomijam.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'public/data/pl');
const partial = process.argv.includes('--partial');
if (!fs.existsSync(path.join(DIR, 'words.json'))) { console.log('validate-pl: brak public/data/pl/words.json — pomijam.'); process.exit(0); }
const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);
const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch (e) { if (fs.existsSync(path.join(DIR, f))) err(`${f}: zły JSON: ${e.message}`); return null; } };

const REQUIRED = ['id', 'rank', 't', 'n', 'en', 'pron', 'kind', 'region', 'topic', 'accept_t', 'accept_n', 'accept_en', 'ex_t', 'ex_n', 'ex_en', 'ex_pron', 'audio', 'ex_audio'];
const REGIONS = ['geral', 'potoczny', 'wroclaw'];
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
const normT = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
const wc = (s) => s.split(/\s+/).filter((t) => /\p{L}/u.test(t)).length;

const words = read('words.json') || [];
const ids = new Set(), ts = new Map(), ranks = new Set();
for (const w of words) {
  const tag = `${w.id || '?'} „${w.t || '?'}”`;
  for (const k of REQUIRED) { const v = w[k]; if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) err(`${tag}: brak pola ${k}`); }
  if (ids.has(w.id)) err(`${tag}: zduplikowane id`); ids.add(w.id);
  if (!Number.isInteger(w.rank) || w.rank < 1 || w.rank > 1000) err(`${tag}: rank poza 1–1000`);
  if (ranks.has(w.rank)) err(`${tag}: zduplikowany rank`); ranks.add(w.rank);
  if (w.id !== 'w' + String(w.rank).padStart(4, '0')) err(`${tag}: id nie pasuje do rank`);
  if (!REGIONS.includes(w.region)) err(`${tag}: zły region „${w.region}”`);
  if (!['word', 'phrase'].includes(w.kind)) err(`${tag}: zły kind „${w.kind}”`);
  const p = normT(w.t || '');
  if (ts.has(p)) err(`${tag}: duplikat z ${ts.get(p)}`); else ts.set(p, w.id);
  for (const k of ['pron', 'ex_pron']) {
    const v = w[k] || '';
    if (/[ąęłńśźżćy]/i.test(v)) warn(`${tag}: polska litera w ${k} „${v}” (zapis dla Brazylijki)`);
    if (/\b\p{L}*[eo]\b/u.test(v.replace(/[éóêẽõÉÓÊẼÕ]/g, '·'))) warn(`${tag}: „e”/„o” bez akcentu w ${k} „${v}” (Brazylijka przeczyta i/u)`);
  }
  if (w.pron && w.pron.split(/[ /]+/).some((t) => t.includes('-') && !/\p{Lu}/u.test(t))) warn(`${tag}: pron bez akcentu WIELKIMI literami: „${w.pron}”`);
  const n = wc(w.ex_t || '');
  if (n < 2 || n > 12) err(`${tag}: zdanie ma ${n} słów (oczekiwane 4–9)`);
  else if (n < 3 || n > 10) warn(`${tag}: zdanie ma ${n} słów (oczekiwane 4–9)`);
  if (/\b(kurw|jeb|pierdol|chuj|spierdal|zajebi)/i.test([w.t, w.ex_t, ...(w.accept_t || [])].join(' '))) err(`${tag}: wulgaryzm`);
}
if (words.length) {
  if (!partial && words.length !== 1000) err(`Liczba słówek: ${words.length} (wymagane 1000)`);
  const reg = words.filter((w) => w.region !== 'geral').length / words.length;
  const phr = words.filter((w) => w.kind === 'phrase').length / words.length;
  if (!partial && (reg < 0.22 || reg > 0.38)) err(`Udział potoczny|wroclaw: ${(reg * 100).toFixed(1)}% (oczekiwane ~30%)`);
  if (!partial && (phr < 0.22 || phr > 0.38)) warn(`Udział zwrotów: ${(phr * 100).toFixed(1)}% (oczekiwane 25–35%)`);
  console.log(`pl/words.json: ${words.length} pozycji, potoczny+wroclaw ${(reg * 100).toFixed(1)}%, zwroty ${(phr * 100).toFixed(1)}%`);
}

const lessons = read('lessons.json');
if (lessons) {
  const lids = new Set();
  for (const l of lessons) {
    const tag = `pl lekcja ${l.id || '?'}`;
    for (const k of ['id', 'title', 'situation', 'requires_rank', 'lines', 'pattern', 'drill']) if (l[k] === undefined || l[k] === '') err(`${tag}: brak ${k}`);
    if (lids.has(l.id)) err(`${tag}: zduplikowane id`); lids.add(l.id);
    if (!Array.isArray(l.lines) || l.lines.length < 6 || l.lines.length > 10) err(`${tag}: dialog ma ${l.lines?.length} kwestii (6–10)`);
    for (const [i, ln] of (l.lines || []).entries()) for (const k of ['speaker', 't', 'n', 'pron', 'audio']) if (!ln[k]) err(`${tag} kwestia ${i + 1}: brak ${k}`);
    if (!Array.isArray(l.drill) || l.drill.length < 5 || l.drill.length > 8) err(`${tag}: dryl ma ${l.drill?.length} podstawień (5–8)`);
    for (const [i, d] of (l.drill || []).entries()) for (const k of ['n', 't', 'audio']) if (!d[k]) err(`${tag} dryl ${i + 1}: brak ${k}`);
    for (const a of [...(l.lines || []), ...(l.drill || [])].map((x) => x.audio)) if (a && !a.startsWith('audio/pl/')) err(`${tag}: ścieżka ${a} poza audio/pl/`);
    if (l.requires_rank > 1000 || l.requires_rank < 1) err(`${tag}: requires_rank poza 1–1000`);
  }
  console.log(`pl/lessons.json: ${lessons.length} lekcji`);
  const rr = lessons.map((l) => l.requires_rank);
  if (rr.some((r, i) => i && r < rr[i - 1])) err('pl/lessons.json: lekcje muszą być ułożone wg requires_rank');
  const paths = lessons.flatMap((l) => [...(l.lines || []).map((x) => x.audio), ...(l.drill || []).map((x) => x.audio)]);
  if (new Set(paths).size !== paths.length) err('pl/lessons.json: zduplikowane ścieżki audio');
}

const ch = read('challenges.json');
if (ch) {
  for (const c of ch) for (const k of ['id', 'requires_rank', 't', 'n', 'pron', 'keywords', 'example']) if (c[k] === undefined || c[k] === '') err(`pl wyzwanie ${c.id || '?'}: brak ${k}`);
  console.log(`pl/challenges.json: ${ch.length} wyzwań`);
}
const ph = read('phrases.json');
if (ph) {
  const pids = new Set();
  for (const p of ph) { if (!p.id || !p.t || !p.audio) err(`pl zwrot ${p.id || '?'}: brak id/t/audio`); if (pids.has(p.id)) err(`pl zwrot ${p.id}: duplikat`); pids.add(p.id); }
  console.log(`pl/phrases.json: ${ph.length} zwrotów`);
}

if (warns.length) console.log(`Ostrzeżenia PL (${warns.length}):\n  ` + warns.slice(0, 60).join('\n  ') + (warns.length > 60 ? `\n  … i ${warns.length - 60} więcej` : ''));
if (errors.length) { console.error(`BŁĘDY PL (${errors.length}):\n  ` + errors.slice(0, 80).join('\n  ')); process.exit(1); }
console.log('Walidacja PL OK.');
