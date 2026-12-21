import { describe, expect, it } from 'vitest';
import { dayLoad, newAllowance, NO_LIMIT } from '../src/lib/load';
import { newCardState } from '../src/lib/srs';

const now = new Date(2026, 5, 10, 9).getTime();
const mk = (o: object) => ({ ...newCardState('w0001', 'pl2pt', now), ...o });

describe('limit powtórek', () => {
  it('mało powtórek = pełna liczba nowych', () => expect(newAllowance(30, 60, 120)).toBe(30));
  it('blisko limitu = tylko tyle nowych, ile zostało miejsca', () => expect(newAllowance(30, 108, 120)).toBe(12));
  it('na limicie i powyżej = zero nowych', () => { expect(newAllowance(30, 120, 120)).toBe(0); expect(newAllowance(30, 400, 120)).toBe(0); });
  it('„bez limitu” nie ogranicza', () => expect(newAllowance(30, 900, NO_LIMIT)).toBe(30));
  it('liczy karty należne do końca dnia i nieprzećwiczone, bez jutrzejszych i przesłuchanych', () => {
    expect(dayLoad([
      mk({ reps: 2, due: now - 1 }), mk({ reps: 2, due: new Date(2026, 5, 10, 23).getTime() }), mk({ reps: 0 }),
      mk({ reps: 2, due: new Date(2026, 5, 11, 1).getTime() }), mk({ reps: 0, heard: 1 }),
    ], now)).toBe(3);
  });
});
