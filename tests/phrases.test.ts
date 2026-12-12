import { describe, it, expect } from 'vitest';
import { phraseKey } from '../src/lib/voice';
import phrases from '../public/data/phrases.json';
import challenges from '../public/data/challenges.json';
import autoSrc from '../src/views/auto.ts?raw';
import planSrc from '../src/views/plan.ts?raw';
import homeSrc from '../src/views/home.ts?raw';
const keys = new Set(phrases.map((p) => phraseKey(p.pt)));

describe('zwroty apki z nagraniami', () => {
  it('klucz ignoruje wielkość liter i interpunkcję', () => {
    expect(phraseKey('Oi, Radek! Bora estudar?')).toBe('oi radek bora estudar');
    expect(phraseKey('Tá massa, visse?')).toBe(phraseKey('tá massa visse'));
    expect(phraseKey('Tá massa')).not.toBe(phraseKey('Ta massa'));
  });

  it('każde wyzwanie mówienia (pytanie i przykład) ma nagranie', () => {
    for (const c of challenges) {
      expect(keys.has(phraseKey(c.pt)), c.pt).toBe(true);
      expect(keys.has(phraseKey(c.example)), c.example).toBe(true);
    }
  });

  it('każdy sayPt(\'…\') z kodu i zwroty Trybu Auto mają nagranie', () => {
    const src = [autoSrc, planSrc, homeSrc].join('\n');
    const literals = [...src.matchAll(/sayPt\('([^']+)'\)/g)].map((m) => m[1]);
    for (const name of ['PRAISE', 'OOPS']) {
      const m = src.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`));
      literals.push(...[...(m?.[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1]));
    }
    expect(literals.length).toBeGreaterThan(10);
    for (const t of literals) expect(keys.has(phraseKey(t)), t).toBe(true);
  });

  it('ścieżki nagrań są unikalne i w audio/p/', () => {
    const paths = phrases.map((p) => p.audio);
    expect(new Set(paths).size).toBe(paths.length);
    for (const p of paths) expect(p).toMatch(/^audio\/p\/[a-z0-9-]+\.mp3$/);
  });
});
