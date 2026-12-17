/** Rozpoznawanie mowy (Web Speech API, webkitSpeechRecognition). */
import { modeKey } from './env';
import { rm } from './course';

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
  /** Okno na rozpoczęcie odpowiedzi (ms), liczone od chwili, gdy mikrofon naprawdę słucha. */
  timeoutMs?: number;
  /** Maks. długość odpowiedzi od początku mowy (ms). */
  extendMs?: number;
  /** Wywoływane przy wynikach pośrednich. */
  onInterim?: (text: string) => void;
  /** Mikrofon naprawdę słucha (iOS potrzebuje na start 0,3–1,5 s). */
  onReady?: () => void;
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

const START_WAIT_MS = 2500;  // tyle czekamy na start mikrofonu, zanim okno odpowiedzi i tak zacznie biec
const SOUND_GRACE_MS = 1500; // dźwięk bez rozpoznanej jeszcze mowy → jednorazowo dłuższe okno
const SETTLE_MS = 2000;      // tyle ciszy po ostatnim wyniku (gdy iOS nie przyśle wyniku końcowego) → koniec
const STOP_GRACE_MS = 1500;  // po stop() tyle czekamy na zaległy wynik (abort by go wyrzucił)
const MAX_RESTARTS = 1;      // iOS potrafi sam zamknąć nasłuch przed czasem — wtedy jeden restart

export function listen(lang: SttLang, opts: ListenOpts = {}): Promise<SttResult> {
  const C = ctor();
  const timeoutMs = opts.timeoutMs ?? 4000;
  const extendMs = opts.extendMs ?? Math.max(6000, timeoutMs + 2000);
  if (!C) return Promise.resolve({ text: '', alternatives: [], error: 'unsupported', heardSpeech: false, started: false });

  return new Promise((resolve) => {
    const alts = new Set<string>();
    let best = '';
    let heard = false, started = false, ready = false, stopping = false, settled = false, soundGrace = false;
    let error: string | undefined;
    let restarts = 0;
    let why = '';
    const t0 = Date.now();
    const ev: string[] = [];
    const mark = (n: string) => { if (ev.length < 40) ev.push(`${n}@${Date.now() - t0}`); };

    type T = ReturnType<typeof setTimeout> | undefined;
    let waitTimer: T, capTimer: T, settleTimer: T, graceTimer: T;
    let waitDeadline = 0;
    // Twardy bezpiecznik: nic nie może wisieć dłużej.
    const hardTimer = setTimeout(() => finish('bezpiecznik'), START_WAIT_MS + timeoutMs + SOUND_GRACE_MS + extendMs + STOP_GRACE_MS + 2000);

    let rec: Rec;

    function finish(reason: string) {
      if (settled) return; settled = true;
      for (const t of [waitTimer, capTimer, settleTimer, graceTimer, hardTimer]) clearTimeout(t);
      opts.signal?.removeEventListener('abort', onAbort);
      try { rec.abort(); } catch { /* */ }
      const res: SttResult = { text: best.trim(), alternatives: [...alts].map((a) => a.trim()).filter(Boolean), error, heardSpeech: heard, started };
      logListen({ at: new Date().toLocaleTimeString('pl-PL'), lang, why: why || reason, ev: ev.join(' '), text: res.text, err: error || '' });
      resolve(res);
    }
    // Łagodny koniec: stop() oddaje zaległy wynik; dopiero potem (onend albo po chwili) kończymy.
    function gracefulStop(reason: string) {
      if (settled || stopping) return;
      stopping = true; why = reason; mark('stop:' + reason);
      for (const t of [waitTimer, capTimer, settleTimer]) clearTimeout(t);
      try { rec.stop(); } catch { finish(reason); return; }
      graceTimer = setTimeout(() => finish(reason + '+limit'), STOP_GRACE_MS);
    }
    function armWait(ms: number) {
      clearTimeout(waitTimer);
      waitDeadline = Date.now() + ms;
      waitTimer = setTimeout(() => { if (!heard) gracefulStop('cisza'); }, ms);
    }
    function onAbort() { error = error || 'aborted'; why = 'przerwane'; finish('przerwane'); }
    opts.signal?.addEventListener('abort', onAbort);

    function heardNow(n: string) {
      if (heard) return;
      heard = true; mark(n);
      clearTimeout(waitTimer);
      capTimer = setTimeout(() => gracefulStop('limit-mowy'), extendMs);
      // „mowa” bez żadnego wyniku (np. szum w aucie) nie trzyma nasłuchu do końca limitu
      if (n === 'mowa') settleTimer = setTimeout(() => gracefulStop('szum'), SETTLE_MS + 1000);
    }
    function onReady(n: string) {
      started = true; mark(n);
      if (ready) return;
      ready = true;
      if (!heard) armWait(timeoutMs + 300);
      opts.onReady?.();
    }

    function startRec() {
      rec = new C!();
      rec.lang = lang;
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 5;
      rec.onstart = () => onReady('start');
      rec.onaudiostart = () => onReady('audio');
      rec.onsoundstart = () => {
        mark('dźwięk');
        if (!heard && ready && !soundGrace && !stopping) { soundGrace = true; armWait(Math.max(0, waitDeadline - Date.now()) + SOUND_GRACE_MS); }
      };
      rec.onspeechstart = () => heardNow('mowa');
      rec.onresult = (e) => {
        heardNow('wynik');
        let finalSeen = false;
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          for (let j = 0; j < r.length; j++) if (r[j]?.transcript) alts.add(r[j].transcript);
          if (r[0]?.transcript) best = r[0].transcript;
          if (r.isFinal) finalSeen = true;
        }
        opts.onInterim?.(best);
        if (finalSeen) { mark('final'); why = why || 'wynik'; setTimeout(() => finish('wynik'), 150); return; }
        clearTimeout(settleTimer);
        if (!stopping) settleTimer = setTimeout(() => gracefulStop('pauza'), SETTLE_MS);
      };
      rec.onerror = (e) => {
        mark('błąd:' + e.error);
        if (e.error === 'no-speech' || (e.error === 'aborted' && stopping)) return;
        error = e.error; why = 'błąd'; finish('błąd');
      };
      rec.onend = () => {
        mark('koniec');
        if (settled) return;
        // iOS zamknął nasłuch sam, zanim minął czas i zanim cokolwiek usłyszał → jeden restart.
        const timeLeft = waitDeadline - Date.now();
        if (!stopping && !heard && !best && restarts < MAX_RESTARTS && timeLeft > 1200 && !opts.signal?.aborted) {
          restarts++; mark('restart');
          try { startRec(); return; } catch { /* niżej koniec */ }
        }
        finish(stopping ? why : 'koniec-usługi');
      };
      rec.start();
    }

    // Okno odpowiedzi biegnie od startu mikrofonu; gdyby start nie przyszedł — i tak po START_WAIT_MS.
    armWait(START_WAIT_MS + timeoutMs);
    try { startRec(); } catch (err) { error = 'start-failed: ' + String(err); finish('start-nieudany'); }
  });
}

/** Dziennik ostatnich nasłuchów (diagnostyka na stronie #/test; tylko w tym urządzeniu). */
export interface ListenLogEntry { at: string; lang: string; why: string; ev: string; text: string; err: string }
const LOG_KEY = 'papo.sttLog';
function logListen(e: ListenLogEntry) {
  try {
    const all: ListenLogEntry[] = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
    localStorage.setItem(LOG_KEY, JSON.stringify([...all, e].slice(-15)));
  } catch { /* */ }
}
export function listenLog(): ListenLogEntry[] {
  try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch { return []; }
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

/** Opis błędu rozpoznawania w języku ucznia. */
export function sttErrorText(code?: string): string {
  switch (code) {
    case undefined: return '';
    case 'not-allowed': return rm('Brak zgody na mikrofon (lub iOS zablokował rozpoznawanie w tym trybie).', 'Sem permissão para o microfone (ou o iOS bloqueou o reconhecimento neste modo).');
    case 'service-not-allowed': return rm('Usługa rozpoznawania niedostępna — włącz Siri i Dyktowanie (Ustawienia → Ogólne → Klawiatura → Dyktowanie) albo otwórz w Safari.', 'Reconhecimento indisponível — ative a Siri e o Ditado (Ajustes → Geral → Teclado → Ditado) ou abra no Safari.');
    case 'no-speech': return rm('Nie usłyszałem mowy.', 'Não ouvi nada.');
    case 'audio-capture': return rm('Brak dostępu do mikrofonu.', 'Sem acesso ao microfone.');
    case 'network': return rm('Błąd sieci usługi rozpoznawania (potrzebny internet).', 'Erro de rede no reconhecimento (precisa de internet).');
    case 'unsupported': return rm('Ta przeglądarka nie obsługuje rozpoznawania mowy.', 'Este navegador não reconhece fala.');
    case 'aborted': return rm('Przerwano.', 'Interrompido.');
    default: return rm('Błąd: ', 'Erro: ') + code;
  }
}
