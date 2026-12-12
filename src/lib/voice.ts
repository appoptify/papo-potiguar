/** Lektor: PT z nagrań (gdy są) albo tymczasowo głosem systemowym; PL/EN głosem systemowym. */
import { playFile, hasRecordings } from './audio';
import { speak } from './tts';
import { getSettings } from './store';
import { loadPhrases } from './data';

let recs: boolean | null = null;
export async function recordingsReady(): Promise<boolean> {
  if (recs === null) recs = await hasRecordings();
  return recs;
}

/** Tekst do czytania: bez nawiasów, „a / b” → „a, b”, bez wielokropków. */
export function spoken(text: string): string {
  return text.replace(/\s*\([^)]*\)/g, '').replace(/\s+\/\s+/g, ', ').replace(/[…_]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Klucz do wyszukania nagranego zwrotu po tekście (bez wielkości liter i interpunkcji). */
export const phraseKey = (t: string) => spoken(t).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();

let phraseMap: Promise<Map<string, string>> | null = null;
async function phraseAudio(text: string): Promise<string | undefined> {
  if (!phraseMap) phraseMap = loadPhrases().then((ps) => new Map(ps.map((p) => [phraseKey(p.pt), p.audio])));
  try { return (await phraseMap).get(phraseKey(text)); } catch { return undefined; }
}

/** Mówi tekst PT; jeśli jest nagranie (podane albo zwrot apki z phrases.json) — odtwarza MP3. */
export async function sayPt(text: string, audio?: string, opts: { pitch?: number } = {}): Promise<void> {
  if (await recordingsReady()) {
    const file = audio || (await phraseAudio(text));
    if (file && (await playFile(file))) return;
  }
  await speak(spoken(text), 'pt-BR', { rate: safe(() => getSettings().ptRate, 0.9), pitch: opts.pitch });
}

/** Wolna wymowa (słówko audio/ws, zdanie audio/es; tempo 0,8), a bez nagrania — głos systemowy wolniej. */
export async function sayPtSlow(text: string, slowAudio?: string): Promise<void> {
  if (slowAudio && (await recordingsReady()) && (await playFile(slowAudio))) return;
  await speak(spoken(text), 'pt-BR', { rate: Math.max(0.5, safe(() => getSettings().ptRate, 0.9) * 0.7) });
}

export const sayPl = (text: string) => speak(spoken(text), 'pl-PL', { rate: safe(() => getSettings().ttsRate, 1) });
export const sayEn = (text: string) => speak(spoken(text), 'en-US', { rate: safe(() => getSettings().ttsRate, 1) });

function safe<T>(f: () => T, d: T): T { try { return f(); } catch { return d; } }
