import { course } from './course';
/**
 * Odtwarzanie dźwięku. Na iOS jeden współdzielony element <audio>, odblokowany
 * stuknięciem (unlock), może potem odtwarzać kolejne pliki bez dotyku.
 */
const BASE = import.meta.env.BASE_URL;
let player: HTMLAudioElement | null = null;

function el(): HTMLAudioElement {
  if (!player) {
    player = new Audio();
    player.preload = 'auto';
    player.setAttribute('playsinline', '');
  }
  return player;
}

export const assetUrl = (p: string) => (p.startsWith('http') || p.startsWith('/') ? p : BASE + p);

/** Wywołaj w obsłudze stuknięcia (np. „Start”). */
export async function unlockAudio(): Promise<void> {
  const a = el();
  a.src = assetUrl('sounds/silence.mp3');
  a.volume = 1;
  try { await a.play(); } catch { /* ignoruj */ }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AC) { const ctx = new AC(); await ctx.resume(); ctx.close(); }
  } catch { /* ignoruj */ }
}

/** Odtwarza plik; resolve po zakończeniu (z limitem czasu jako bezpiecznik). */
export function playFile(path: string, maxMs = 15000): Promise<boolean> {
  const a = el();
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return; done = true;
      clearTimeout(t); a.onended = null; a.onerror = null; resolve(ok);
    };
    const t = setTimeout(() => finish(false), maxMs);
    a.onended = () => finish(true);
    a.onerror = () => finish(false);
    a.src = assetUrl(path);
    a.play().catch(() => finish(false));
  });
}

export function stopAudio() { if (player) { player.pause(); player.onended = null; } }

export type Sound = 'bip' | 'ok' | 'err' | 'start';
export const playSound = (s: Sound) => playFile(`sounds/${s}.mp3`, 3000);

/** Sprawdza raz, czy istnieją nagrania lektora (MP3 z ElevenLabs) — po pliku pierwszego słówka kursu. */
let recordingsAvailable: Promise<boolean> | null = null;
export function hasRecordings(): Promise<boolean> {
  if (!recordingsAvailable) {
    const PROBE = course().probe;
    recordingsAvailable = fetch(assetUrl(PROBE), { method: 'HEAD', cache: 'no-cache' })
      .then((r) => r.ok)
      .catch(async () => {
        try { return !!(await caches.match(assetUrl(PROBE))); } catch { return false; }
      });
  }
  return recordingsAvailable;
}
