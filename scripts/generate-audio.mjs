#!/usr/bin/env node
// =====================================================================
//  Papo Potiguar — generowanie nagrań PT z ElevenLabs
//  z TWARDYMI BEZPIECZNIKAMI kosztów i pętli.
//
//  Użycie:
//    node scripts/generate-audio.mjs                 # = --dry-run (nic nie wydaje)
//    node scripts/generate-audio.mjs --dry-run       # policz znaki i koszt
//    node scripts/generate-audio.mjs --sample 10     # 10 próbek do odsłuchu
//    node scripts/generate-audio.mjs --all --confirm # całość (tylko po zgodzie Radka)
//    opcjonalnie: --only words|examples|lessons|drills|phrases|slow|slowex
//    --course pl  → kurs Mariny (polski): public/data/pl/*, audio/pl/*, głos ELEVENLABS_VOICE_ID_PL, język pl
//
//  Bezpieczniki (NIE USUWAĆ, NIE OBCHODZIĆ — decyzja Radka):
//   1. Budżet znaków ELEVENLABS_BUDGET_CHARS (domyślnie 100 000) liczony
//      w trwałym rejestrze budget/elevenlabs-ledger.json (commitowany do repo)
//      przez WSZYSTKIE uruchomienia, także w chmurze. Po przekroczeniu — stop.
//   2. Sprawdzenie kredytów na koncie przed startem (ELEVENLABS_CREDITS_PER_CHAR: 1 domyślnie, min. 0,5).
//   3. Pliki, które już istnieją, nigdy nie są generowane ponownie.
//   4. Maks. 3 próby na nagranie; błędy 400/401/402/403/422 = natychmiastowy stop.
//   5. 5 nieudanych nagrań z rzędu = stop.
//   6. Twardy limit liczby zapytań na uruchomienie i limit czasu 60 min.
//   7. Blokada: tylko jedno uruchomienie naraz.
// =====================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const BUDGET_DIR = path.join(ROOT, '.budget');            // tylko blokada (nie w repo)
const LEDGER = path.join(ROOT, 'budget', 'elevenlabs-ledger.json'); // rejestr W REPO — przetrwa sesje w chmurze
const LOCK = path.join(BUDGET_DIR, 'generate.lock');
const API = process.env.ELEVENLABS_API_BASE || 'https://api.elevenlabs.io'; // nadpisanie tylko do testów

const MAX_RETRIES = 3;
const MAX_CONSECUTIVE_FAILS = 5;
const MAX_RUNTIME_MS = 60 * 60 * 1000;
const CONCURRENCY = 2;
const FATAL_STATUSES = new Set([400, 401, 402, 403, 404, 422]);

// ---------- argumenty ----------
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const val = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
let mode = 'dry';
if (has('--sample')) mode = 'sample';
if (has('--all')) mode = 'all';
if (has('--dry-run')) mode = 'dry';
const SAMPLE_N = Math.max(1, Math.min(30, parseInt(val('--sample') || '10', 10) || 10));
const ONLY = val('--only');
// Kurs: pt (Radek, domyślny) albo pl (Marina). Bezpieczniki i rejestr budżetu są wspólne.
const COURSE = val('--course') === 'pl' ? 'pl' : 'pt';
if (has('--course') && !['pt', 'pl'].includes(val('--course'))) die('--course przyjmuje tylko pt albo pl.');
const DATA = path.join(PUBLIC, 'data', ...(COURSE === 'pl' ? ['pl'] : []));
const AUD = COURSE === 'pl' ? 'audio/pl/' : 'audio/';

if (mode === 'all' && !has('--confirm')) {
  die('Pełne generowanie wymaga flagi --confirm (dopiero po zgodzie Radka). Najpierw --dry-run i --sample 10.');
}

// ---------- .env ----------
function loadEnv() {
  const p = path.join(ROOT, '.env');
  const env = {};
  if (fs.existsSync(p)) {
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return { ...env, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('ELEVENLABS_'))) };
}
const ENV = loadEnv();
const KEY = ENV.ELEVENLABS_API_KEY || '';
const VOICE = (COURSE === 'pl' ? ENV.ELEVENLABS_VOICE_ID_PL : ENV.ELEVENLABS_VOICE_ID) || '';
const MODEL = ENV.ELEVENLABS_MODEL_ID || '';
const LANG = COURSE === 'pl' ? (ENV.ELEVENLABS_LANGUAGE_CODE_PL || 'pl') : (ENV.ELEVENLABS_LANGUAGE_CODE || '');
// Tekst do nagrania: neutralne pole t (kurs pl) albo dawne pt (kurs pt).
const T = (x) => x.t ?? x.pt;
const EX = (w) => w.ex_t ?? w.ex_pt;
// Wolne słówka (audio/ws) w tempie 0,8. eleven_v3 nie obsługuje tempa (speed),
// więc te nagrania idą modelem v2 tym samym głosem (zgoda Radka, DECYZJE 51).
const SLOW_SPEED = 0.8;
const SLOW_MODEL = ENV.ELEVENLABS_SLOW_MODEL_ID || 'eleven_multilingual_v2';
// Jak spoken() w apce: bez nawiasów, „a / b” → „a, b”, bez wielokropków.
const spokenText = (t) => String(t).replace(/\s*\([^)]*\)/g, '').replace(/\s+\/\s+/g, ', ').replace(/[…_]+/g, ' ').replace(/\s+/g, ' ').trim();
const BUDGET = parseInt(ENV.ELEVENLABS_BUDGET_CHARS || '100000', 10);
// Ile kredytów konta kosztuje 1 znak (do sprawdzenia kredytów przed startem). Domyślnie 1 (najostrożniej).
// Konto realnie liczy ok. 0,43–0,47 (DECYZJE 51/53); zgoda Radka: można podać najniżej 0,5.
const CREDITS_PER_CHAR = Math.min(1, Math.max(0.5, parseFloat(ENV.ELEVENLABS_CREDITS_PER_CHAR || '1') || 1));
// Chmura (Claude Code w przeglądarce): klucz dokleja proxy jako „network secret”,
// więc w sesji go nie ma i nie wysyłamy nagłówka sami.
const VIA_PROXY = ENV.ELEVENLABS_KEY_VIA_PROXY === '1';
const authHeaders = () => (KEY ? { 'xi-api-key': KEY } : {});

// ---------- pomocnicze ----------
function die(msg) { console.error(`\n✗ STOP: ${msg}\n`); cleanup(); process.exit(1); }
function readJson(p, fallback) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; } }
function writeJsonAtomic(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, p);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (n) => n.toLocaleString('pl-PL');

// ---------- blokada (jedno uruchomienie naraz) ----------
var lockTaken = false; // var: dostępne też przy wczesnym die()
function takeLock() {
  fs.mkdirSync(BUDGET_DIR, { recursive: true });
  if (fs.existsSync(LOCK)) {
    const pid = parseInt(fs.readFileSync(LOCK, 'utf8'), 10);
    let alive = false;
    try { process.kill(pid, 0); alive = true; } catch {}
    if (alive) die(`Inne generowanie już trwa (PID ${pid}). Nie uruchamiam drugiego.`);
  }
  fs.writeFileSync(LOCK, String(process.pid));
  lockTaken = true;
}
function cleanup() { if (lockTaken) { try { fs.unlinkSync(LOCK); } catch {} lockTaken = false; } }
process.on('SIGINT', () => { console.log('\nPrzerwano. Rejestr zapisany.'); cleanup(); process.exit(130); });
process.on('exit', cleanup);

// ---------- lista zadań ----------
function buildJobs() {
  const jobs = [];
  const add = (kind, text, rel, region, opts = {}) => {
    if (!text || !rel) return;
    if (ONLY && ONLY !== kind) return;
    const out = path.join(PUBLIC, rel.replace(/^\/+/, ''));
    jobs.push({ kind, text: String(text).trim(), out, rel, region, ...opts });
  };
  const words = readJson(path.join(DATA, 'words.json'), []);
  for (const w of words) {
    add('words', T(w), w.audio || `${AUD}w/${w.id}.mp3`, w.region);
    add('examples', EX(w), w.ex_audio || `${AUD}e/${w.id}.mp3`, w.region);
  }
  const lessons = readJson(path.join(DATA, 'lessons.json'), []);
  for (const l of lessons) {
    for (const line of l.lines || []) add('lessons', T(line), line.audio, 'lesson');
    for (const d of l.drill || []) add('drills', T(d), d.audio, 'drill');
  }
  const phrases = readJson(path.join(DATA, 'phrases.json'), []);
  for (const p of phrases) add('phrases', T(p), p.audio, 'phrase');
  // Wolne wersje na końcu kolejki (najmniej pilne, gdyby zadziałał limit czasu).
  const slow = { model: SLOW_MODEL, speed: SLOW_SPEED };
  for (const w of words) add('slow', spokenText(T(w)), w.slow_audio || `${AUD}ws/${w.id}.mp3`, w.region, slow);
  for (const w of words) add('slowex', spokenText(EX(w) || ''), w.ex_slow_audio || `${AUD}es/${w.id}.mp3`, w.region, slow);
  // bez duplikatów ścieżek
  const seen = new Set();
  return jobs.filter((j) => (seen.has(j.out) ? false : seen.add(j.out)));
}
const exists = (j) => { try { return fs.statSync(j.out).size > 0; } catch { return false; } };

function pickSample(pending, n) {
  // mieszanka: słowa, zdania, slang z Natal/Nordeste
  const reg = pending.filter((j) => ['natal', 'nordeste', 'wroclaw', 'potoczny'].includes(j.region));
  const w = pending.filter((j) => j.kind === 'words' && !reg.includes(j));
  const e = pending.filter((j) => j.kind === 'examples');
  const out = [];
  const pools = [w, e, reg];
  let i = 0;
  while (out.length < n && pools.some((p) => p.length)) {
    const p = pools[i++ % pools.length];
    if (p.length) { const j = p.shift(); if (!out.includes(j)) out.push(j); }
  }
  return out;
}

// ---------- API ----------
async function apiGet(p) {
  const r = await fetch(API + p, { headers: authHeaders() });
  return { status: r.status, body: r.ok ? await r.json() : null };
}
async function tts(j) {
  const url = `${API}/v1/text-to-speech/${encodeURIComponent(VOICE)}?output_format=mp3_44100_64`;
  const model = j.model || MODEL;
  const body = { text: j.text, model_id: model, voice_settings: { stability: 0.5, similarity_boost: 0.75, ...(j.speed ? { speed: j.speed } : {}) } };
  if (LANG && model === MODEL) body.language_code = LANG; // v2 (wolne słówka) bez language_code
  const r = await fetch(url, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    const err = new Error(`HTTP ${r.status}: ${t.slice(0, 300)}`);
    err.status = r.status;
    err.retryAfter = parseInt(r.headers.get('retry-after') || '0', 10);
    throw err;
  }
  return Buffer.from(await r.arrayBuffer());
}

// ---------- główna część ----------
(async () => {
  const all = buildJobs();
  if (!all.length) die(`Brak treści: ${path.relative(ROOT, DATA)}/words.json / lessons.json są puste lub nie istnieją.`);
  const pending = all.filter((j) => !exists(j));
  let jobs = mode === 'sample' ? pickSample([...pending], SAMPLE_N) : pending;

  const ledger = readJson(LEDGER, { used_chars: 0, requests: 0, failures: 0, runs: [] });
  const need = jobs.reduce((s, j) => s + j.text.length, 0);
  const allNeed = pending.reduce((s, j) => s + j.text.length, 0);

  console.log(COURSE === 'pl' ? '\n🇵🇱 Papo Polaco (kurs Mariny) — nagrania ElevenLabs' : '\n🇧🇷 Papo Potiguar — nagrania ElevenLabs');
  console.log(`  Kurs / głos / język:  ${COURSE} / ${VOICE || '(brak głosu)'} / ${LANG || '-'}`);
  console.log(`  Tryb:                 ${mode === 'dry' ? 'DRY-RUN (nic nie wydaję)' : mode === 'sample' ? `próbki (${jobs.length})` : 'PEŁNE'}`);
  console.log(`  Nagrań w sumie:       ${fmt(all.length)}  (gotowe: ${fmt(all.length - pending.length)}, do zrobienia: ${fmt(pending.length)})`);
  console.log(`  Znaki do zrobienia:   ${fmt(allNeed)}  (w tym uruchomieniu: ${fmt(need)})`);
  console.log(`  Budżet projektu:      ${fmt(BUDGET)} znaków, zużyte dotąd: ${fmt(ledger.used_chars)}, zostaje: ${fmt(BUDGET - ledger.used_chars)}`);
  const byKind = {};
  for (const j of pending) byKind[j.kind] = (byKind[j.kind] || 0) + j.text.length;
  for (const [k, v] of Object.entries(byKind)) console.log(`    - ${k.padEnd(9)} ${fmt(v)} znaków`);
  if (byKind.slow || byKind.slowex) console.log(`  Wolne słówka:         model ${SLOW_MODEL}, tempo ${SLOW_SPEED}`);

  if (ledger.used_chars + allNeed > BUDGET) {
    console.log(`\n  ! Całość (${fmt(ledger.used_chars + allNeed)}) przekracza budżet ${fmt(BUDGET)}. Pełne generowanie zostanie zablokowane.`);
  }

  if (KEY || VIA_PROXY) {
    try {
      const s = await apiGet('/v1/user/subscription');
      if (s.status === 200) {
        const left = s.body.character_limit - s.body.character_count;
        console.log(`  Konto ElevenLabs:     plan ${s.body.tier}, zostało ${fmt(left)} kredytów`);
        const needCredits = Math.ceil(need * CREDITS_PER_CHAR);
        if (CREDITS_PER_CHAR < 1) console.log(`  Szacunek kredytów:    ${fmt(needCredits)} (${CREDITS_PER_CHAR} kredytu za znak)`);
        if (mode !== 'dry' && needCredits > left) die(`Na koncie zostało ${fmt(left)} kredytów, a potrzeba ok. ${fmt(needCredits)}.`);
      } else {
        console.log(`  Konto ElevenLabs:     nie mogę odczytać (HTTP ${s.status}) — pilnuje tylko budżet projektu i limit klucza.`);
      }
    } catch (e) {
      if (mode !== 'dry') die(`Brak połączenia z ElevenLabs: ${e.message}`);
    }
  }

  if (mode === 'dry') { console.log('\n✓ Dry-run zakończony. Nic nie zostało wydane.\n'); return; }

  if ((!KEY && !VIA_PROXY) || !VOICE || !MODEL) die(`Brakuje klucza (ELEVENLABS_API_KEY albo ELEVENLABS_KEY_VIA_PROXY=1), ${COURSE === 'pl' ? 'ELEVENLABS_VOICE_ID_PL' : 'ELEVENLABS_VOICE_ID'} albo ELEVENLABS_MODEL_ID.`);
  if (ledger.used_chars + need > BUDGET) die(`To uruchomienie przekroczyłoby budżet (${fmt(ledger.used_chars + need)} > ${fmt(BUDGET)}).`);
  if (!jobs.length) { console.log('\n✓ Wszystko już wygenerowane.\n'); return; }

  takeLock();
  const started = Date.now();
  const maxRequests = jobs.length * MAX_RETRIES + 10;
  let requests = 0, done = 0, consecutiveFails = 0, stopReason = '';
  const run = { at: new Date().toISOString(), mode, planned_chars: need, used_chars: 0, ok: 0, failed: 0 };
  const save = () => { ledger.runs = [...(ledger.runs || []).slice(-49), run]; writeJsonAtomic(LEDGER, ledger); };

  const queue = [...jobs];
  async function worker() {
    while (queue.length && !stopReason) {
      const j = queue.shift();
      if (exists(j)) continue;
      if (Date.now() - started > MAX_RUNTIME_MS) { stopReason = 'przekroczony limit czasu 60 min'; break; }
      if (ledger.used_chars + j.text.length > BUDGET) { stopReason = 'osiągnięty budżet znaków'; break; }
      let attempt = 0, okFlag = false;
      while (attempt < MAX_RETRIES && !stopReason) {
        attempt++;
        if (++requests > maxRequests) { stopReason = 'przekroczony limit zapytań (możliwa pętla)'; break; }
        try {
          const audio = await tts(j);
          fs.mkdirSync(path.dirname(j.out), { recursive: true });
          fs.writeFileSync(j.out, audio);
          ledger.used_chars += j.text.length; ledger.requests++;
          run.used_chars += j.text.length; run.ok++;
          save();
          okFlag = true; consecutiveFails = 0; done++;
          console.log(`  ✓ ${String(done).padStart(4)}/${jobs.length}  ${j.rel}  „${j.text.slice(0, 50)}”`);
          break;
        } catch (e) {
          ledger.requests++; ledger.failures++;
          if (e.status && FATAL_STATUSES.has(e.status)) { stopReason = `błąd krytyczny ${e.message}`; break; }
          const wait = Math.min(30, e.retryAfter || 2 ** attempt) * 1000;
          console.log(`  ! ${j.rel} próba ${attempt}/${MAX_RETRIES}: ${e.message} — czekam ${wait / 1000}s`);
          await sleep(wait);
        }
      }
      if (!okFlag && !stopReason) {
        run.failed++; consecutiveFails++;
        if (consecutiveFails >= MAX_CONSECUTIVE_FAILS) stopReason = `${MAX_CONSECUTIVE_FAILS} nieudanych nagrań z rzędu`;
      }
      save();
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  save();
  cleanup();

  console.log(`\nWygenerowano: ${done}, nieudane: ${run.failed}, zużyte w tym uruchomieniu: ${fmt(run.used_chars)} znaków.`);
  console.log(`Budżet projektu: zużyte ${fmt(ledger.used_chars)} / ${fmt(BUDGET)}.`);
  if (stopReason) die(stopReason);
  console.log('→ Zacommituj nagrania RAZEM z budget/elevenlabs-ledger.json (rejestr budżetu musi trafić do repo).');
  if (mode === 'sample') console.log('\n→ Odsłuchaj próbki w public/audio/ i zdecyduj, czy głos jest OK, zanim pójdzie całość.\n');
})().catch((e) => die(e.stack || e.message));
