/**
 * Planer sesji Trybu Auto (SPEC 4.4, METODYKA 1): powtórki należne → nowe w porcjach po 10
 * (poznaj, potem pytania po ~30 s, ~2 min, ~10 min) → dryl wzorców → powtórka trudnych z dziś.
 * Czysta logika — testy: tests/auto-plan.test.ts.
 */
import type { Dir, DirSetting } from './types';

export type AutoItem =
  | { type: 'review'; wordId: string; dir: Dir }
  | { type: 'intro'; wordId: string; dir: Dir }
  | { type: 'test'; wordId: string; dir: Dir; step: number }
  | { type: 'drill'; lessonId: string; index: number }
  | { type: 'hard'; wordId: string; dir: Dir };

export const PIMSLEUR_MS = [30_000, 120_000, 600_000];
export const CHUNK = 10;

interface Scheduled { item: AutoItem; at: number }

export class AutoPlan {
  private reviews: AutoItem[];
  private newIds: string[];
  private drills: AutoItem[];
  private scheduled: Scheduled[] = [];
  private hardDone = false;
  private hardProvider: () => { wordId: string; dir: Dir }[];
  private flip = false;
  private chunkLeft = 0;
  readonly dir: DirSetting;
  phase: 'review' | 'new' | 'drill' | 'hard' | 'done' = 'review';

  constructor(opts: {
    reviews: { wordId: string; dir: Dir }[];
    newIds: string[];
    drills: { lessonId: string; index: number }[];
    dir: DirSetting;
    /** Wywoływane na końcu: trudne słówka z dzisiejszej sesji. */
    hard: () => { wordId: string; dir: Dir }[];
  }) {
    this.dir = opts.dir;
    this.reviews = opts.reviews.map((r) => ({ type: 'review', ...r }));
    this.newIds = [...opts.newIds];
    this.drills = opts.drills.map((d) => ({ type: 'drill', ...d }));
    this.hardProvider = opts.hard;
  }

  private nextDir(): Dir {
    if (this.dir !== 'mixed') return this.dir;
    this.flip = !this.flip;
    return this.flip ? 'pl2pt' : 'pt2pl';
  }

  get newLeft() { return this.newIds.length; }
  get reviewsLeft() { return this.reviews.length; }
  get pendingTests() { return this.scheduled.length; }

  /** Następny element. `now` w ms. Zwraca null, gdy sesja wyczerpana. */
  next(now: number): AutoItem | null {
    this.scheduled.sort((a, b) => a.at - b.at);
    // 1. Pytania, którym minął czas (stopniowane powroty) — mają pierwszeństwo.
    if (this.scheduled.length && this.scheduled[0].at <= now) return this.scheduled.shift()!.item;
    // 2. Powtórki należne.
    if (this.reviews.length) { this.phase = 'review'; return this.reviews.shift()!; }
    // 3. Nowe — porcjami po 10: kolejna porcja dopiero, gdy poprzednia przeszła pierwsze pytania.
    if (this.newIds.length) {
      this.phase = 'new';
      const firstTestsPending = this.scheduled.some((s) => s.item.type === 'test' && s.item.step === 0);
      if (this.chunkLeft === 0 && firstTestsPending) return this.scheduled.shift()!.item;
      if (this.chunkLeft === 0) this.chunkLeft = CHUNK;
      this.chunkLeft--;
      const wordId = this.newIds.shift()!;
      return { type: 'intro', wordId, dir: this.nextDir() };
    }
    // 4. Dryl wzorców (w trakcie oczekiwania na dalsze powroty też można).
    if (this.drills.length) { this.phase = 'drill'; return this.drills.shift()!; }
    // 5. Pozostałe zaplanowane powroty — nie czekamy, bierzemy najbliższy.
    if (this.scheduled.length) return this.scheduled.shift()!.item;
    // 6. Trudne z dziś — raz, na koniec.
    if (!this.hardDone) {
      this.hardDone = true;
      this.phase = 'hard';
      const hard = this.hardProvider().map((h) => ({ type: 'hard' as const, ...h }));
      if (hard.length) { this.reviews.push(...hard); return this.reviews.shift()!; }
    }
    this.phase = 'done';
    return null;
  }

  /** Po wprowadzeniu nowego słówka — zaplanuj 3 pytania. */
  introduced(wordId: string, now: number) {
    PIMSLEUR_MS.forEach((ms, step) => {
      this.scheduled.push({ item: { type: 'test', wordId, dir: this.nextDir(), step }, at: now + ms });
    });
  }

  /**
   * Dobra odpowiedź na pierwsze pytanie o nowe słówko (po ~30 s): pytanie po ~2 min odpada,
   * zostaje tylko to po ~10 min. Znane słówka nie wracają trzy razy w jednej sesji.
   */
  passed(item: AutoItem) {
    if (item.type !== 'test' || item.step !== 0) return;
    this.scheduled = this.scheduled.filter((s) => !(s.item.type === 'test' && s.item.wordId === item.wordId && s.item.step === 1));
  }

  /** Po błędzie — dodatkowy powrót po minucie (raz na słówko i krok). */
  failed(item: AutoItem, now: number) {
    if (item.type === 'test' || item.type === 'review' || item.type === 'hard') {
      if (!this.scheduled.some((s) => 'wordId' in s.item && s.item.wordId === item.wordId && s.at - now < 90_000)) {
        this.scheduled.push({ item: { type: 'test', wordId: item.wordId, dir: item.dir, step: 9 }, at: now + 60_000 });
      }
    }
  }
}

// ---------- komendy głosowe (SPEC 4.3) ----------
export type Command = 'pause' | 'resume' | 'repeat' | 'dontknow' | 'end';

const CMDS: [Command, RegExp][] = [
  ['end', /\b(koniec|konie[cs]|fim|acabou|chega|terminar)\b/],
  ['pause', /\b(pauza|pausa|pałza|stop|stopp?|para)\b/],
  ['resume', /\b(dalej|dale|continua|continuar|vamos|bora)\b/],
  ['repeat', /\b(powt[oó]rz|powtorz|repete|repetir|de novo|outra vez)\b/],
  ['dontknow', /\b(nie wiem|niewiem|nao sei|não sei|num sei|sei la|sei não|sei nao)\b/],
];

export function detectCommand(texts: string[], allowResume = false): Command | null {
  for (const t of texts) {
    const s = t.toLowerCase().trim();
    if (!s) continue;
    for (const [cmd, re] of CMDS) {
      if (cmd === 'resume' && !allowResume) continue;
      // Komenda musi być główną treścią wypowiedzi (max 3 słowa), żeby nie mylić z odpowiedzią.
      if (re.test(s) && s.split(/\s+/).length <= 3) return cmd;
    }
  }
  return null;
}
