/**
 * Mini-gry do zapamiętywania (bez punktów, serii i rankingów — decyzja Radka).
 * Czysta logika: losowanie zadań z talii. Testy: tests/games.test.ts.
 */
import type { Word } from './types';
import { normalize, similarity } from './grade';

export type Rng = () => number;
export const shuffle = <T>(a: T[], rng: Rng = Math.random): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

/** Pula słówek do gier: najpierw poznane (najświeższe), dopełnione najczęstszymi. */
/**
 * Pula słówek do gry. Najpierw poznane, które najdawniej były w grach (albo nigdy) — żeby kolejne
 * gry nie kręciły się wokół tych samych 12 słówek; dopełnienie kolejnymi słówkami wg częstości.
 * lastSeen: id słówka → kiedy ostatnio było w grze (ms).
 */
export function gamePool(words: Word[], introduced: Set<string>, n: number, rng: Rng = Math.random, lastSeen: Map<string, number> = new Map()): Word[] {
  const known = shuffle(words.filter((w) => introduced.has(w.id)), rng)
    .sort((a, b) => (lastSeen.get(a.id) ?? 0) - (lastSeen.get(b.id) ?? 0));
  // Z najdawniej widzianych bierzemy trochę szerszą grupę i losujemy — kolejność nie jest sztywna.
  const out = shuffle(known.slice(0, Math.max(n, Math.ceil(n * 1.5))), rng).slice(0, n);
  if (out.length < n) {
    // Dopełnienie: z najczęstszych jeszcze niepoznanych (okno ~3× potrzeba), też najpierw dawno niewidziane.
    const need = n - out.length;
    const fill = shuffle(words.filter((w) => !introduced.has(w.id)).slice(0, need * 3), rng)
      .sort((a, b) => (lastSeen.get(a.id) ?? 0) - (lastSeen.get(b.id) ?? 0));
    out.push(...fill.slice(0, need));
    for (const w of words) { if (out.length >= n) break; if (!out.includes(w)) out.push(w); }
  }
  return shuffle(out, rng);
}

/** Dystraktory: inne słówka, najlepiej tego samego rodzaju i o różnym znaczeniu. */
export function distractors(target: Word, all: Word[], k: number, rng: Rng = Math.random): Word[] {
  const differ = (w: Word) => w.id !== target.id && normalize(w.n) !== normalize(target.n) && normalize(w.t) !== normalize(target.t);
  const same = shuffle(all.filter((w) => differ(w) && w.kind === target.kind && Math.abs(w.rank - target.rank) < 300), rng);
  const rest = shuffle(all.filter((w) => differ(w) && !same.includes(w)), rng);
  return [...same, ...rest].slice(0, k);
}

// ---------- 1. Dopasuj pary ----------
export interface MatchRound { left: { id: string; text: string }[]; right: { id: string; text: string }[] }
export function makeMatch(pool: Word[], n = 6, rng: Rng = Math.random): MatchRound {
  const ws = pool.slice(0, n);
  return {
    left: shuffle(ws.map((w) => ({ id: w.id, text: w.t })), rng),
    right: shuffle(ws.map((w) => ({ id: w.id, text: w.n })), rng),
  };
}

// ---------- 2. Quiz (ze słuchu lub z czytania) ----------
export interface QuizItem { word: Word; options: Word[]; answerId: string }
export function makeQuiz(pool: Word[], all: Word[], n = 8, rng: Rng = Math.random): QuizItem[] {
  return pool.slice(0, n).map((w) => ({ word: w, options: shuffle([w, ...distractors(w, all, 3, rng)], rng), answerId: w.id }));
}

// ---------- 3. Ułóż zdanie ----------
export interface ScrambleItem { word: Word; tokens: string[]; answer: string[] }
export const tokenize = (s: string) => s.replace(/([,.!?…])/g, ' ').split(/\s+/).filter(Boolean);
const PROPER = /^(Natal|Brasil|Polônia|Radek|Ponta|Recife|Fortaleza|Deus|Maria|João|Pipa|Rio|São|Nordeste|Genipabu|Marina|Wrocław|Wrocławiu|Wrocławia|Polska|Polsce|Polski|Brazylia|Brazylii|Kraków|Krakowie|Warszawa|Warszawie|Odra|Odrze|Rynek|Rynku|Bóg|Boże|Kasia|Tomek|Ola|Bartek|Wigilia|Wigilię|Wielkanoc|Śląsk)$/;
export function makeScramble(pool: Word[], n = 5, rng: Rng = Math.random): ScrambleItem[] {
  const ids = new Set<string>();
  const ok = pool.filter((w) => { const t = tokenize(w.ex_t); if (ids.has(w.id)) return false; ids.add(w.id); return t.length >= 3 && t.length <= 9; });
  return ok.slice(0, n).map((w) => {
    const answer = tokenize(w.ex_t);
    // Wielka litera na początku zdradzałaby pierwsze słowo — zmniejszamy (poza nazwami własnymi).
    if (answer[0] && !PROPER.test(answer[0])) answer[0] = answer[0].charAt(0).toLowerCase() + answer[0].slice(1);
    let tokens = shuffle(answer, rng);
    for (let i = 0; i < 5 && tokens.join(' ') === answer.join(' '); i++) tokens = shuffle(answer, rng);
    return { word: w, tokens, answer };
  });
}
/** Porównanie ułożonego zdania (bez wielkości liter i akcentów). */
export const scrambleCorrect = (picked: string[], answer: string[]) => normalize(picked.join(' ')) === normalize(answer.join(' '));

// ---------- 4. Uzupełnij lukę ----------
export interface ClozeItem { word: Word; before: string; after: string; gap: string; options: string[] }
/** Szuka w zdaniu formy słówka; zwraca null, gdy nie da się jej jednoznacznie wyciąć. */
export function findGap(w: Word): { before: string; gap: string; after: string } | null {
  const forms = [...w.accept_t].map((f) => f.replace(/[?!.,]/g, '').trim()).filter((f) => f.length >= 2).sort((a, b) => b.length - a.length);
  const lower = w.ex_t.toLowerCase();
  for (const f of forms) {
    const i = lower.indexOf(f.toLowerCase());
    if (i < 0) continue;
    const pre = lower[i - 1], post = lower[i + f.length];
    const boundary = (c?: string) => !c || !/[\p{L}]/u.test(c);
    if (!boundary(pre) || !boundary(post)) continue;
    return { before: w.ex_t.slice(0, i), gap: w.ex_t.slice(i, i + f.length), after: w.ex_t.slice(i + f.length) };
  }
  return null;
}
export function makeCloze(pool: Word[], all: Word[], n = 6, rng: Rng = Math.random): ClozeItem[] {
  const out: ClozeItem[] = [];
  const seen = new Set<string>();
  for (const w of pool) {
    if (out.length >= n) break;
    if (seen.has(w.id)) continue;
    seen.add(w.id);
    const g = findGap(w);
    if (!g) continue;
    const cap = /^\p{Lu}/u.test(g.gap);
    const opts = distractors(w, all, 3, rng).map((d) => {
      const t = d.t.split(' / ')[0].replace(/[?!¿¡,.]/g, '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
      return cap ? t.charAt(0).toUpperCase() + t.slice(1) : t;
    });
    out.push({ word: w, ...g, options: shuffle([g.gap, ...opts], rng) });
  }
  return out;
}

// ---------- 5. Prawda czy fałsz ----------
export interface TFItem { w: Word; shown: string; isTrue: boolean }
export function makeTrueFalse(pool: Word[], all: Word[], n = 10, rng: Rng = Math.random): TFItem[] {
  return pool.slice(0, n).map((w) => {
    const isTrue = rng() < 0.5;
    return { w, shown: isTrue ? w.n : distractors(w, all, 1, rng)[0].n, isTrue };
  });
}

// ---------- 6. Dyktando ----------
export const DICTATION_THRESHOLD = 0.8;
export function dictationScore(typed: string, w: Word): number {
  return Math.max(...w.accept_t.map((a) => similarity(typed, a)));
}
