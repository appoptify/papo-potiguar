/** Eksport / import postępów (SPEC 3.3). */
import { getAll, kvAll, replaceAll } from './db';
import { makeBackup, backupFileName, parseBackup, summarize, type BackupFile } from './backup-format';
import { setMeta, reset, load } from './store';
import type { CardState } from './types';
import { rm } from './course';

export async function exportBackup(): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const [cards, kv] = await Promise.all([getAll<CardState>('cards'), kvAll()]);
  const now = new Date();
  const data = makeBackup(cards, { ...kv, meta: { ...(kv.meta as object), lastBackupAt: now.getTime() } }, now);
  const name = backupFileName(now);
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  let result: 'shared' | 'downloaded' | 'cancelled' = 'downloaded';
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: rm('Papo Potiguar — kopia', 'Cebula Talk — backup') }); result = 'shared'; }
    catch (e) { if ((e as DOMException).name === 'AbortError') return 'cancelled'; result = download(blob, name); }
  } else result = download(blob, name);
  await setMeta({ lastBackupAt: now.getTime() });
  return result;
}

function download(blob: Blob, name: string): 'downloaded' {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}

/** Czyta plik; zwraca dane do potwierdzenia albo błąd. */
export async function readBackupFile(f: File): Promise<{ ok: true; data: BackupFile; summary: string } | { ok: false; error: string }> {
  const r = parseBackup(await f.text());
  return r.ok ? { ...r, summary: summarize(r.data) } : r;
}

export async function applyBackup(b: BackupFile) {
  await replaceAll(b.cards, b.kv);
  reset();
  await load();
}
