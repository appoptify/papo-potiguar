/** Limit powtórek: im więcej kart czeka danego dnia, tym mniej nowych słówek (testy: tests/load.test.ts). */
import type { CardState } from './types';

/** Najwyższa pozycja suwaka w Ustawieniach = bez limitu. */
export const NO_LIMIT = 200;
export const reviewCap = (setting: number): number => (setting >= NO_LIMIT ? Infinity : setting);

/** Ile kart czeka dziś: należne do końca dnia + jeszcze nieprzećwiczone (bez przesłuchanych w trybie słuchania). */
export function dayLoad(cards: CardState[], now = Date.now()): number {
  const end = new Date(now); end.setHours(24, 0, 0, 0);
  return cards.filter((c) => (c.reps > 0 ? c.due < end.getTime() : !c.heard)).length;
}

/** Nowe słówka na dziś: tyle, ile zostaje miejsca pod limitem powtórek. */
export function newAllowance(newPerDay: number, load: number, maxReviews: number): number {
  return Math.max(0, Math.min(newPerDay, reviewCap(maxReviews) - load));
}
