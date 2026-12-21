/**
 * Słówko w języku nauki (t) z tłumaczeniem na język ucznia (n) i angielski.
 * Kurs Radka: t = portugalski, n = polski. Kurs Mariny: t = polski, n = portugalski.
 * Pliki kursu PT mają stare nazwy pól (pt, pl, pron_pl…) — przekłada je src/lib/data.ts.
 */
export interface Word {
  id: string; rank: number;
  t: string; n: string; en: string; pron: string;
  kind: 'word' | 'phrase'; region: string; topic: string;
  accept_t: string[]; accept_n: string[]; accept_en: string[];
  ex_t: string; ex_n: string; ex_en: string; ex_pron: string;
  note?: string; audio: string; ex_audio: string; slow_audio?: string; ex_slow_audio?: string;
}

/** Stały zwrot apki (Tryb Auto, powitania, wyzwania mówienia) z nagraniem. */
export interface Phrase { id: string; t: string; n?: string; audio: string }
export interface LessonLine { speaker: string; t: string; n: string; en?: string; pron: string; audio: string }
export interface DrillItem { n: string; en?: string; t: string; accept_t?: string[]; audio: string }
export interface Lesson {
  id: string; title: string; situation: string; requires_rank: number;
  speakers?: Record<string, string>;
  lines: LessonLine[]; pattern: string; pattern_n?: string; drill: DrillItem[];
}
/** Wyzwanie mówienia: pytanie w języku nauki, odpowiada się pełnym zdaniem. */
export interface Challenge { id: string; requires_rank: number; t: string; n: string; pron: string; keywords: string[]; example: string }

/** Kierunek karty. Nazwy historyczne (zapisane w postępach Radka): 'pl2pt' = z języka ucznia na język nauki, 'pt2pl' = odwrotnie. */
export type Dir = 'pl2pt' | 'pt2pl';
export type DirSetting = Dir | 'mixed';

/** Stan karty SRS (zserializowana karta ts-fsrs). */
export interface CardState {
  key: string;          // `${wordId}:${dir}`
  wordId: string;
  dir: Dir;
  due: number;          // ms
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;        // 0 New, 1 Learning, 2 Review, 3 Relearning
  last_review: number | null;
  /** Ile razy przesłuchane w trybie słuchania (bez oceny). */
  heard?: number;
  /** Ile razy źle (do „trudnych”). */
  wrong?: number;
}

export interface DayLog {
  date: string;          // RRRR-MM-DD
  seconds: number;       // czas nauki
  newCount: number;      // nowe słówka wprowadzone tego dnia
  reviewCount: number;   // ocenione powtórki
  autoNew: number;       // nowe wprowadzone w Trybie Auto
  lessons: string[];     // ukończone lekcje
  load?: number;         // karty czekające na początku dnia (do limitu nowych słówek)
}

export interface Settings {
  cardDir: DirSetting;
  showExamples: boolean;
  showPron: boolean;
  autoAnswerSec: number;      // 3–8
  autoDir: DirSetting;
  autoReadEnglish: boolean;
  autoExamples: boolean;
  ttsRate: number;            // tempo głosu języka ucznia i EN
  ptRate: number;             // tempo głosu systemowego w języku nauki (gdy brak nagrań)
  newPerDay: number;
  maxReviews: number;         // limit powtórek dziennie (NO_LIMIT = bez limitu)
  threshold: number;          // 0.5–0.95
  autoListenOnly: boolean;    // wymuś tryb słuchania
}

export const DEFAULT_SETTINGS: Settings = {
  cardDir: 'pl2pt',
  showExamples: true,
  showPron: true,
  autoAnswerSec: 4,
  autoDir: 'mixed',
  autoReadEnglish: true,
  autoExamples: true,
  ttsRate: 1,
  ptRate: 0.9,
  newPerDay: 30,
  maxReviews: 120,
  threshold: 0.7,
  autoListenOnly: false,
};
