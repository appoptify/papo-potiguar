/** Postępy: karty SRS, ustawienia, historia dni — w IndexedDB, z pamięcią podręczną. */
import { getAll, putMany, kvGet, kvSet } from './db';
import { newCardState, isMastered, rate, gradeFor, Rating } from './srs';
import { ymd, DAY } from './dates';
import { dayLoad, newAllowance, reviewCap } from './load';
import { DEFAULT_SETTINGS, type CardState, type DayLog, type Dir, type DirSetting, type Settings, type Word } from './types';

export interface Meta { firstUseAt: number; lastBackupAt: number | null; lastBackupPromptAt?: number | null }

let cards: Map<string, CardState> | null = null;
let settings: Settings | null = null;
let days: Record<string, DayLog> | null = null;
let meta: Meta | null = null;
let loading: Promise<void> | null = null;

export function load(): Promise<void> {
  if (!loading) {
    loading = (async () => {
      const [cs, s, d, m] = await Promise.all([getAll<CardState>('cards'), kvGet<Settings>('settings'), kvGet<Record<string, DayLog>>('days'), kvGet<Meta>('meta')]);
      cards = new Map(cs.map((c) => [c.key, c]));
      settings = { ...DEFAULT_SETTINGS, ...(s || {}) };
      days = d || {};
      meta = m || { firstUseAt: Date.now(), lastBackupAt: null };
      if (!m) await kvSet('meta', meta);
    })().catch((e) => { loading = null; throw e; });
  }
  return loading;
}

/** Wymusza ponowne wczytanie (np. po imporcie kopii). */
export function reset() { loading = null; cards = null; settings = null; days = null; meta = null; }

const need = <T>(x: T | null): T => { if (x === null) throw new Error('store: wywołaj najpierw load()'); return x; };

// ---------- ustawienia ----------
export const getSettings = (): Settings => need(settings);
export async function saveSettings(patch: Partial<Settings>) {
  settings = { ...need(settings), ...patch };
  await kvSet('settings', settings);
}

// ---------- meta ----------
export const getMeta = (): Meta => need(meta);
export async function setMeta(patch: Partial<Meta>) { meta = { ...need(meta), ...patch }; await kvSet('meta', meta); }

export function backupReminderDue(now = Date.now()): boolean {
  const m = need(meta);
  if (need(cards).size === 0) return false;
  const ref = m.lastBackupAt ?? m.firstUseAt;
  return now - ref > 7 * DAY;
}

// ---------- dni ----------
export function today(): DayLog {
  const d = need(days);
  const k = ymd();
  if (!d[k]) d[k] = { date: k, seconds: 0, newCount: 0, reviewCount: 0, autoNew: 0, lessons: [] };
  // Zdjęcie z początku dnia: zrobienie powtórek nie ma w ciągu dnia dokładać nowych słówek.
  if (d[k].load === undefined) { d[k].load = dayLoad(allCards()); saveDays().catch(() => { /* zapisze się przy najbliższej ocenie */ }); }
  return d[k];
}
export const allDays = (): DayLog[] => Object.values(need(days)).sort((a, b) => a.date.localeCompare(b.date));
async function saveDays() { await kvSet('days', need(days)); }

export async function logDay(patch: { seconds?: number; newCount?: number; reviewCount?: number; autoNew?: number; lesson?: string }) {
  const t = today();
  t.seconds += Math.round(patch.seconds ?? 0);
  t.newCount += patch.newCount ?? 0;
  t.reviewCount += patch.reviewCount ?? 0;
  t.autoNew += patch.autoNew ?? 0;
  if (patch.lesson && !t.lessons.includes(patch.lesson)) t.lessons.push(patch.lesson);
  await saveDays();
}

/** Numer dnia nauki (licząc dzisiaj). Co 5. dzień = dzień powtórki (METODYKA 2). */
export function studyDayNumber(): number {
  const k = ymd();
  const past = allDays().filter((d) => d.date < k && (d.seconds > 60 || d.newCount + d.reviewCount > 0)).length;
  return past + 1;
}
export const isReviewDay = () => studyDayNumber() % 5 === 0;

// ---------- karty ----------
export const card = (wordId: string, dir: Dir) => need(cards).get(`${wordId}:${dir}`);
export const allCards = () => [...need(cards).values()];
export const isIntroduced = (wordId: string) => need(cards).has(`${wordId}:pl2pt`) || need(cards).has(`${wordId}:pt2pl`);

export async function saveCard(c: CardState) { need(cards).set(c.key, c); await putMany('cards', [c]); }

/** Wprowadza nowe słówko: tworzy karty w obu kierunkach. */
export async function introduce(wordId: string, auto = false): Promise<void> {
  if (isIntroduced(wordId)) return;
  const now = Date.now();
  const a = newCardState(wordId, 'pl2pt', now), b = newCardState(wordId, 'pt2pl', now);
  need(cards).set(a.key, a); need(cards).set(b.key, b);
  await putMany('cards', [a, b]);
  await logDay({ newCount: 1, autoNew: auto ? 1 : 0 });
}

/** Zapisuje ocenę. */
export async function grade(wordId: string, dir: Dir, ok: boolean, now = Date.now()): Promise<CardState> {
  let c = card(wordId, dir);
  if (!c) { await introduce(wordId); c = card(wordId, dir)!; }
  const wasNew = c.reps === 0;
  const next = rate(c, gradeFor(ok), now);
  await saveCard(next);
  // Pierwsza dobra odpowiedź w jednym kierunku: drugi kierunek tego słówka dopiero od jutra.
  // Wcześniej trafiał do następnej sesji od razu — to samo słówko wracało zaraz „od drugiej strony”.
  if (wasNew && ok) {
    const other = card(wordId, dir === 'pl2pt' ? 'pt2pl' : 'pl2pt');
    if (other && other.reps === 0 && other.due < now + DAY) await saveCard({ ...other, due: now + DAY });
  }
  if (!wasNew) await logDay({ reviewCount: 1 });
  return next;
}

/**
 * „Znam to” na karcie nowego słówka: oba kierunki od razu z długim odstępem (FSRS „Easy”, ~tydzień),
 * bez nauki w tej sesji. Słówko nie zjada dziennego limitu nowych (refund — gdy już je dziś policzono).
 */
export async function markKnown(wordId: string, refund = false, now = Date.now()): Promise<void> {
  const fresh = !isIntroduced(wordId);
  const out: CardState[] = [];
  (['pl2pt', 'pt2pl'] as Dir[]).forEach((d, i) => {
    const c = card(wordId, d) ?? newCardState(wordId, d, now);
    if (c.reps > 0) return;
    // drugi kierunek o jeden dzień później, żeby oba nie wracały tego samego dnia
    out.push(rate(c, Rating.Easy, now + i * DAY));
  });
  for (const c of out) need(cards).set(c.key, c);
  if (out.length) await putMany('cards', out);
  if (refund && !fresh && today().newCount > 0) await logDay({ newCount: -1 });
}

/** Tryb słuchania: tylko licznik „przesłuchane”, bez zmiany SRS. */
export async function markHeard(wordId: string, dir: Dir) {
  const c = card(wordId, dir);
  if (!c) return;
  await saveCard({ ...c, heard: (c.heard ?? 0) + 1 });
}

const matchDir = (c: CardState, d: DirSetting) => d === 'mixed' || c.dir === d;

/** Należne powtórki (już ćwiczone karty, termin minął). */
export function dueCards(dir: DirSetting = 'mixed', now = Date.now()): CardState[] {
  return allCards().filter((c) => c.reps > 0 && c.due <= now && matchDir(c, dir)).sort((a, b) => a.due - b.due);
}

/** Wprowadzone, ale jeszcze nieprzećwiczone karty (np. drugi kierunek). */
export function unpracticedCards(dir: DirSetting = 'mixed', now = Date.now()): CardState[] {
  return allCards().filter((c) => c.reps === 0 && c.due <= now && matchDir(c, dir));
}

/** Ile nowych wolno jeszcze wprowadzić dziś. */
export function newLeftToday(): number {
  if (isReviewDay()) return 0;
  return Math.max(0, newCapToday() - today().newCount);
}
/** Limit nowych na dziś, zmniejszony gdy czeka dużo powtórek. */
export const newCapToday = (): number => newAllowance(getSettings().newPerDay, today().load ?? 0, getSettings().maxReviews);
/** Czy dziś jest mniej nowych słówek z powodu powtórek. */
export const newReduced = (): boolean => !isReviewDay() && newCapToday() < getSettings().newPerDay;
/** Najwięcej powtórek w jednej sesji. */
export const maxReviews = (): number => reviewCap(getSettings().maxReviews);

/** Kolejne niewprowadzone słówka wg rank. */
export function nextNewWords(words: Word[], n: number): Word[] {
  const out: Word[] = [];
  for (const w of words) { if (out.length >= n) break; if (!isIntroduced(w.id)) out.push(w); }
  return out;
}

export function masteredCount(): number {
  const ids = new Set(allCards().map((c) => c.wordId));
  let n = 0;
  for (const id of ids) if (isMastered(card(id, 'pl2pt'), card(id, 'pt2pl'))) n++;
  return n;
}

export const introducedCount = () => new Set(allCards().map((c) => c.wordId)).size;

/** Trudne: najwięcej pomyłek, ostatnio ćwiczone. */
export function hardCards(limit = 20, sinceMs = 0): CardState[] {
  return allCards().filter((c) => (c.wrong ?? 0) > 0 && (c.last_review ?? 0) >= sinceMs)
    .sort((a, b) => (b.wrong ?? 0) - (a.wrong ?? 0) || b.lapses - a.lapses).slice(0, limit);
}

/** Najwyższy rank wśród wprowadzonych słówek (do odblokowania lekcji). */
export function maxIntroducedRank(words: Word[]): number {
  let max = 0;
  for (const w of words) if (isIntroduced(w.id)) max = Math.max(max, w.rank);
  return max;
}
