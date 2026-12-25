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

/** Czy wspólny <audio> został już odblokowany dotykiem (iOS). Spada na false po odmowie odtwarzania. */
let unlocked = false;

/** Wywołaj w obsłudze stuknięcia (np. „Start”). */
export async function unlockAudio(): Promise<void> {
  const a = el();
  unlocked = true;
  if (finishCurrent && !a.paused && a.currentTime > 0) return; // już gra, więc jest odblokowany — nie ucinaj nagrania
  finishCurrent?.('stopped');
  a.src = assetUrl('sounds/silence.mp3');
  a.volume = 1;
  try { await a.play(); } catch { /* ignoruj */ }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AC) { const ctx = new AC(); await ctx.resume(); ctx.close(); }
  } catch { /* ignoruj */ }
}

/** 'stopped' = przerwane celowo (stopAudio albo następne nagranie) — wtedy nie wolno mówić głosem zastępczym. */
export type PlayResult = 'ended' | 'stopped' | 'failed';
let finishCurrent: ((r: PlayResult) => void) | null = null;

/** Odtwarza plik; resolve po zakończeniu albo przerwaniu (z limitem czasu jako bezpiecznik). */
export function playFile(path: string, maxMs = 15000): Promise<PlayResult> {
  finishCurrent?.('stopped');
  const a = el();
  return new Promise((resolve) => {
    const finish = (r: PlayResult) => {
      if (finishCurrent !== finish) return; // to nagranie już się skończyło — nie ruszaj następnego
      finishCurrent = null;
      clearTimeout(t); a.onended = null; a.onerror = null; resolve(r);
    };
    const t = setTimeout(() => finish('failed'), maxMs);
    finishCurrent = finish;
    a.onended = () => finish('ended');
    a.onerror = () => finish('failed');
    a.src = assetUrl(path);
    a.play().catch((e: DOMException) => {
      // iOS odmówił (brak dotyku) — następny dotyk ekranu odblokuje dźwięk ponownie.
      if (e?.name === 'NotAllowedError') unlocked = false;
      finish('failed');
    });
  });
}

/**
 * Raz na start apki: każdy dotyk ekranu (także przycisk głośnika), gdy dźwięk nie jest jeszcze
 * odblokowany, odblokowuje go od razu — w tym samym geście. Dzięki temu pierwsze stuknięcie
 * w głośnik na fiszce gra, zamiast milczeć (iOS wymaga dotyku przed pierwszym odtworzeniem).
 */
export function installAutoUnlock(onUnlock?: () => void) {
  const handler = () => { if (unlocked) return; unlockAudio(); onUnlock?.(); };
  document.addEventListener('pointerdown', handler, { capture: true, passive: true });
  document.addEventListener('keydown', handler, { capture: true, passive: true });
}

export function stopAudio() { player?.pause(); finishCurrent?.('stopped'); }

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
        // Offline: wystarczy, że cokolwiek jest zapisane; brakujące pliki i tak przejmie głos systemowy.
        try { return (await (await caches.open('papo-audio-v1')).keys()).length > 0; } catch { return false; }
      });
  }
  return recordingsAvailable;
}
