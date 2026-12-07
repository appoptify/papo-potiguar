import { describe, it, expect } from 'vitest';
import { Queue, INTRO_GAP_MS } from '../src/lib/session';

describe('kolejka sesji', () => {
  it('najpierw powtórki, potem nowe', () => {
    const q = new Queue([{ wordId: 'a', dir: 'pl2pt' }], ['n1', 'n2'], 'pl2pt');
    expect(q.next(0)?.wordId).toBe('a');
    const n1 = q.next(0)!;
    expect(n1.wordId).toBe('n1');
    expect(n1.intro).toBe(true);
  });
  it('nowe słówko wraca jako pytanie po ~30 s', () => {
    const q = new Queue([], ['n1', 'n2', 'n3'], 'pl2pt');
    const n1 = q.next(0)!;
    q.introduced(n1, 0);
    expect(q.next(1000)?.wordId).toBe('n2');
    const back = q.next(INTRO_GAP_MS + 1)!;
    expect(back.wordId).toBe('n1');
    expect(back.intro).toBe(false);
  });
  it('karta należna niedługo wraca w tej sesji, należna za dni — nie', () => {
    const q = new Queue([{ wordId: 'a', dir: 'pl2pt' }, { wordId: 'b', dir: 'pl2pt' }], [], 'pl2pt');
    const a = q.next(0)!; q.rated(a, 60_000, 0);
    const b = q.next(0)!; q.rated(b, 3 * 86_400_000, 0);
    expect(q.next(70_000)?.wordId).toBe('a');
    expect(q.next(70_000)).toBeNull();
  });
  it('kierunek mieszany przeplata PL→PT i PT→PL', () => {
    const q = new Queue([], ['n1', 'n2'], 'mixed');
    expect(new Set([q.next(0)!.dir, q.next(0)!.dir]).size).toBe(2);
  });
});
