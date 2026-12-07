/** Rozpoznawanie mowy (Web Speech API, webkitSpeechRecognition). */
import { modeKey } from './env';

export type SttLang = 'pt-BR' | 'pl-PL' | 'en-US';

export interface SttResult {
  /** Najlepsza transkrypcja ('' gdy cisza). */
  text: string;
  /** Wszystkie warianty (alternatywy, także wyniki pośrednie). */
  alternatives: string[];
  /** Kod błędu Web Speech API, np. 'not-allowed', 'service-not-allowed', 'no-speech'. */
  error?: string;
  /** Czy usłyszano jakikolwiek dźwięk/mowę. */
  heardSpeech: boolean;
  /** Czy usługa w ogóle wystartowała (onstart/onaudiostart). */
  started: boolean;
}

export interface ListenOpts {
  /** Okno na rozpoczęcie odpowiedzi (ms). */
  timeoutMs?: number;
  /** Łączne okno po wykryciu mowy (ms). */
  extendMs?: number;
  /** Wywoływane przy wynikach pośrednich. */
  onInterim?: (text: string) => void;
  /** Sygnał przerwania z zewnątrz. */
  signal?: AbortSignal;
}

// Minimalne typy (Web Speech API nie jest w lib.dom dla wszystkich wersji TS).
interface RecAlt { transcript: string; confidence: number }
interface RecResult { isFinal: boolean; length: number; [i: number]: RecAlt }
interface RecEvent { resultIndex: number; results: { length: number; [i: number]: RecResult } }
interface Rec {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  start(): void; stop(): void; abort(): void;
  onstart: (() => void) | null; onaudiostart: (() => void) | null; onspeechstart: (() => void) | null;
  onsoundstart: (() => void) | null; onresult: ((e: RecEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
}

function ctor(): (new () => Rec) | null {
  const w = window as unknown as { webkitSpeechRecognition?: new () => Rec; SpeechRecognition?: new () => Rec };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export const sttSupported = () => ctor() !== null;

export function listen(lang: SttLang, opts: ListenOpts = {}): Promise<SttResult> {
  const C = ctor();
  const timeoutMs = opts.timeoutMs ?? 4000;
  const extendMs = opts.extendMs ?? Math.max(6000, timeoutMs + 2000);
  if (!C) return Promise.resolve({ text: '', alternatives: [], error: 'unsupported', heardSpeech: false, started: false });

  return new Promise((resolve) => {
    const rec = new C();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 5;

    const alts = new Set<string>();
    let best = '';
    let finalSeen = false;
    let heard = false;
    let started = false;
    let error: string | undefined;
    let settled = false;
    let startedAt = Date.now();

    const finish = () => {
      if (settled) return; settled = true;
      clearTimeout(timer); clearTimeout(hardTimer);
      opts.signal?.removeEventListener('abort', onAbort);
      try { rec.abort(); } catch { /* */ }
      resolve({ text: best.trim(), alternatives: [...alts].map((a) => a.trim()).filter(Boolean), error, heardSpeech: heard, started });
    };
    const onAbort = () => { error = error || 'aborted'; finish(); };
    opts.signal?.addEventListener('abort', onAbort);

    let timer = setTimeout(() => { if (!heard) finish(); }, timeoutMs + 600);
    const hardTimer = setTimeout(finish, extendMs + 1500); // twardy bezpiecznik

    const extend = () => {
      if (heard) return; heard = true;
      clearTimeout(timer);
      const left = Math.max(1200, extendMs - (Date.now() - startedAt));
      timer = setTimeout(() => { try { rec.stop(); } catch { /* */ } setTimeout(finish, 800); }, left);
    };

    rec.onstart = () => { started = true; startedAt = Date.now(); };
    rec.onaudiostart = () => { started = true; };
    rec.onspeechstart = extend;
    rec.onresult = (e) => {
      extend();
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        for (let j = 0; j < r.length; j++) if (r[j]?.transcript) alts.add(r[j].transcript);
        if (r[0]?.transcript) best = r[0].transcript;
        if (r.isFinal) finalSeen = true;
      }
      opts.onInterim?.(best);
      if (finalSeen) setTimeout(finish, 150);
    };
    rec.onerror = (e) => { error = e.error; if (e.error !== 'no-speech') finish(); };
    rec.onend = () => finish();

    try { rec.start(); } catch (err) { error = 'start-failed: ' + String(err); finish(); }
  });
}

/** Zapamiętane wyniki realnego testu rozpoznawania (Safari vs ekran główny). */
export type SttStatus = 'ok' | 'fail' | 'unknown';
const KEY = 'papo.sttStatus';

export function getSttStatus(): SttStatus {
  try { return (JSON.parse(localStorage.getItem(KEY) || '{}')[modeKey()] as SttStatus) || 'unknown'; } catch { return 'unknown'; }
}
export function setSttStatus(s: SttStatus) {
  let all: Record<string, string> = {};
  try { all = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* */ }
  all[modeKey()] = s;
  localStorage.setItem(KEY, JSON.stringify(all));
}

/** Ocena działania usługi z wyniku nasłuchu. */
export function judgeStt(r: SttResult): SttStatus {
  if (r.text || r.alternatives.length) return 'ok';
  if (r.error && ['not-allowed', 'service-not-allowed', 'unsupported', 'audio-capture'].includes(r.error)) return 'fail';
  if (r.error?.startsWith('start-failed')) return 'fail';
  if (!r.started) return 'fail';
  return 'unknown';
}

export function sttErrorPl(code?: string): string {
  switch (code) {
    case undefined: return '';
    case 'not-allowed': return 'Brak zgody na mikrofon (lub iOS zablokował rozpoznawanie w tym trybie).';
    case 'service-not-allowed': return 'Usługa rozpoznawania niedostępna — włącz Siri i Dyktowanie (Ustawienia → Ogólne → Klawiatura → Dyktowanie) albo otwórz w Safari.';
    case 'no-speech': return 'Nie usłyszałem mowy.';
    case 'audio-capture': return 'Brak dostępu do mikrofonu.';
    case 'network': return 'Błąd sieci usługi rozpoznawania (potrzebny internet).';
    case 'unsupported': return 'Ta przeglądarka nie obsługuje rozpoznawania mowy.';
    case 'aborted': return 'Przerwano.';
    default: return 'Błąd: ' + code;
  }
}
