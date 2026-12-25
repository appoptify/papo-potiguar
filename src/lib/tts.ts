/** Synteza mowy (głosy systemowe iOS/macOS). */
export type Lang = 'pl-PL' | 'en-US' | 'pt-BR';

let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null;
let voicesCache: SpeechSynthesisVoice[] | null = null;

export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!('speechSynthesis' in window)) return Promise.resolve([]);
  if (!voicesReady) {
    voicesReady = new Promise((resolve) => {
      const v = speechSynthesis.getVoices();
      if (v.length) { voicesCache = v; return resolve(v); }
      const done = () => { voicesCache = speechSynthesis.getVoices(); resolve(voicesCache); };
      speechSynthesis.addEventListener('voiceschanged', done, { once: true });
      setTimeout(done, 1500);
    });
  }
  return voicesReady;
}

const QUALITY = /(premium|enhanced|rozszerzon|siri|neural|natural)/i;
const PREFERRED: Record<Lang, RegExp> = {
  'pl-PL': /(zosia|ewa|krzysztof)/i,
  'en-US': /(samantha|ava|allison|alex|evan)/i,
  'pt-BR': /(luciana|felipe|fernanda)/i,
};

export async function pickVoice(lang: Lang): Promise<SpeechSynthesisVoice | undefined> {
  return chooseVoice(await loadVoices(), lang);
}

function chooseVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | undefined {
  const base = lang.slice(0, 2);
  const exact = voices.filter((v) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase());
  const pool = exact.length ? exact : voices.filter((v) => v.lang.toLowerCase().startsWith(base));
  if (!pool.length) return undefined;
  return (
    pool.find((v) => QUALITY.test(v.name) && PREFERRED[lang].test(v.name)) ||
    pool.find((v) => QUALITY.test(v.name)) ||
    pool.find((v) => PREFERRED[lang].test(v.name)) ||
    pool.find((v) => v.localService) ||
    pool[0]
  );
}

export interface SpeakOpts { rate?: number; pitch?: number }

/** Mówi tekst; resolve po zakończeniu. Bezpiecznik czasu — iOS czasem nie wysyła onend. */
export async function speak(text: string, lang: Lang, opts: SpeakOpts = {}): Promise<void> {
  if (!('speechSynthesis' in window) || !text.trim()) return;
  // Głosy z pamięci: bez czekania mowa rusza jeszcze w geście stuknięcia (iOS).
  const voice = voicesCache?.length ? chooseVoice(voicesCache, lang) : await pickVoice(lang);
  // iOS potrafi „zawiesić” kolejkę (speaking/pending bez końca) — wtedy nowa wypowiedź milczy.
  if (speechSynthesis.paused) speechSynthesis.resume();
  if (speechSynthesis.speaking || speechSynthesis.pending) {
    speechSynthesis.cancel();
    await new Promise((r) => setTimeout(r, 80)); // iOS gubi wypowiedź podaną tuż po cancel()
  }
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    if (voice) u.voice = voice;
    u.rate = opts.rate ?? 1;
    u.pitch = opts.pitch ?? 1;
    let done = false;
    const finish = () => { if (!done) { done = true; clearTimeout(t); resolve(); } };
    const t = setTimeout(finish, 2500 + text.length * 120 / (u.rate || 1));
    u.onend = finish;
    u.onerror = finish;
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking() { if ('speechSynthesis' in window) speechSynthesis.cancel(); }

/** Odblokowanie syntezy w obsłudze stuknięcia (iOS). */
export function unlockSpeech() {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  speechSynthesis.speak(u);
}
