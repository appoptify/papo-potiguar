import { describe, it, expect } from 'vitest';
import { AutoPlan, PIMSLEUR_MS, detectCommand } from '../src/lib/auto-plan';

const ids = (n: number) => Array.from({ length: n }, (_, i) => 'n' + (i + 1));

describe('planer Trybu Auto', () => {
  it('kolejność: powtórki → nowe → dryl → zaległe powroty → trudne', () => {
    const p = new AutoPlan({ reviews: [{ wordId: 'r1', dir: 'pl2pt' }], newIds: ['n1'], drills: [{ lessonId: 'l1', index: 0 }], dir: 'pl2pt', hard: () => [{ wordId: 'h1', dir: 'pt2pl' }] });
    let t = 0;
    expect(p.next(t)?.type).toBe('review');
    const intro = p.next(t)!;
    expect(intro.type).toBe('intro');
    p.introduced('n1', t);
    expect(p.next(t)?.type).toBe('drill');
    const tests = [p.next(t), p.next(t), p.next(t)];
    expect(tests.map((x) => x?.type)).toEqual(['test', 'test', 'test']);
    expect(p.next(t)?.type).toBe('hard');
    expect(p.next(t)).toBeNull();
  });

  it('nowe słówko wraca po ~30 s, ~2 min i ~10 min', () => {
    const p = new AutoPlan({ reviews: [], newIds: ids(30), drills: [], dir: 'pl2pt', hard: () => [] });
    let now = 0;
    const seen: { type: string; id: string; at: number }[] = [];
    for (let i = 0; i < 200; i++) {
      const it = p.next(now);
      if (!it) break;
      if ('wordId' in it) seen.push({ type: it.type, id: it.wordId, at: now });
      if (it.type === 'intro') p.introduced(it.wordId, now);
      now += 12_000; // ~12 s na element
    }
    const n1 = seen.filter((s) => s.id === 'n1');
    expect(n1.map((s) => s.type)).toEqual(['intro', 'test', 'test', 'test']);
    const introAt = n1[0].at;
    expect(n1[1].at - introAt).toBeGreaterThanOrEqual(PIMSLEUR_MS[0]);
    expect(n1[2].at - introAt).toBeGreaterThanOrEqual(PIMSLEUR_MS[1]);
    expect(n1[3].at - introAt).toBeGreaterThanOrEqual(PIMSLEUR_MS[2]);
    expect(seen.filter((s) => s.type === 'intro').length).toBe(30);
    expect(seen.filter((s) => s.type === 'test').length).toBe(90);
  });

  it('porcje po 10: druga porcja dopiero po pierwszych pytaniach z pierwszej', () => {
    const p = new AutoPlan({ reviews: [], newIds: ids(20), drills: [], dir: 'pl2pt', hard: () => [] });
    const order: string[] = [];
    for (let i = 0; i < 12; i++) { const it = p.next(0)!; order.push(it.type); if (it.type === 'intro') p.introduced(it.wordId, 0); }
    expect(order.slice(0, 10).every((t) => t === 'intro')).toBe(true);
    expect(order[10]).toBe('test');
  });

  it('kierunek mieszany przeplata', () => {
    const p = new AutoPlan({ reviews: [], newIds: ['a', 'b'], drills: [], dir: 'mixed', hard: () => [] });
    const a = p.next(0)!, b = p.next(0)!;
    expect('dir' in a && 'dir' in b && a.dir !== b.dir).toBe(true);
  });

  it('po błędzie dodatkowy powrót po minucie', () => {
    const p = new AutoPlan({ reviews: [{ wordId: 'r1', dir: 'pl2pt' }], newIds: [], drills: [], dir: 'pl2pt', hard: () => [] });
    const r = p.next(0)!;
    p.failed(r, 0);
    const again = p.next(61_000)!;
    expect(again.type).toBe('test');
  });
});

describe('komendy głosowe', () => {
  it('rozpoznaje komendy PL i PT', () => {
    expect(detectCommand(['pauza'])).toBe('pause');
    expect(detectCommand(['Stop'])).toBe('pause');
    expect(detectCommand(['powtórz'])).toBe('repeat');
    expect(detectCommand(['nie wiem'])).toBe('dontknow');
    expect(detectCommand(['não sei'])).toBe('dontknow');
    expect(detectCommand(['koniec'])).toBe('end');
    expect(detectCommand(['dalej'], true)).toBe('resume');
  });
  it('nie myli odpowiedzi z komendą', () => {
    expect(detectCommand(['obrigado'])).toBeNull();
    expect(detectCommand(['dalej'])).toBeNull();
    expect(detectCommand(['eu não sei onde fica a praia'])).toBeNull();
  });
  it('dobra odpowiedź na pierwsze pytanie — bez pytania po 2 min, zostaje po 10 min', () => {
    const p = new AutoPlan({ reviews: [], newIds: ['n1'], drills: [], dir: 'pl2pt', hard: () => [] });
    const intro = p.next(0)!; expect(intro.type).toBe('intro');
    p.introduced('n1', 0);
    const t0 = p.next(30_000)!; expect(t0.type === 'test' && t0.step).toBe(0);
    p.passed(t0);
    const rest: number[] = [];
    for (let it = p.next(10 * 60_000); it; it = p.next(10 * 60_000)) if (it.type === 'test') rest.push(it.step);
    expect(rest).toEqual([2]);
  });
});
