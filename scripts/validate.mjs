#!/usr/bin/env node
// Walidacja public/data/words.json i public/data/lessons.json (SPEC 7, SLOWNICTWO-BRIEF).
// Błędy → kod 1. Ostrzeżenia tylko wypisuje. --partial: dopuszcza mniej niż 1000 słówek.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const partial = process.argv.includes('--partial');
const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);

const REQUIRED = ['id', 'rank', 'pt', 'pl', 'en', 'pron_pl', 'kind', 'region', 'topic', 'accept_pt', 'accept_pl', 'accept_en', 'ex_pt', 'ex_pl', 'ex_en', 'ex_pron_pl', 'audio', 'ex_audio'];
const REGIONS = ['geral', 'nordeste', 'natal'];
const KINDS = ['word', 'phrase'];
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
const normPt = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
const wc = (s) => s.split(/\s+/).filter((t) => /\p{L}/u.test(t)).length;

const wordsPath = path.join(ROOT, 'public/data/words.json');
let words = [];
if (!fs.existsSync(wordsPath)) err('Brak public/data/words.json');
else {
  try { words = JSON.parse(fs.readFileSync(wordsPath, 'utf8')); } catch (e) { err('words.json nie jest poprawnym JSON: ' + e.message); }
}

const ids = new Set(), pts = new Map(), meanings = new Map(), ranks = new Set();
for (const w of words) {
  const tag = `${w.id || '?'} „${w.pt || '?'}”`;
  for (const k of REQUIRED) {
    const v = w[k];
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) err(`${tag}: brak pola ${k}`);
  }
  if (ids.has(w.id)) err(`${tag}: zduplikowane id`); ids.add(w.id);
  if (!Number.isInteger(w.rank) || w.rank < 1 || w.rank > 1000) err(`${tag}: rank poza 1–1000`);
  if (ranks.has(w.rank)) err(`${tag}: zduplikowany rank`); ranks.add(w.rank);
  if (w.id !== 'w' + String(w.rank).padStart(4, '0')) err(`${tag}: id nie pasuje do rank`);
  if (!REGIONS.includes(w.region)) err(`${tag}: zły region „${w.region}”`);
  if (!KINDS.includes(w.kind)) err(`${tag}: zły kind „${w.kind}”`);
  const p = normPt(w.pt || '');
  if (pts.has(p)) err(`${tag}: duplikat pt z ${pts.get(p)}`); else pts.set(p, w.id);
  const m = norm(w.pl || '') + '|' + norm(w.en || '');
  if (meanings.has(m)) warn(`${tag}: to samo znaczenie PL+EN co ${meanings.get(m)}`); else meanings.set(m, w.id);
  for (const k of ['pron_pl', 'ex_pron_pl']) {
    if (/[óÓ]/.test(w[k] || '')) err(`${tag}: „ó” w ${k} (Polak przeczyta jako „u”)`);
    if (/dż|czi|cze\b/i.test(w[k] || '') ) warn(`${tag}: ${k} „${w[k]}” — zmiękczenie (Natal: bez „dż/cz”, chyba że opisane w note)`);
  }
  if (w.pron_pl && w.pron_pl.split(/[ /]+/).some((t) => t.includes('-') && !/\p{Lu}/u.test(t))) warn(`${tag}: pron_pl bez akcentu WIELKIMI literami: „${w.pron_pl}”`);
  const n = wc(w.ex_pt || '');
  if (n < 2 || n > 12) err(`${tag}: zdanie ma ${n} słów (oczekiwane 4–9)`);
  else if (n < 3 || n > 10) warn(`${tag}: zdanie ma ${n} słów (oczekiwane 4–9)`);
  if (w.ex_pt && w.accept_pt && !w.accept_pt.some((a) => norm(w.ex_pt).includes(norm(a).split(' ')[0].slice(0, 3)))) warn(`${tag}: zdanie nie zawiera słowa: „${w.ex_pt}”`);
  for (const k of ['accept_pt', 'accept_pl', 'accept_en']) if (w[k] && !Array.isArray(w[k])) err(`${tag}: ${k} nie jest tablicą`);
}

if (words.length) {
  if (!partial && words.length !== 1000) err(`Liczba słówek: ${words.length} (wymagane 1000)`);
  const reg = words.filter((w) => w.region !== 'geral').length / words.length;
  const phr = words.filter((w) => w.kind === 'phrase').length / words.length;
  if (!partial && (reg < 0.27 || reg > 0.33)) err(`Udział nordeste|natal: ${(reg * 100).toFixed(1)}% (oczekiwane ~30%)`);
  if (!partial && (phr < 0.22 || phr > 0.38)) warn(`Udział zwrotów: ${(phr * 100).toFixed(1)}% (oczekiwane 25–35%)`);
  console.log(`words.json: ${words.length} pozycji, regionalne ${(reg * 100).toFixed(1)}%, zwroty ${(phr * 100).toFixed(1)}%`);
}

// ---- lekcje ----
const lessonsPath = path.join(ROOT, 'public/data/lessons.json');
if (fs.existsSync(lessonsPath)) {
  let lessons = [];
  try { lessons = JSON.parse(fs.readFileSync(lessonsPath, 'utf8')); } catch (e) { err('lessons.json nie jest poprawnym JSON: ' + e.message); }
  const lids = new Set();
  for (const l of lessons) {
    const tag = `lekcja ${l.id || '?'}`;
    for (const k of ['id', 'title_pl', 'situation', 'requires_rank', 'lines', 'pattern', 'drill']) if (l[k] === undefined || l[k] === '') err(`${tag}: brak ${k}`);
    if (lids.has(l.id)) err(`${tag}: zduplikowane id`); lids.add(l.id);
    if (!Array.isArray(l.lines) || l.lines.length < 6 || l.lines.length > 10) err(`${tag}: dialog ma ${l.lines?.length} kwestii (6–10)`);
    for (const [i, ln] of (l.lines || []).entries()) for (const k of ['speaker', 'pt', 'pl', 'pron_pl', 'audio']) if (!ln[k]) err(`${tag} kwestia ${i + 1}: brak ${k}`);
    if (!Array.isArray(l.drill) || l.drill.length < 5 || l.drill.length > 8) err(`${tag}: dryl ma ${l.drill?.length} podstawień (5–8)`);
    for (const [i, d] of (l.drill || []).entries()) for (const k of ['pl', 'pt', 'audio']) if (!d[k]) err(`${tag} dryl ${i + 1}: brak ${k}`);
    if (l.requires_rank > 1000 || l.requires_rank < 1) err(`${tag}: requires_rank poza 1–1000`);
  }
  console.log(`lessons.json: ${lessons.length} lekcji`);
  if (lessons.length && (lessons.length < 35 || lessons.length > 90)) warn(`Liczba lekcji ${lessons.length} (oczekiwane 40–80)`);
  const ranks = lessons.map((l) => l.requires_rank);
  if (ranks.some((r, i) => i && r < ranks[i - 1])) err('lessons.json: lekcje muszą być ułożone wg requires_rank (Tryb Auto bierze ostatnią odblokowaną)');
  const paths = lessons.flatMap((l) => [...(l.lines || []).map((x) => x.audio), ...(l.drill || []).map((x) => x.audio)]);
  if (new Set(paths).size !== paths.length) err('lessons.json: zduplikowane ścieżki audio');
}

// ---- zwroty apki (nagrania spoza słówek i lekcji) ----
const phrasesPath = path.join(ROOT, 'public/data/phrases.json');
if (fs.existsSync(phrasesPath)) {
  const phrases = JSON.parse(fs.readFileSync(phrasesPath, 'utf8'));
  const ids = new Set();
  for (const p of phrases) {
    if (!p.id || !p.pt || !p.audio) err(`zwrot ${p.id || '?'}: brak id/pt/audio`);
    if (ids.has(p.id)) err(`zwrot ${p.id}: zduplikowane id`); ids.add(p.id);
    if (/[\/…()_]/.test(p.pt)) warn(`zwrot ${p.id}: znaki „/ … ( ) _” w tekście do nagrania`);
  }
  console.log(`phrases.json: ${phrases.length} zwrotów`);
}

if (warns.length) console.log(`Ostrzeżenia (${warns.length}):\n  ` + warns.slice(0, 60).join('\n  ') + (warns.length > 60 ? `\n  … i ${warns.length - 60} więcej` : ''));
if (errors.length) { console.error(`BŁĘDY (${errors.length}):\n  ` + errors.slice(0, 80).join('\n  ')); process.exit(1); }
console.log('Walidacja OK.');
