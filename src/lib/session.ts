/** Kolejka sesji: powtórki → nowe (poznaj → odpytaj), z powrotami w tej samej sesji (Pimsleur/FSRS). */
import type { Dir, DirSetting } from './types';

export interface QItem { wordId: string; dir: Dir; intro: boolean; dueAt: number; kind: 'review' | 'new' | 'again' }

export const RETURN_WINDOW_MS = 25 * 60_000;   // karty należne w ciągu 25 min wracają w tej sesji
export const INTRO_GAP_MS = 30_000;              // nowe słówko wraca po ~30 s

export class Queue {
  private main: QItem[] = [];
  private later: QItem[] = [];
  private flip = false;
  doneCount = 0;

  constructor(reviews: { wordId: string; dir: Dir }[], newIds: string[], dir: DirSetting) {
    for (const r of reviews) this.main.push({ ...r, intro: false, dueAt: 0, kind: 'review' });
    for (const id of newIds) this.main.push({ wordId: id, dir: this.pickDir(dir), intro: true, dueAt: 0, kind: 'new' });
  }

  private pickDir(d: DirSetting): Dir {
    if (d !== 'mixed') return d;
    this.flip = !this.flip;
    return this.flip ? 'pl2pt' : 'pt2pl';
  }

  get remaining() { return this.main.length + this.later.length; }
  get newRemaining() { return this.main.filter((i) => i.kind === 'new').length; }
  get reviewRemaining() { return this.main.filter((i) => i.kind === 'review').length + this.later.length; }

  /** Następna karta: najpierw te, którym minął czas powrotu; potem główna lista; na końcu najbliższe powroty. */
  next(now = Date.now()): QItem | null {
    this.later.sort((a, b) => a.dueAt - b.dueAt);
    if (this.later.length && this.later[0].dueAt <= now) return this.later.shift()!;
    if (this.main.length) return this.main.shift()!;
    return this.later.shift() ?? null;
  }

  /** Dokłada kolejne nowe słówko na koniec sesji (np. w miejsce tego, które okazało się znane). */
  addNew(wordId: string, dir: DirSetting) {
    this.main.push({ wordId, dir: this.pickDir(dir), intro: true, dueAt: 0, kind: 'new' });
  }

  /** Po pokazaniu nowego słówka (poznaj) — wraca jako pytanie po ~30 s. */
  introduced(item: QItem, now = Date.now()) {
    this.later.push({ ...item, intro: false, dueAt: now + INTRO_GAP_MS, kind: 'again' });
  }

  /** Po ocenie: jeśli karta ma wrócić niedługo (kroki nauki FSRS) — wraca w tej sesji. */
  rated(item: QItem, nextDue: number, now = Date.now()) {
    this.doneCount++;
    if (nextDue - now < RETURN_WINDOW_MS) this.later.push({ ...item, intro: false, dueAt: nextDue, kind: 'again' });
  }
}
