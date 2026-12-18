/**
 * Kursy: Radek uczy się portugalskiego z Natal (pt), Marina — polskiego z Wrocławia (pl).
 * Ta sama apka i metodyka; kurs wybiera się w Ustawieniach (zapamiętany w tym urządzeniu).
 * Każdy kurs ma własne dane (data/ vs data/pl/), nagrania (audio/ vs audio/pl/) i własną bazę postępów.
 */
import type { Lang } from './tts';
import appPt from '../content/app-pt.json';
import appPl from '../content/app-pl.json';

export type CourseId = 'pt' | 'pl';

export interface AppContent {
  /** Powitania na Starcie: [tekst w języku nauki, wymowa, tłumaczenie]. */
  greetings: [string, string, string][];
  /** Pochwały i „prawie” w Trybie Auto (mówione w języku nauki, nagrane). */
  praise: string[];
  oops: string[];
  /** Pozostałe zwroty mówione w języku nauki (nagrane). */
  say: { start: string; resume: string; micOk: string; tenMin: string; end: string; warmup: string };
}

export interface Course {
  id: CourseId;
  /** Język nauki (lektor, rozpoznawanie odpowiedzi). */
  tgt: Lang;
  /** Język ucznia (interfejs, podpowiedzi, komendy). */
  nat: Lang;
  /** Krótkie kody na przyciskach kierunku: „PL/EN → PT”. */
  tgtCode: string;
  natCode: string;
  /** Folder danych w public/ (words.json, lessons.json, challenges.json, phrases.json). */
  data: string;
  /** Nagranie pierwszego słówka — sprawdzenie, czy nagrania istnieją. */
  probe: string;
  /** Baza IndexedDB z postępami. */
  db: string;
  learner: string;
  content: AppContent;
}

const COURSES: Record<CourseId, Course> = {
  pt: { id: 'pt', tgt: 'pt-BR', nat: 'pl-PL', tgtCode: 'PT', natCode: 'PL', data: 'data/', probe: 'audio/w/w0001.mp3', db: 'papo-potiguar', learner: 'Radek', content: appPt as AppContent },
  pl: { id: 'pl', tgt: 'pl-PL', nat: 'pt-BR', tgtCode: 'PL', natCode: 'PT', data: 'data/pl/', probe: 'audio/pl/w/w0001.mp3', db: 'papo-polaco', learner: 'Marina', content: appPl as AppContent },
};

const KEY = 'papo.course';

// Link „?kurs=pl” (np. start_url ikony Cebula Talk na ekranie głównym) ustawia kurs Mariny,
// ale tylko gdy w tym urządzeniu nie wybrano jeszcze kursu (nie nadpisuje wyboru z Ustawień).
try {
  const q = new URLSearchParams(location.search).get('kurs');
  if ((q === 'pl' || q === 'pt') && localStorage.getItem('papo.course') === null) localStorage.setItem('papo.course', q);
} catch { /* brak localStorage */ }

export function courseId(): CourseId {
  try { return localStorage.getItem(KEY) === 'pl' ? 'pl' : 'pt'; } catch { return 'pt'; }
}
export const course = (): Course => COURSES[courseId()];
export const courseById = (id: CourseId): Course => COURSES[id];

/** Zmiana kursu: zapis i przeładowanie (inne dane, inna baza postępów). */
export function switchCourse(id: CourseId) {
  localStorage.setItem(KEY, id);
  location.hash = '#/';
  location.reload();
}

/** Tekst zależny od kursu: pierwszy dla Radka (interfejs PL, smaczki PT), drugi dla Mariny (interfejs PT, smaczki PL). */
export const rm = <T>(radek: T, marina: T): T => (courseId() === 'pl' ? marina : radek);
