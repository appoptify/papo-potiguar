/** Format pliku kopii zapasowej — czyste funkcje (testy: tests/backup.test.ts). */
import type { CardState } from './types';
import { courseId, rm, type CourseId } from './course';

export const SCHEMA_VERSION = 1;

export interface BackupFile {
  app: 'papo-potiguar';
  schemaVersion: number;
  /** Kurs (brak = 'pt', kopie sprzed kursu Mariny). */
  course?: CourseId;
  exportedAt: string;
  cards: CardState[];
  kv: Record<string, unknown>;
}

export function makeBackup(cards: CardState[], kv: Record<string, unknown>, now = new Date()): BackupFile {
  return { app: 'papo-potiguar', schemaVersion: SCHEMA_VERSION, ...(courseId() === 'pl' ? { course: 'pl' as const } : {}), exportedAt: now.toISOString(), cards: [...cards].sort((a, b) => a.key.localeCompare(b.key)), kv };
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${rm('papo-potiguar-kopia', 'papo-polaco-backup')}-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

const NUM_FIELDS: (keyof CardState)[] = ['due', 'stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'reps', 'lapses', 'state'];

/** Sprawdza plik kopii. Zwraca kopię albo opis błędu w języku ucznia. */
export function parseBackup(text: string): { ok: true; data: BackupFile } | { ok: false; error: string } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: rm('To nie jest poprawny plik JSON.', 'Este não é um arquivo JSON válido.') }; }
  const b = raw as Partial<BackupFile>;
  if (!b || typeof b !== 'object' || b.app !== 'papo-potiguar') return { ok: false, error: rm('To nie jest kopia Papo Potiguar.', 'Este não é um backup do app.') };
  if ((b.course ?? 'pt') !== courseId()) return { ok: false, error: rm('To kopia kursu polskiego (Mariny), a teraz jest wybrany kurs portugalskiego.', 'Este é um backup do curso de português (do Radek); o curso escolhido agora é o de polonês.') };
  if (typeof b.schemaVersion !== 'number' || b.schemaVersion > SCHEMA_VERSION) return { ok: false, error: rm(`Nieobsługiwana wersja kopii (${b.schemaVersion}). Zaktualizuj apkę.`, `Versão de backup não suportada (${b.schemaVersion}). Atualize o app.`) };
  if (!Array.isArray(b.cards)) return { ok: false, error: rm('W kopii brakuje listy kart.', 'Faltam os cartões no backup.') };
  if (!b.kv || typeof b.kv !== 'object') return { ok: false, error: rm('W kopii brakuje ustawień.', 'Faltam as configurações no backup.') };
  for (const [i, c] of b.cards.entries()) {
    if (!c || typeof c.key !== 'string' || typeof c.wordId !== 'string' || (c.dir !== 'pl2pt' && c.dir !== 'pt2pl')) return { ok: false, error: rm(`Uszkodzona karta nr ${i + 1}.`, `Cartão nº ${i + 1} danificado.`) };
    for (const f of NUM_FIELDS) if (typeof c[f] !== 'number' || !Number.isFinite(c[f] as number)) return { ok: false, error: rm(`Uszkodzona karta ${c.key} (pole ${f}).`, `Cartão ${c.key} danificado (campo ${f}).`) };
    if (c.key !== `${c.wordId}:${c.dir}`) return { ok: false, error: rm(`Niezgodny klucz karty ${c.key}.`, `Chave de cartão inválida: ${c.key}.`) };
  }
  return { ok: true, data: b as BackupFile };
}

export function summarize(b: BackupFile): string {
  const words = new Set(b.cards.map((c) => c.wordId)).size;
  const d = new Date(b.exportedAt);
  const when = isNaN(d.getTime()) ? '?' : d.toLocaleString(rm('pl-PL', 'pt-BR'));
  return rm(`kopia z ${when}: ${words} słówek, ${b.cards.length} kart`, `backup de ${when}: ${words} palavras, ${b.cards.length} cartões`);
}
