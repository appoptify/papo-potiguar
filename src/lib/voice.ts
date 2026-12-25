/** Lektor: język nauki z nagrań (gdy są) albo głosem systemowym; język ucznia i EN głosem systemowym. */
import { playFile, hasRecordings } from './audio';
import { speak } from './tts';
import { getSettings } from './store';
import { loadPhrases } from './data';
import { course } from './course';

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
  if (!phraseMap) phraseMap = loadPhrases().then((ps) => new Map(ps.map((p) => [phraseKey(p.t), p.audio])));
  try { return (await phraseMap).get(phraseKey(text)); } catch { return undefined; }
}

/** Zwraca false, gdy nagranie przerwano (następna karta, inny głośnik) — wtedy nie ciągnij dalszych kwestii.
 * Mówi tekst w języku nauki; jeśli jest nagranie (podane albo zwrot apki z phrases.json) — odtwarza MP3. */
export async function sayT(text: string, audio?: string, opts: { pitch?: number } = {}): Promise<boolean> {
  // Gdy wynik sprawdzenia nagrań już jest, play() rusza od razu, jeszcze w geście stuknięcia (iOS).
  if (recs ?? (await recordingsReady())) {
    const file = audio || (await phraseAudio(text));
    const r = file ? await playFile(file) : 'failed';
    if (r !== 'failed') return r === 'ended';
  }
  await speak(spoken(text), course().tgt, { rate: safe(() => getSettings().ptRate, 0.9), pitch: opts.pitch });
  return true;
}

/** Wolna wymowa (nagranie w tempie 0,8), a bez nagrania — głos systemowy wolniej. */
export async function sayTSlow(text: string, slowAudio?: string): Promise<void> {
  if (slowAudio && (recs ?? (await recordingsReady())) && (await playFile(slowAudio)) !== 'failed') return;
  await speak(spoken(text), course().tgt, { rate: Math.max(0.5, safe(() => getSettings().ptRate, 0.9) * 0.7) });
}

/** Mówi w języku ucznia (podpowiedzi, komunikaty Trybu Auto). */
export const sayN = (text: string) => speak(spoken(text), course().nat, { rate: safe(() => getSettings().ttsRate, 1) });
export const sayEn = (text: string) => speak(spoken(text), 'en-US', { rate: safe(() => getSettings().ttsRate, 1) });

function safe<T>(f: () => T, d: T): T { try { return f(); } catch { return d; } }
