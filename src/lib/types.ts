export interface Word {
  id: string; rank: number;
  pt: string; pl: string; en: string; pron_pl: string;
  kind: 'word' | 'phrase'; region: 'geral' | 'nordeste' | 'natal'; topic: string;
  accept_pt: string[]; accept_pl: string[]; accept_en: string[];
  ex_pt: string; ex_pl: string; ex_en: string; ex_pron_pl: string;
  note?: string; audio: string; ex_audio: string; slow_audio?: string; ex_slow_audio?: string;
}

/** Stały zwrot apki (Tryb Auto, powitania, wyzwania mówienia) z nagraniem. */
export interface Phrase { id: string; pt: string; pl?: string; audio: string }
export interface LessonLine { speaker: string; pt: string; pl: string; en?: string; pron_pl: string; audio: string }
export interface DrillItem { pl: string; en?: string; pt: string; accept_pt?: string[]; audio: string }
export interface Lesson {
  id: string; title_pl: string; situation: string; requires_rank: number;
  speakers?: Record<string, string>;
  lines: LessonLine[]; pattern: string; pattern_pl?: string; drill: DrillItem[];
}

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
}

export interface Settings {
  cardDir: DirSetting;
  showExamples: boolean;
  showPron: boolean;
  autoAnswerSec: number;      // 3–8
  autoDir: DirSetting;
  autoReadEnglish: boolean;
  autoExamples: boolean;
  ttsRate: number;            // tempo lektora PL/EN
  ptRate: number;             // tempo lektora tymczasowego PT
  newPerDay: number;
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
  threshold: 0.7,
  autoListenOnly: false,
};
