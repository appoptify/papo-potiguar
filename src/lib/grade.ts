/** Ocena odpowiedzi: normalizacja + podobieństwo Levenshteina (METODYKA 3). */

const ARTICLES = /^(o|a|os|as|um|uma|uns|umas|the|a|an|to)\s+/;

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // akcenty
    .replace(/ł/g, 'l')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const stripArticle = (s: string) => s.replace(ARTICLES, '');

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export function similarity(a: string, b: string): number {
  const x = normalize(a), y = normalize(b);
  if (!x && !y) return 1;
  if (!x || !y) return 0;
  const d = levenshtein(x, y);
  return 1 - d / Math.max(x.length, y.length);
}

/** Najlepsze dopasowanie odpowiedzi (z wariantami STT) do akceptowanych form. */
export function bestScore(heard: string[], accepted: string[]): { score: number; heard: string; target: string } {
  let best = { score: 0, heard: heard[0] ?? '', target: accepted[0] ?? '' };
  for (const h0 of heard) {
    const hn = normalize(h0);
    if (!hn) continue;
    const hs = stripArticle(hn);
    const hWords = hs.split(' ');
    for (const a0 of accepted) {
      const an = stripArticle(normalize(a0));
      if (!an) continue;
      let s = Math.max(similarity(hs, an), similarity(hn, normalize(a0)));
      // Zwroty: wystarczy, że padła główna część (okno słów o długości odpowiedzi).
      const aLen = an.split(' ').length;
      if (s < 1 && hWords.length > aLen) {
        for (let i = 0; i + aLen <= hWords.length; i++) {
          s = Math.max(s, similarity(hWords.slice(i, i + aLen).join(' '), an));
        }
      }
      if (s > best.score) best = { score: s, heard: h0, target: a0 };
    }
  }
  return best;
}

export function isCorrect(heard: string[], accepted: string[], threshold = 0.7): boolean {
  return bestScore(heard, accepted).score >= threshold;
}
