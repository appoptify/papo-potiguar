import { describe, it, expect } from 'vitest';
import { makeBackup, parseBackup, backupFileName, SCHEMA_VERSION } from '../src/lib/backup-format';
import { newCardState, rate, Rating } from '../src/lib/srs';

describe('kopia zapasowa', () => {
  const now = Date.UTC(2026, 11, 7, 10);
  const cards = [rate(newCardState('w0001', 'pl2pt', now), Rating.Good, now), newCardState('w0001', 'pt2pl', now), newCardState('w0002', 'pl2pt', now)];
  const kv = { settings: { newPerDay: 20, threshold: 0.7 }, days: { '2026-12-07': { date: '2026-12-07', seconds: 600, newCount: 2, reviewCount: 1, autoNew: 0, lessons: [] } }, meta: { firstUseAt: now, lastBackupAt: null } };

  it('nazwa pliku wg SPEC', () => {
    expect(backupFileName(new Date(2026, 11, 7))).toBe('papo-potiguar-kopia-2026-12-07.json');
  });
  it('eksport → import odtwarza identyczne postępy', () => {
    const file = JSON.stringify(makeBackup(cards, kv, new Date(now)));
    const r = parseBackup(file);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.schemaVersion).toBe(SCHEMA_VERSION);
    const byKey = (a: { key: string }, b: { key: string }) => a.key.localeCompare(b.key);
    expect([...r.data.cards].sort(byKey)).toEqual([...cards].sort(byKey));
    expect(r.data.kv).toEqual(kv);
  });
  it('odrzuca obce i uszkodzone pliki', () => {
    expect(parseBackup('nie json').ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'inna', schemaVersion: 1, cards: [], kv: {} })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'papo-potiguar', schemaVersion: 99, cards: [], kv: {} })).ok).toBe(false);
    const bad = makeBackup([{ ...cards[0], due: 'jutro' as unknown as number }], kv);
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false);
    const badKey = makeBackup([{ ...cards[0], key: 'w9:pl2pt' }], kv);
    expect(parseBackup(JSON.stringify(badKey)).ok).toBe(false);
  });
});
