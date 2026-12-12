import type { Lesson, Phrase, Word } from './types';

const BASE = import.meta.env.BASE_URL;
let wordsP: Promise<Word[]> | null = null;
let lessonsP: Promise<Lesson[]> | null = null;
let byId: Map<string, Word> | null = null;
let phrasesP: Promise<Phrase[]> | null = null;

export function loadWords(): Promise<Word[]> {
  if (!wordsP) {
    wordsP = fetch(BASE + 'data/words.json').then((r) => { if (!r.ok) throw new Error('words.json ' + r.status); return r.json(); })
      .then((w: Word[]) => { byId = new Map(w.map((x) => [x.id, x])); return w; })
      .catch((e) => { wordsP = null; throw e; });
  }
  return wordsP;
}

export async function wordById(id: string): Promise<Word | undefined> {
  if (!byId) await loadWords();
  return byId!.get(id);
}

export function loadLessons(): Promise<Lesson[]> {
  if (!lessonsP) {
    lessonsP = fetch(BASE + 'data/lessons.json').then((r) => (r.ok ? r.json() : [])).catch(() => { lessonsP = null; return []; });
  }
  return lessonsP;
}

/** Zwroty apki z nagraniami (public/data/phrases.json); brak pliku = pusta lista. */
export function loadPhrases(): Promise<Phrase[]> {
  if (!phrasesP) {
    phrasesP = fetch(BASE + 'data/phrases.json').then((r) => (r.ok ? r.json() : [])).catch(() => { phrasesP = null; return []; });
  }
  return phrasesP;
}
