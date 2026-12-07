/** Odblokowywanie i ukończenie lekcji. */
import * as store from './store';
import type { Lesson, Word } from './types';

export function completedLessons(): Set<string> {
  return new Set(store.allDays().flatMap((d) => d.lessons || []));
}

/** Postęp słownictwa: najwyższy rank wprowadzonych słówek. */
export const progressRank = (words: Word[]) => store.maxIntroducedRank(words);

export function isUnlocked(l: Lesson, rank: number, idx: number): boolean {
  return idx === 0 || l.requires_rank <= rank;
}

/** Najbliższa odblokowana, nieukończona lekcja (albo ostatnia odblokowana). */
export function nextLesson(lessons: Lesson[], rank: number): Lesson | undefined {
  const done = completedLessons();
  const open = lessons.filter((l, i) => isUnlocked(l, rank, i));
  return open.find((l) => !done.has(l.id)) || open[open.length - 1];
}

/** Ostatnio ukończone lekcje (do dnia powtórki). */
export function lastCompleted(lessons: Lesson[], n: number): Lesson[] {
  const order: string[] = [];
  for (const d of store.allDays()) for (const id of d.lessons || []) { const k = order.indexOf(id); if (k >= 0) order.splice(k, 1); order.push(id); }
  return order.slice(-n).reverse().map((id) => lessons.find((l) => l.id === id)).filter((l): l is Lesson => !!l);
}
