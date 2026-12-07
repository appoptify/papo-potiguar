/** Lektor: PT z nagrań (gdy są) albo tymczasowo głosem systemowym; PL/EN głosem systemowym. */
import { playFile, hasRecordings } from './audio';
import { speak } from './tts';
import { getSettings } from './store';

let recs: boolean | null = null;
export async function recordingsReady(): Promise<boolean> {
  if (recs === null) recs = await hasRecordings();
  return recs;
}

/** Mówi tekst PT; jeśli jest nagranie — odtwarza MP3. */
export async function sayPt(text: string, audio?: string): Promise<void> {
  if (audio && (await recordingsReady())) {
    const ok = await playFile(audio);
    if (ok) return;
  }
  await speak(text, 'pt-BR', { rate: safe(() => getSettings().ptRate, 0.9) });
}

export const sayPl = (text: string) => speak(text, 'pl-PL', { rate: safe(() => getSettings().ttsRate, 1) });
export const sayEn = (text: string) => speak(text, 'en-US', { rate: safe(() => getSettings().ttsRate, 1) });

function safe<T>(f: () => T, d: T): T { try { return f(); } catch { return d; } }
