import { describe, it, expect } from 'vitest';
import { newCardState, rate, Rating, isMastered, intervalDays, gradeFor } from '../src/lib/srs';

const DAY = 86_400_000;

describe('FSRS', () => {
  it('nowa karta jest należna od razu', () => {
    const now = Date.UTC(2026, 0, 1);
    const c = newCardState('w0001', 'pl2pt', now);
    expect(c.key).toBe('w0001:pl2pt');
    expect(c.due).toBe(now);
    expect(c.reps).toBe(0);
  });
  it('„Again” na nowej karcie = powrót w ciągu minut (ta sama sesja)', () => {
    const now = Date.UTC(2026, 0, 1);
    const c = rate(newCardState('w1', 'pl2pt', now), Rating.Again, now);
    expect(c.due - now).toBeLessThan(15 * 60_000);
    expect(c.wrong).toBe(1);
  });
  it('kolejne „Good” wydłużają odstęp', () => {
    let now = Date.UTC(2026, 0, 1);
    let c = newCardState('w1', 'pl2pt', now);
    const gaps: number[] = [];
    for (let i = 0; i < 6; i++) {
      c = rate(c, gradeFor(true), now);
      gaps.push(c.due - now);
      now = c.due;
    }
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThanOrEqual(gaps[i - 1]);
    expect(gaps[gaps.length - 1]).toBeGreaterThan(5 * DAY);
  });
  it('opanowane = interwał ≥ 21 dni w obu kierunkach', () => {
    let now = Date.UTC(2026, 0, 1);
    let a = newCardState('w1', 'pl2pt', now);
    let b = newCardState('w1', 'pt2pl', now);
    expect(isMastered(a, b)).toBe(false);
    for (let i = 0; i < 12 && intervalDays(a) < 21; i++) { a = rate(a, Rating.Good, now); now = a.due; }
    expect(isMastered(a, b)).toBe(false);
    now = Date.UTC(2026, 0, 1);
    for (let i = 0; i < 12 && intervalDays(b) < 21; i++) { b = rate(b, Rating.Good, now); now = b.due; }
    expect(isMastered(a, b)).toBe(true);
  });
  it('błąd na opanowanej karcie = zapomniana (lapses rośnie, krótki odstęp)', () => {
    let now = Date.UTC(2026, 0, 1);
    let a = newCardState('w1', 'pl2pt', now);
    for (let i = 0; i < 8; i++) { a = rate(a, Rating.Good, now); now = a.due; }
    const lapsed = rate(a, Rating.Again, now);
    expect(lapsed.lapses).toBe(a.lapses + 1);
    expect(lapsed.due - now).toBeLessThan(DAY);
  });
});
