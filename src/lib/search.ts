/** Wyszukiwarka słówek: bez wielkości liter i akcentów, w obu językach i po angielsku (testy: tests/search.test.ts). */
import { normalize, stripArticle } from './grade';
import type { Word } from './types';

interface Entry { main: string[]; alt: string[]; ex: string[] }
const index = new WeakMap<Word, Entry>();

function entry(w: Word): Entry {
  let e = index.get(w);
  if (!e) {
    const both = (s: string) => { const n = normalize(s); const a = stripArticle(n); return a === n ? [n] : [n, a]; };
    e = { main: [w.t, w.n, w.en].flatMap(both), alt: [...w.accept_t, ...w.accept_n, ...w.accept_en].flatMap(both), ex: [w.ex_t, w.ex_n].map(normalize) };
    index.set(w, e);
  }
  return e;
}

/** 0 = całe słowo, 1 = początek, 2 = początek któregoś wyrazu, 3 = środek, 9 = brak. */
function rankIn(texts: string[], q: string): number {
  let best = 9;
  for (const t of texts) best = Math.min(best, t === q ? 0 : t.startsWith(q) ? 1 : t.includes(' ' + q) ? 2 : t.includes(q) ? 3 : 9);
  return best;
}

export function searchWords(words: Word[], query: string): Word[] {
  const q = normalize(query);
  if (!q) return words;
  const hits: { w: Word; s: number }[] = [];
  for (const w of words) {
    const e = entry(w);
    const main = rankIn(e.main, q), alt = rankIn(e.alt, q);
    let s = Math.min(main, alt < 9 ? alt + 0.5 : 9);
    // Zdania przykładowe na końcu listy i tylko od 3 liter.
    if (s === 9 && q.length >= 3 && rankIn(e.ex, q) <= 2) s = 5;
    if (s < 9) hits.push({ w, s });
  }
  return hits.sort((a, b) => a.s - b.s || a.w.rank - b.w.rank).map((x) => x.w);
}
