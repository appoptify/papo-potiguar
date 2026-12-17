import type { Challenge, Lesson, Phrase, Word } from './types';
import { course } from './course';

const BASE = import.meta.env.BASE_URL;
const url = (file: string) => BASE + course().data + file;
let wordsP: Promise<Word[]> | null = null;
let lessonsP: Promise<Lesson[]> | null = null;
let byId: Map<string, Word> | null = null;
let phrasesP: Promise<Phrase[]> | null = null;
let challengesP: Promise<Challenge[]> | null = null;

type Raw = Record<string, unknown>;
const s = (v: unknown) => (typeof v === 'string' ? v : '');
const a = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

/** Pliki kursu PT mają pola pt/pl/pron_pl…, kursu PL — neutralne t/n/pron…; tu ujednolicamy. */
export function toWord(r: Raw): Word {
  if ('t' in r) return r as unknown as Word;
  return {
    id: s(r.id), rank: Number(r.rank), t: s(r.pt), n: s(r.pl), en: s(r.en), pron: s(r.pron_pl),
    kind: r.kind as Word['kind'], region: s(r.region), topic: s(r.topic),
    accept_t: a(r.accept_pt), accept_n: a(r.accept_pl), accept_en: a(r.accept_en),
    ex_t: s(r.ex_pt), ex_n: s(r.ex_pl), ex_en: s(r.ex_en), ex_pron: s(r.ex_pron_pl),
    note: (r.note as string) || undefined, audio: s(r.audio), ex_audio: s(r.ex_audio),
    slow_audio: (r.slow_audio as string) || undefined, ex_slow_audio: (r.ex_slow_audio as string) || undefined,
  };
}
export function toLesson(r: Raw): Lesson {
  if ('title' in r) return r as unknown as Lesson;
  return {
    id: s(r.id), title: s(r.title_pl), situation: s(r.situation), requires_rank: Number(r.requires_rank),
    speakers: r.speakers as Record<string, string> | undefined,
    lines: (r.lines as Raw[]).map((l) => ({ speaker: s(l.speaker), t: s(l.pt), n: s(l.pl), en: (l.en as string) || undefined, pron: s(l.pron_pl), audio: s(l.audio) })),
    pattern: s(r.pattern), pattern_n: (r.pattern_pl as string) || undefined,
    drill: (r.drill as Raw[]).map((d) => ({ n: s(d.pl), en: (d.en as string) || undefined, t: s(d.pt), accept_t: d.accept_pt as string[] | undefined, audio: s(d.audio) })),
  };
}
export const toPhrase = (r: Raw): Phrase => ('t' in r ? (r as unknown as Phrase) : { id: s(r.id), t: s(r.pt), n: (r.pl as string) || undefined, audio: s(r.audio) });
export const toChallenge = (r: Raw): Challenge => ('t' in r ? (r as unknown as Challenge)
  : { id: s(r.id), requires_rank: Number(r.requires_rank), t: s(r.pt), n: s(r.pl), pron: s(r.pron_pl), keywords: a(r.keywords), example: s(r.example) });

export function loadWords(): Promise<Word[]> {
  if (!wordsP) {
    wordsP = fetch(url('words.json')).then((r) => { if (!r.ok) throw new Error('words.json ' + r.status); return r.json(); })
      .then((raw: Raw[]) => { const w = raw.map(toWord); byId = new Map(w.map((x) => [x.id, x])); return w; })
      .catch((e) => { wordsP = null; throw e; });
  }
  return wordsP;
}

export async function wordById(id: string): Promise<Word | undefined> {
  if (!byId) await loadWords();
  return byId!.get(id);
}

export function loadLessons(): Promise<Lesson[]> {
  if (!lessonsP) {
    lessonsP = fetch(url('lessons.json')).then((r) => (r.ok ? r.json() : [])).then((raw: Raw[]) => raw.map(toLesson)).catch(() => { lessonsP = null; return []; });
  }
  return lessonsP;
}

/** Zwroty apki z nagraniami (phrases.json); brak pliku = pusta lista. */
export function loadPhrases(): Promise<Phrase[]> {
  if (!phrasesP) {
    phrasesP = fetch(url('phrases.json')).then((r) => (r.ok ? r.json() : [])).then((raw: Raw[]) => raw.map(toPhrase)).catch(() => { phrasesP = null; return []; });
  }
  return phrasesP;
}

export function loadChallenges(): Promise<Challenge[]> {
  if (!challengesP) {
    challengesP = fetch(url('challenges.json')).then((r) => (r.ok ? r.json() : [])).then((raw: Raw[]) => raw.map(toChallenge)).catch(() => { challengesP = null; return []; });
  }
  return challengesP;
}
