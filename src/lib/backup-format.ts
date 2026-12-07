/** Format pliku kopii zapasowej — czyste funkcje (testy: tests/backup.test.ts). */
import type { CardState } from './types';

export const SCHEMA_VERSION = 1;

export interface BackupFile {
  app: 'papo-potiguar';
  schemaVersion: number;
  exportedAt: string;
  cards: CardState[];
  kv: Record<string, unknown>;
}

export function makeBackup(cards: CardState[], kv: Record<string, unknown>, now = new Date()): BackupFile {
  return { app: 'papo-potiguar', schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), cards: [...cards].sort((a, b) => a.key.localeCompare(b.key)), kv };
}

export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `papo-potiguar-kopia-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

const NUM_FIELDS: (keyof CardState)[] = ['due', 'stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'reps', 'lapses', 'state'];

/** Sprawdza plik kopii. Zwraca kopię albo opis błędu po polsku. */
export function parseBackup(text: string): { ok: true; data: BackupFile } | { ok: false; error: string } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: 'To nie jest poprawny plik JSON.' }; }
  const b = raw as Partial<BackupFile>;
  if (!b || typeof b !== 'object' || b.app !== 'papo-potiguar') return { ok: false, error: 'To nie jest kopia Papo Potiguar.' };
  if (typeof b.schemaVersion !== 'number' || b.schemaVersion > SCHEMA_VERSION) return { ok: false, error: `Nieobsługiwana wersja kopii (${b.schemaVersion}). Zaktualizuj apkę.` };
  if (!Array.isArray(b.cards)) return { ok: false, error: 'W kopii brakuje listy kart.' };
  if (!b.kv || typeof b.kv !== 'object') return { ok: false, error: 'W kopii brakuje ustawień.' };
  for (const [i, c] of b.cards.entries()) {
    if (!c || typeof c.key !== 'string' || typeof c.wordId !== 'string' || (c.dir !== 'pl2pt' && c.dir !== 'pt2pl')) return { ok: false, error: `Uszkodzona karta nr ${i + 1}.` };
    for (const f of NUM_FIELDS) if (typeof c[f] !== 'number' || !Number.isFinite(c[f] as number)) return { ok: false, error: `Uszkodzona karta ${c.key} (pole ${f}).` };
    if (c.key !== `${c.wordId}:${c.dir}`) return { ok: false, error: `Niezgodny klucz karty ${c.key}.` };
  }
  return { ok: true, data: b as BackupFile };
}

export function summarize(b: BackupFile): string {
  const words = new Set(b.cards.map((c) => c.wordId)).size;
  const d = new Date(b.exportedAt);
  return `kopia z ${isNaN(d.getTime()) ? '?' : d.toLocaleString('pl-PL')}: ${words} słówek, ${b.cards.length} kart`;
}
