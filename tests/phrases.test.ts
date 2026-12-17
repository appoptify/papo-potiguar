import { describe, it, expect } from 'vitest';
import { phraseKey } from '../src/lib/voice';
import phrases from '../public/data/phrases.json';
import challenges from '../public/data/challenges.json';
import appPt from '../src/content/app-pt.json';
const views = import.meta.glob('../src/views/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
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

  it('każdy zwrot apki kursu PT (src/content/app-pt.json) ma nagranie', () => {
    const literals = [...Object.values(appPt.say), ...appPt.praise, ...appPt.oops, ...appPt.greetings.map((g) => g[0])];
    expect(literals.length).toBeGreaterThan(10);
    for (const t of literals) expect(keys.has(phraseKey(t)), t).toBe(true);
  });

  it('ekrany nie mają zwrotów w języku nauki wpisanych na sztywno (tylko src/content/app-*.json)', () => {
    for (const [file, src] of Object.entries(views)) expect(src.match(/sayT\('[^']+'\)/g), file).toBeNull();
  });

  it('ścieżki nagrań są unikalne i w audio/p/', () => {
    const paths = phrases.map((p) => p.audio);
    expect(new Set(paths).size).toBe(paths.length);
    for (const p of paths) expect(p).toMatch(/^audio\/p\/[a-z0-9-]+\.mp3$/);
  });
});
