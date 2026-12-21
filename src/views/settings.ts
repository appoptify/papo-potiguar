import { h } from '../lib/dom';
import type { View } from '../router';
import { topbar, toast } from './ui';
import * as store from '../lib/store';
import { exportBackup, readBackupFile, applyBackup } from '../lib/backup';
import { recordingsReady } from '../lib/voice';
import { downloadAll } from '../lib/offline';
import type { DirSetting, Settings } from '../lib/types';
import { NO_LIMIT } from '../lib/load';
import { course, courseId, switchCourse, rm, type CourseId } from '../lib/course';

export const dirLabels = (): [DirSetting, string][] => {
  const C = course();
  return [['pl2pt', `${C.natCode}/EN → ${C.tgtCode}`], ['pt2pl', `${C.tgtCode} → ${C.natCode}/EN`], ['mixed', rm('Mieszany', 'Misturado')]];
};

const settings: View = async (root) => {
  await store.load();
  const s = store.getSettings();
  const save = (patch: Partial<Settings>) => store.saveSettings(patch);

  const select = (label: string, key: 'cardDir' | 'autoDir') => h('label', { class: 'field' }, h('span', null, label),
    h('select', { onchange: (e: Event) => save({ [key]: (e.target as HTMLSelectElement).value } as Partial<Settings>) },
      ...dirLabels().map(([v, t]) => h('option', { value: v, selected: s[key] === v }, t))));
  const toggle = (label: string, key: 'showExamples' | 'showPron' | 'autoReadEnglish' | 'autoExamples' | 'autoListenOnly', hint?: string) =>
    h('label', { class: 'field toggle' }, h('span', null, label, hint ? h('small', { class: 'hint' }, hint) : null),
      h('input', { type: 'checkbox', checked: s[key], onchange: (e: Event) => save({ [key]: (e.target as HTMLInputElement).checked } as Partial<Settings>) }));
  const range = (label: string, key: 'autoAnswerSec' | 'maxReviews' | 'newPerDay' | 'threshold' | 'ttsRate' | 'ptRate', min: number, max: number, step: number, fmt: (v: number) => string) => {
    const out = h('output', null, fmt(s[key]));
    return h('label', { class: 'field' }, h('span', null, label, ' ', out),
      h('input', { type: 'range', min, max, step, value: String(s[key]), oninput: (e: Event) => { const v = Number((e.target as HTMLInputElement).value); out.textContent = fmt(v); save({ [key]: v } as Partial<Settings>); } }));
  };

  const meta = store.getMeta();
  const C = course();
  const lastLabel = (t: number) => rm('Ostatnia kopia: ', 'Último backup: ') + new Date(t).toLocaleString(C.nat);
  const lastBackup = h('p', { class: 'hint' }, meta.lastBackupAt ? lastLabel(meta.lastBackupAt) : rm('Nie zrobiono jeszcze kopii.', 'Ainda não foi feito nenhum backup.'));
  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', 'aria-label': rm('Wybierz plik kopii', 'Escolher arquivo de backup') }) as HTMLInputElement;
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files?.[0]; fileInput.value = '';
    if (!f) return;
    const r = await readBackupFile(f);
    if (!r.ok) { alert(rm('Nie można wczytać: ', 'Não deu para carregar: ') + r.error); return; }
    if (!confirm(rm(`Wczytać ${r.summary}?\n\nTo ZASTĄPI obecne postępy na tym urządzeniu.`, `Carregar ${r.summary}?\n\nIsso VAI SUBSTITUIR o progresso atual neste aparelho.`))) return;
    await applyBackup(r.data);
    toast(rm('Postępy wczytane ✓', 'Progresso carregado ✓'));
    location.hash = '#/';
  });

  const voiceInfo = h('p', { class: 'hint' }, rm('Sprawdzam lektora…', 'Verificando a voz…'));
  const offlineBox = h('div');
  recordingsReady().then((ok) => {
    voiceInfo.textContent = ok ? rm('Lektor PT: nagrania (ElevenLabs).', 'Voz em polonês: gravações (ElevenLabs).') : rm('Lektor PT: tymczasowy — głos systemowy iPhone’a (pt-BR). Nagrania z głosem z Nordeste dojdą później.', 'Voz em polonês: provisória — a voz do sistema do iPhone (pl-PL). As gravações chegam depois.');
    if (!ok) { offlineBox.append(h('p', { class: 'hint' }, rm('Apka i słówka działają offline po pierwszym otwarciu. Lektor tymczasowy (głos systemowy) też działa bez internetu; rozpoznawanie mowy na iPhonie potrzebuje internetu.', 'O app e as palavras funcionam offline depois da primeira abertura. A voz provisória também funciona sem internet; o reconhecimento de fala no iPhone precisa de internet.'))); return; }
    const status = h('p', { class: 'hint' }, rm('Nagrania zapisują się same przy pierwszym odtworzeniu. Wszystkie naraz to ok. 80 MB — najlepiej przez Wi‑Fi.', 'As gravações ficam salvas quando tocam pela primeira vez. Todas de uma vez dão uns 80 MB — melhor no Wi‑Fi.'));
    const btn = h('button', { class: 'btn', onclick: async () => {
      btn.setAttribute('disabled', '');
      const r = await downloadAll((d, t, f) => { status.textContent = rm(`Pobrano ${d} / ${t}${f ? ` (błędy: ${f})` : ''}`, `Baixadas ${d} / ${t}${f ? ` (erros: ${f})` : ''}`); });
      status.textContent = rm(`Gotowe: ${r.done} nagrań offline${r.failed ? `, nie udało się: ${r.failed}` : ''}.`, `Pronto: ${r.done} gravações offline${r.failed ? `, falharam: ${r.failed}` : ''}.`);
      btn.removeAttribute('disabled');
    } }, rm('⬇︎ Pobierz wszystkie nagrania offline', '⬇︎ Baixar todas as gravações offline'));
    offlineBox.append(btn, status);
  });

  // Kurs: napisy w obu językach, żeby każdy znalazł przełącznik.
  const COURSE_OPTS: [CourseId, string][] = [['pt', 'Radek: portugalski z Natal · português'], ['pl', 'Marina: Cebula Talk · polonês de Wrocław']];
  const courseBox = h('section', { class: 'card-box' }, h('h2', null, 'Kurs · Curso'),
    h('label', { class: 'field' }, h('span', null, rm('Czego się uczysz', 'O que você estuda')),
      h('select', { onchange: (e: Event) => {
        const id = (e.target as HTMLSelectElement).value as CourseId;
        if (id === courseId()) return;
        const ok = confirm(id === 'pl'
          ? 'Mudar para o Cebula Talk (polonês, Marina)?\nO app fica em português. O progresso de cada curso fica guardado separado.\n\nPrzełączyć na kurs polskiego (Mariny)?'
          : 'Przełączyć na kurs portugalskiego (Radka)?\nApka będzie po polsku. Postępy każdego kursu są zapisane osobno.\n\nMudar para o curso de português (Radek)?');
        if (ok) switchCourse(id); else (e.target as HTMLSelectElement).value = courseId();
      } }, ...COURSE_OPTS.map(([v, t]) => h('option', { value: v, selected: courseId() === v }, t)))),
    h('p', { class: 'hint' }, rm('Każdy kurs ma osobne postępy i kopie zapasowe.', 'Cada curso tem progresso e backup separados.')));

  root.append(h('main', { class: 'page settings' }, topbar(rm('Ustawienia', 'Ajustes')),
    h('section', { class: 'card-box' }, h('h2', null, rm('Fiszki', 'Cartões')),
      select(rm('Kierunek', 'Direção'), 'cardDir'), toggle(rm('Przykładowe zdania', 'Frases de exemplo'), 'showExamples'), toggle(rm('Wymowa po polsku', 'Pronúncia escrita em português'), 'showPron')),
    h('section', { class: 'card-box' }, h('h2', null, rm('Tryb Auto', 'Modo Auto')),
      range(rm('Czas na odpowiedź', 'Tempo para responder'), 'autoAnswerSec', 3, 8, 1, (v) => v + ' s'),
      select(rm('Kierunek', 'Direção'), 'autoDir'),
      toggle(rm('Czytaj też po angielsku', 'Ler também em inglês'), 'autoReadEnglish'),
      toggle(rm('Zdania przykładowe w aucie', 'Frases de exemplo no carro'), 'autoExamples'),
      toggle(rm('Tylko tryb słuchania', 'Só o modo ouvir'), 'autoListenOnly', rm('bez mikrofonu i oceniania', 'sem microfone e sem avaliação')),
      range(rm('Tempo lektora PL/EN', 'Velocidade da voz PT/EN'), 'ttsRate', 0.7, 1.3, 0.05, (v) => Math.round(v * 100) + '%'),
      range(rm('Tempo lektora PT (tymczasowego)', 'Velocidade da voz em polonês (provisória)'), 'ptRate', 0.6, 1.2, 0.05, (v) => Math.round(v * 100) + '%')),
    h('section', { class: 'card-box' }, h('h2', null, rm('Nauka', 'Estudo')),
      range(rm('Nowe słówka dziennie', 'Palavras novas por dia'), 'newPerDay', 5, 50, 5, (v) => String(v)),
      range(rm('Limit powtórek dziennie', 'Limite de revisões por dia'), 'maxReviews', 60, NO_LIMIT, 20, (v) => (v >= NO_LIMIT ? rm('bez limitu', 'sem limite') : String(v))),
      h('p', { class: 'hint' }, rm('Gdy czeka dużo powtórek, apka sama daje mniej nowych słówek, żeby zmieścić się w limicie.', 'Quando há muitas revisões, o app dá menos palavras novas para caber no limite.')),
      range(rm('Próg oceny wymowy', 'Rigor da avaliação da pronúncia'), 'threshold', 0.5, 0.95, 0.05, (v) => Math.round(v * 100) + '%'),
      voiceInfo),
    courseBox,
    h('section', { class: 'card-box' }, h('h2', null, 'Offline'), offlineBox),
    h('section', { class: 'card-box' }, h('h2', null, rm('Kopia zapasowa', 'Backup')),
      lastBackup,
      h('div', { class: 'row-btns' },
        h('button', { class: 'btn primary', onclick: async () => { const r = await exportBackup(); if (r !== 'cancelled') { toast(rm('Kopia zapisana ✓', 'Backup salvo ✓')); lastBackup.textContent = lastLabel(Date.now()); } } }, rm('⬆︎ Eksportuj postępy', '⬆︎ Exportar progresso')),
        h('button', { class: 'btn', onclick: () => fileInput.click() }, rm('⬇︎ Wczytaj postępy', '⬇︎ Carregar progresso')), fileInput),
      h('p', { class: 'hint' }, rm('Na iPhonie wybierz „Zachowaj w Plikach” → iCloud Drive. Wczytanie zastępuje postępy na tym urządzeniu.', 'No iPhone escolha „Salvar em Arquivos” → iCloud Drive. Carregar substitui o progresso neste aparelho.'))),
    h('section', { class: 'card-box' }, h('h2', null, rm('Diagnostyka', 'Diagnóstico')),
      h('a', { class: 'btn', href: '#/test' }, rm('Test dźwięku i mikrofonu', 'Teste de som e microfone'))),
    h('p', { class: 'hint center' }, rm('Papo Potiguar · dane zostają na tym urządzeniu', 'Cebula Talk · os dados ficam neste aparelho')),
  ));
};
export default settings;
