import { describe, it, expect } from 'vitest';
import words from '../public/data/words.json';
import { toWord } from '../src/lib/data';
import { gamePool, makeMatch, makeQuiz, makeScramble, scrambleCorrect, makeCloze, findGap, makeTrueFalse, dictationScore, DICTATION_THRESHOLD, distractors } from '../src/lib/games';

const W = (words as Record<string, unknown>[]).map(toWord);
let seed = 42;
const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

describe('mini-gry', () => {
  it('pula: najpierw poznane, dopełnienie najczęstszymi, bez duplikatów', () => {
    const intro = new Set(['w0001', 'w0002', 'w0003']);
    const p = gamePool(W, intro, 10, rng);
    expect(p.length).toBe(10);
    expect(new Set(p.map((w) => w.id)).size).toBe(10);
    for (const id of intro) expect(p.some((w) => w.id === id)).toBe(true);
  });
  it('pula: najpierw słówka najdawniej widziane w grach', () => {
    const intro = new Set(W.slice(0, 40).map((w) => w.id));
    const seen = new Map(W.slice(0, 28).map((w, i) => [w.id, 1000 + i] as [string, number]));
    const p = gamePool(W, intro, 12, rng, seen);
    // ostatnio grane (w0007–w0028) nie wracają; większość puli to nigdy niewidziane (w0029–w0040)
    for (const w of W.slice(6, 28)) expect(p.some((x) => x.id === w.id)).toBe(false);
    expect(p.filter((x) => W.slice(28, 40).some((w) => w.id === x.id)).length).toBeGreaterThanOrEqual(6);
  });
  it('dopasuj pary: te same id po obu stronach', () => {
    const m = makeMatch(W.slice(0, 20), 6, rng);
    expect(m.left.map((x) => x.id).sort()).toEqual(m.right.map((x) => x.id).sort());
  });
  it('quiz: 4 różne opcje z poprawną', () => {
    for (const q of makeQuiz(W.slice(100, 120), W, 8, rng)) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.id)).size).toBe(4);
      expect(q.options.some((o) => o.id === q.answerId)).toBe(true);
      expect(new Set(q.options.map((o) => o.n)).size).toBe(4);
    }
  });
  it('dystraktory nie mają tego samego znaczenia', () => {
    const w = W[4];
    for (const d of distractors(w, W, 3, rng)) expect(d.n).not.toBe(w.n);
  });
  it('ułóż zdanie: te same słowa, ocena bez akcentów', () => {
    for (const s of makeScramble(W.slice(0, 50), 5, rng)) {
      expect([...s.tokens].sort()).toEqual([...s.answer].sort());
      expect(scrambleCorrect(s.answer, s.answer)).toBe(true);
    }
    expect(scrambleCorrect(['Tô', 'bem'], ['to', 'bem'])).toBe(true);
  });
  it('luka: wycina całe słowo, a poprawna opcja jest wśród 4', () => {
    const items = makeCloze(W.slice(0, 200), W, 50, rng);
    expect(items.length).toBeGreaterThan(30);
    for (const c of items) {
      expect(c.before + c.gap + c.after).toBe(c.word.ex_t);
      expect(c.options).toContain(c.gap);
      expect(c.options).toHaveLength(4);
    }
  });
  it('luka: większość talii da się użyć', () => {
    const ok = W.filter((w) => findGap(w)).length;
    expect(ok / W.length).toBeGreaterThan(0.6);
  });
  it('prawda/fałsz: fałszywe pary mają inne znaczenie', () => {
    for (const t of makeTrueFalse(W.slice(0, 30), W, 20, rng)) {
      if (t.isTrue) expect(t.shown).toBe(t.w.n); else expect(t.shown).not.toBe(t.w.n);
    }
  });
  it('dyktando: literówka w akcencie przechodzi, inne słowo nie', () => {
    const obrigado = W.find((w) => w.t === 'obrigado')!;
    expect(dictationScore('obrigado', obrigado)).toBe(1);
    expect(dictationScore('obrigadu', obrigado)).toBeGreaterThanOrEqual(DICTATION_THRESHOLD);
    expect(dictationScore('cerveja', obrigado)).toBeLessThan(DICTATION_THRESHOLD);
  });
});
