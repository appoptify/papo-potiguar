#!/usr/bin/env node
// =====================================================================
//  Papo Potiguar — przycinanie ciszy w nagraniach MP3 (lokalnie, ffmpeg, 0 kredytów)
//
//  eleven_v3 dokleja czasem 1–3 s ciszy (i cichy oddech/szum po niej).
//  Skrypt usuwa ciszę na początku i na końcu oraz ciche końcówki po długiej
//  ciszy. Środka nagrania NIE rusza: końcówkę po pauzie tnie tylko wtedy,
//  gdy wszystko za nią jest ciche (szczyt < -25 dB), więc słowa nie wypadną.
//
//  Użycie:
//    node scripts/trim-silence.mjs public/audio/w --dry-run   # tylko raport
//    node scripts/trim-silence.mjs public/audio/w             # przytnij
//  Pliki, w których do wycięcia jest < 0,3 s, zostają bez zmian (bez ponownego kodowania).
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const DRY = args.includes('--dry-run');
const dirs = args.filter((a) => !a.startsWith('--'));
if (!dirs.length) { console.error('Podaj katalog, np. public/audio/w'); process.exit(1); }

const NOISE = '-40dB';      // próg ciszy
const MIN_SIL = 0.15;       // najkrótsza wykrywana cisza [s]
const LONG_SIL = 0.6;       // pauza, po której końcówka może być tylko szumem [s]
const TAIL_MAX_DB = -25;    // końcówka cichsza niż to = oddech/szum, nie mowa
const PAD_START = 0.05, PAD_END = 0.15, MIN_GAIN = 0.3;

const ff = (a) => execFileSync('ffmpeg', ['-hide_banner', '-nostdin', ...a], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
const ffErr = (a) => { try { ff(a); return ''; } catch (e) { return String(e.stderr || ''); } };
const probe = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }));
// ffmpeg pisze analizę (silencedetect, volumedetect) na stderr
const stderrOf = (a) => spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...a], { encoding: 'utf8' }).stderr || '';

function silences(f) {
  const out = stderrOf(['-i', f, '-af', `silencedetect=noise=${NOISE}:d=${MIN_SIL}`, '-f', 'null', '-']);
  const res = []; let cur = null;
  for (const m of out.matchAll(/silence_(start|end): ([0-9.]+)/g)) {
    if (m[1] === 'start') cur = { s: parseFloat(m[2]), e: null };
    else if (cur) { cur.e = parseFloat(m[2]); res.push(cur); cur = null; }
  }
  if (cur) res.push(cur); // cisza do końca pliku
  return res;
}
function maxDb(f, from) {
  const out = stderrOf(['-ss', String(from), '-i', f, '-af', 'volumedetect', '-f', 'null', '-']);
  const m = out.match(/max_volume: (-?[0-9.]+) dB/);
  return m ? parseFloat(m[1]) : -99;
}

let files = 0, changed = 0, saved = 0;
for (const dir of dirs) {
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.mp3')).sort()) {
    const f = path.join(dir, name);
    files++;
    const dur = probe(f);
    const sil = silences(f).map((x) => ({ s: x.s, e: x.e ?? dur }));
    let start = 0, end = dur;
    if (sil.length && sil[0].s <= 0.02) start = Math.max(0, sil[0].e - PAD_START);
    for (const x of sil) {
      if (x.s <= start + 0.02) continue;
      const len = x.e - x.s;
      if (x.e >= dur - 0.02 && len >= MIN_SIL) { end = Math.min(dur, x.s + PAD_END); break; }       // cisza do końca
      if (len >= LONG_SIL && maxDb(f, x.e) < TAIL_MAX_DB) { end = Math.min(dur, x.s + PAD_END); break; } // cicha końcówka
    }
    const gain = dur - (end - start);
    if (gain < MIN_GAIN || end - start < 0.2) continue;
    changed++; saved += gain;
    if (DRY) { console.log(`  ${f}  ${dur.toFixed(2)} → ${(end - start).toFixed(2)} s`); continue; }
    const tmp = f + '.tmp.mp3';
    const fade = Math.max(0, end - start - 0.04).toFixed(3);
    const err = ffErr(['-y', '-ss', start.toFixed(3), '-to', end.toFixed(3), '-i', f, '-map_metadata', '-1',
      '-af', `afade=t=out:st=${fade}:d=0.04`, '-c:a', 'libmp3lame', '-b:a', '64k', '-ar', '44100', '-ac', '1', tmp]);
    if (err || !fs.existsSync(tmp) || fs.statSync(tmp).size === 0) { console.error(`✗ ${f}: ${err.slice(-200)}`); try { fs.unlinkSync(tmp); } catch {} process.exit(1); }
    fs.renameSync(tmp, f);
  }
}
console.log(`${DRY ? 'Do przycięcia' : 'Przycięte'}: ${changed} z ${files} plików, mniej o ${saved.toFixed(1)} s ciszy.`);
