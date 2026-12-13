import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { listen, listenLog } from '../src/lib/stt';

// Udawane rozpoznawanie mowy: test steruje zdarzeniami jak iPhone (wolny start, spóźniony wynik).
type Handler = ((e?: unknown) => void) | null;
class FakeRec {
  static all: FakeRec[] = [];
  lang = ''; continuous = false; interimResults = false; maxAlternatives = 1;
  onstart: Handler = null; onaudiostart: Handler = null; onspeechstart: Handler = null; onsoundstart: Handler = null;
  onresult: Handler = null; onerror: Handler = null; onend: Handler = null;
  stopped = false; aborted = false;
  /** Co zrobić po stop(): domyślnie od razu koniec. */
  onStopCall: (r: FakeRec) => void = (r) => r.end();
  constructor() { FakeRec.all.push(this); }
  start() {}
  stop() { this.stopped = true; this.onStopCall(this); }
  abort() { this.aborted = true; }
  end() { this.onend?.(); }
  result(text: string, isFinal: boolean) {
    const alt = { transcript: text, confidence: 0.9 };
    const res = Object.assign([alt], { isFinal });
    this.onresult?.({ resultIndex: 0, results: [res] });
  }
}

const store: Record<string, string> = {};
beforeEach(() => {
  vi.useFakeTimers();
  FakeRec.all = [];
  for (const k of Object.keys(store)) delete store[k];
  vi.stubGlobal('window', { webkitSpeechRecognition: FakeRec });
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const rec = (i = 0) => FakeRec.all[i];

describe('nasłuch (listen) — odporność na iPhone', () => {
  it('okno odpowiedzi liczy się od startu mikrofonu, nie od kliknięcia', async () => {
    const p = listen('pt-BR', { timeoutMs: 4000 });
    await vi.advanceTimersByTimeAsync(1500); // iOS włącza mikrofon 1,5 s
    rec().onstart?.(); rec().onaudiostart?.();
    await vi.advanceTimersByTimeAsync(3800); // 5,3 s od kliknięcia — stary kod już by skończył
    rec().onspeechstart?.();
    rec().result('obrigado', false);
    await vi.advanceTimersByTimeAsync(400);
    rec().result('obrigado', true);
    await vi.advanceTimersByTimeAsync(200);
    const r = await p;
    expect(r.text).toBe('obrigado');
  });

  it('po upływie czasu czeka na spóźniony wynik zamiast go wyrzucać', async () => {
    const p = listen('pt-BR', { timeoutMs: 4000 });
    rec().onstart?.();
    // mowa nie wywołała speechstart (iOS), wynik przychodzi dopiero po stop()
    rec().onStopCall = (r) => { setTimeout(() => { r.result('bora', true); r.end(); }, 900); };
    await vi.advanceTimersByTimeAsync(4300);
    expect(rec().stopped).toBe(true);
    expect(rec().aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1100);
    const r = await p;
    expect(r.text).toBe('bora');
  });

  it('gdy iOS sam zamknie nasłuch za wcześnie — jeden restart', async () => {
    const p = listen('pt-BR', { timeoutMs: 4000 });
    rec().onstart?.();
    await vi.advanceTimersByTimeAsync(800);
    rec().end(); // zamknięte bez wyniku, choć czasu jeszcze sporo
    expect(FakeRec.all.length).toBe(2);
    rec(1).onstart?.();
    await vi.advanceTimersByTimeAsync(1000);
    rec(1).result('oi', true);
    await vi.advanceTimersByTimeAsync(200);
    expect((await p).text).toBe('oi');
  });

  it('restart najwyżej raz', async () => {
    const p = listen('pt-BR', { timeoutMs: 4000 });
    rec().onstart?.(); await vi.advanceTimersByTimeAsync(500); rec().end();
    rec(1).onstart?.(); await vi.advanceTimersByTimeAsync(500); rec(1).end();
    const r = await p;
    expect(FakeRec.all.length).toBe(2);
    expect(r.text).toBe('');
  });

  it('cisza kończy się pustym wynikiem w rozsądnym czasie', async () => {
    let done = false;
    const p = listen('pt-BR', { timeoutMs: 4000 }).then((r) => { done = true; return r; });
    rec().onstart?.();
    await vi.advanceTimersByTimeAsync(4400);
    expect(done).toBe(true); // stop() → onend od razu
    const r = await p;
    expect(r.text).toBe('');
    expect(r.started).toBe(true);
    expect(listenLog().at(-1)?.why).toBe('cisza');
  });

  it('gdy mikrofon w ogóle nie ruszy — kończy po limicie, started=false', async () => {
    const p = listen('pt-BR', { timeoutMs: 4000 });
    rec().onStopCall = () => {}; // nie odpowiada nawet na stop()
    await vi.advanceTimersByTimeAsync(2500 + 4000 + 1500 + 10);
    const r = await p;
    expect(r.started).toBe(false);
    expect(r.text).toBe('');
  });

  it('dźwięk bez mowy jednorazowo wydłuża okno', async () => {
    let done = false;
    const p = listen('pt-BR', { timeoutMs: 4000 }).then((r) => { done = true; return r; });
    rec().onstart?.();
    await vi.advanceTimersByTimeAsync(3500);
    rec().onsoundstart?.();
    await vi.advanceTimersByTimeAsync(1000); // 4,5 s — bez dźwięku już by kończył
    expect(done).toBe(false);
    rec().result('valeu', true);
    await vi.advanceTimersByTimeAsync(200);
    expect((await p).text).toBe('valeu');
  });

  it('przerwanie z zewnątrz kończy od razu', async () => {
    const c = new AbortController();
    const p = listen('pt-BR', { timeoutMs: 4000, signal: c.signal });
    rec().onstart?.();
    c.abort();
    const r = await p;
    expect(r.error).toBe('aborted');
    expect(rec().aborted).toBe(true);
  });

  it('zgłasza gotowość mikrofonu raz', async () => {
    const onReady = vi.fn();
    const p = listen('pt-BR', { timeoutMs: 4000, onReady });
    rec().onstart?.(); rec().onaudiostart?.();
    rec().result('tchau', true);
    await vi.advanceTimersByTimeAsync(200);
    await p;
    expect(onReady).toHaveBeenCalledTimes(1);
  });
});
