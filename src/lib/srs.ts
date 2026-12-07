/** SRS na bazie FSRS (ts-fsrs). Czyste funkcje — testowane w tests/srs.test.ts. */
import { fsrs, generatorParameters, createEmptyCard, Rating, type Card, type Grade } from 'ts-fsrs';
import type { CardState, Dir } from './types';

const scheduler = fsrs(generatorParameters({ enable_fuzz: true, enable_short_term: true, request_retention: 0.9, maximum_interval: 365 }));

export { Rating };
export const MASTERED_DAYS = 21;

export function newCardState(wordId: string, dir: Dir, now = Date.now()): CardState {
  return fromFsrs(createEmptyCard(new Date(now)), wordId, dir);
}

function toFsrs(s: CardState): Card {
  return {
    due: new Date(s.due), stability: s.stability, difficulty: s.difficulty, elapsed_days: s.elapsed_days,
    scheduled_days: s.scheduled_days, learning_steps: s.learning_steps, reps: s.reps, lapses: s.lapses,
    state: s.state, last_review: s.last_review ? new Date(s.last_review) : undefined,
  };
}

function fromFsrs(c: Card, wordId: string, dir: Dir, prev?: CardState): CardState {
  return {
    key: `${wordId}:${dir}`, wordId, dir,
    due: c.due.getTime(), stability: c.stability, difficulty: c.difficulty, elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days, learning_steps: c.learning_steps ?? 0, reps: c.reps, lapses: c.lapses,
    state: c.state, last_review: c.last_review ? c.last_review.getTime() : null,
    heard: prev?.heard ?? 0, wrong: prev?.wrong ?? 0,
  };
}

/** Ocena karty: Again (źle/cisza) lub Good (dobrze); Hard/Easy też obsługiwane. */
export function rate(s: CardState, grade: Grade, now = Date.now()): CardState {
  const res = scheduler.next(toFsrs(s), new Date(now), grade);
  const out = fromFsrs(res.card, s.wordId, s.dir, s);
  if (grade === Rating.Again) out.wrong = (s.wrong ?? 0) + 1;
  return out;
}

export const gradeFor = (ok: boolean): Grade => (ok ? Rating.Good : Rating.Again);

/** Interwał w dniach do następnej powtórki. */
export const intervalDays = (s: CardState) => (s.due - (s.last_review ?? s.due)) / 86_400_000;

/** Opanowane = interwał ≥ 21 dni w obu kierunkach (SPEC 3.3). */
export function isMastered(a?: CardState, b?: CardState): boolean {
  return !!a && !!b && a.state === 2 && b.state === 2 && intervalDays(a) >= MASTERED_DAYS - 0.5 && intervalDays(b) >= MASTERED_DAYS - 0.5;
}

export const isNew = (s: CardState) => s.state === 0 && s.reps === 0;
