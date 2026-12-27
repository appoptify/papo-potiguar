/** Jedno podejście „powiedz na głos” z oceną (tryb ręczny). */
import { listen, sttSupported, sttErrorText, type SttLang } from './stt';
import { bestScore } from './grade';
import { getSettings } from './store';
import { rm } from './course';

export interface CheckResult { ok: boolean; heard: string; score: number; message: string; noStt?: boolean }

export async function sayAndCheck(lang: SttLang, accepted: string[], opts: { threshold?: number; timeoutMs?: number; onInterim?: (t: string) => void; onReady?: () => void; signal?: AbortSignal } = {}): Promise<CheckResult> {
  if (!sttSupported()) return { ok: false, heard: '', score: 0, message: rm('Brak rozpoznawania mowy w tej przeglądarce.', 'Este navegador não reconhece fala.'), noStt: true };
  const s = getSettings();
  const r = await listen(lang, { timeoutMs: opts.timeoutMs ?? Math.max(4000, s.autoAnswerSec * 1000), extendMs: 9000, onInterim: opts.onInterim, onReady: opts.onReady, signal: opts.signal });
  if (!r.text) return { ok: false, heard: '', score: 0, message: sttErrorText(r.error) || rm('Nic nie usłyszałem.', 'Não ouvi nada.') };
  const b = bestScore([r.text, ...r.alternatives], accepted);
  const thr = opts.threshold ?? s.threshold;
  const ok = b.score >= thr;
  return { ok, heard: r.text, score: b.score, message: `${ok ? rm('✓ Dobrze!', '✓ Isso!') : rm('✗ Usłyszałem:', '✗ Ouvi:')} „${r.text}” (${Math.round(b.score * 100)}%)` };
}

/** Łagodna ocena „wyzwania mówienia”: ile kluczowych słów padło. */
export function keywordScore(heard: string, keywords: string[]): number {
  const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const h = norm(heard);
  if (!keywords.length) return h.trim() ? 1 : 0;
  const hit = keywords.filter((k) => h.includes(norm(k))).length;
  return hit / keywords.length;
}
