import { h } from '../lib/dom';
import type { View } from '../router';
import { topbar, toast } from './ui';
import * as store from '../lib/store';
import { exportBackup, readBackupFile, applyBackup } from '../lib/backup';
import { recordingsReady } from '../lib/voice';
import { downloadAll } from '../lib/offline';
import type { DirSetting, Settings } from '../lib/types';

const DIRS: [DirSetting, string][] = [['pl2pt', 'PL/EN → PT'], ['pt2pl', 'PT → PL/EN'], ['mixed', 'Mieszany']];

const settings: View = async (root) => {
  await store.load();
  const s = store.getSettings();
  const save = (patch: Partial<Settings>) => store.saveSettings(patch);

  const select = (label: string, key: 'cardDir' | 'autoDir') => h('label', { class: 'field' }, h('span', null, label),
    h('select', { onchange: (e: Event) => save({ [key]: (e.target as HTMLSelectElement).value } as Partial<Settings>) },
      ...DIRS.map(([v, t]) => h('option', { value: v, selected: s[key] === v }, t))));
  const toggle = (label: string, key: 'showExamples' | 'showPron' | 'autoReadEnglish' | 'autoExamples' | 'autoListenOnly', hint?: string) =>
    h('label', { class: 'field toggle' }, h('span', null, label, hint ? h('small', { class: 'hint' }, hint) : null),
      h('input', { type: 'checkbox', checked: s[key], onchange: (e: Event) => save({ [key]: (e.target as HTMLInputElement).checked } as Partial<Settings>) }));
  const range = (label: string, key: 'autoAnswerSec' | 'newPerDay' | 'threshold' | 'ttsRate' | 'ptRate', min: number, max: number, step: number, fmt: (v: number) => string) => {
    const out = h('output', null, fmt(s[key]));
    return h('label', { class: 'field' }, h('span', null, label, ' ', out),
      h('input', { type: 'range', min, max, step, value: String(s[key]), oninput: (e: Event) => { const v = Number((e.target as HTMLInputElement).value); out.textContent = fmt(v); save({ [key]: v } as Partial<Settings>); } }));
  };

  const meta = store.getMeta();
  const lastBackup = h('p', { class: 'hint' }, meta.lastBackupAt ? 'Ostatnia kopia: ' + new Date(meta.lastBackupAt).toLocaleString('pl-PL') : 'Nie zrobiono jeszcze kopii.');
  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', 'aria-label': 'Wybierz plik kopii' }) as HTMLInputElement;
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files?.[0]; fileInput.value = '';
    if (!f) return;
    const r = await readBackupFile(f);
    if (!r.ok) { alert('Nie można wczytać: ' + r.error); return; }
    if (!confirm(`Wczytać ${r.summary}?\n\nTo ZASTĄPI obecne postępy na tym urządzeniu.`)) return;
    await applyBackup(r.data);
    toast('Postępy wczytane ✓');
    location.hash = '#/';
  });

  const voiceInfo = h('p', { class: 'hint' }, 'Sprawdzam lektora…');
  const offlineBox = h('div');
  recordingsReady().then((ok) => {
    voiceInfo.textContent = ok ? 'Lektor PT: nagrania (ElevenLabs).' : 'Lektor PT: tymczasowy — głos systemowy iPhone’a (pt-BR). Nagrania z głosem z Nordeste dojdą później.';
    if (!ok) { offlineBox.append(h('p', { class: 'hint' }, 'Apka i słówka działają offline po pierwszym otwarciu. Lektor tymczasowy (głos systemowy) też działa bez internetu; rozpoznawanie mowy na iPhonie potrzebuje internetu.')); return; }
    const status = h('p', { class: 'hint' }, 'Nagrania zapisują się same przy pierwszym odtworzeniu. Wszystkie naraz to ok. 50 MB — najlepiej przez Wi‑Fi.');
    const btn = h('button', { class: 'btn', onclick: async () => {
      btn.setAttribute('disabled', '');
      const r = await downloadAll((d, t, f) => { status.textContent = `Pobrano ${d} / ${t}${f ? ` (błędy: ${f})` : ''}`; });
      status.textContent = `Gotowe: ${r.done} nagrań offline${r.failed ? `, nie udało się: ${r.failed}` : ''}.`;
      btn.removeAttribute('disabled');
    } }, '⬇︎ Pobierz wszystkie nagrania offline');
    offlineBox.append(btn, status);
  });

  root.append(h('main', { class: 'page settings' }, topbar('Ustawienia'),
    h('section', { class: 'card-box' }, h('h2', null, 'Fiszki'),
      select('Kierunek', 'cardDir'), toggle('Przykładowe zdania', 'showExamples'), toggle('Wymowa po polsku', 'showPron')),
    h('section', { class: 'card-box' }, h('h2', null, 'Tryb Auto'),
      range('Czas na odpowiedź', 'autoAnswerSec', 3, 8, 1, (v) => v + ' s'),
      select('Kierunek', 'autoDir'),
      toggle('Czytaj też po angielsku', 'autoReadEnglish'),
      toggle('Zdania przykładowe w aucie', 'autoExamples'),
      toggle('Tylko tryb słuchania', 'autoListenOnly', 'bez mikrofonu i oceniania'),
      range('Tempo lektora PL/EN', 'ttsRate', 0.7, 1.3, 0.05, (v) => Math.round(v * 100) + '%'),
      range('Tempo lektora PT (tymczasowego)', 'ptRate', 0.6, 1.2, 0.05, (v) => Math.round(v * 100) + '%')),
    h('section', { class: 'card-box' }, h('h2', null, 'Nauka'),
      range('Nowe słówka dziennie', 'newPerDay', 5, 50, 5, (v) => String(v)),
      range('Próg oceny wymowy', 'threshold', 0.5, 0.95, 0.05, (v) => Math.round(v * 100) + '%'),
      voiceInfo),
    h('section', { class: 'card-box' }, h('h2', null, 'Offline'), offlineBox),
    h('section', { class: 'card-box' }, h('h2', null, 'Kopia zapasowa'),
      lastBackup,
      h('div', { class: 'row-btns' },
        h('button', { class: 'btn primary', onclick: async () => { const r = await exportBackup(); if (r !== 'cancelled') { toast('Kopia zapisana ✓'); lastBackup.textContent = 'Ostatnia kopia: ' + new Date().toLocaleString('pl-PL'); } } }, '⬆︎ Eksportuj postępy'),
        h('button', { class: 'btn', onclick: () => fileInput.click() }, '⬇︎ Wczytaj postępy'), fileInput),
      h('p', { class: 'hint' }, 'Na iPhonie wybierz „Zachowaj w Plikach” → iCloud Drive. Wczytanie zastępuje postępy na tym urządzeniu.')),
    h('section', { class: 'card-box' }, h('h2', null, 'Diagnostyka'),
      h('a', { class: 'btn', href: '#/test' }, 'Test dźwięku i mikrofonu')),
    h('p', { class: 'hint center' }, 'Papo Potiguar · dane zostają na tym urządzeniu'),
  ));
};
export default settings;
