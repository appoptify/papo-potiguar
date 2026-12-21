/** Lista lekcji i odtwarzacz lekcji: dialog → shadowing → odgrywanie ról → dryl (SPEC 2.4). */
import { h, clear, sleep } from '../lib/dom';
import { icon } from '../lib/icons';
import type { View } from '../router';
import { topbar, toast } from './ui';
import * as store from '../lib/store';
import { loadLessons, loadWords } from '../lib/data';
import { isUnlocked, completedLessons, progressRank } from '../lib/lessons';
import { sayT } from '../lib/voice';
import { course, rm } from '../lib/course';
import { stopSpeaking, unlockSpeech } from '../lib/tts';
import { playSound, unlockAudio, stopAudio } from '../lib/audio';
import { sayAndCheck } from '../lib/speech-check';
import { sttSupported } from '../lib/stt';
import { mountDrill, playLines } from './drill';
import type { Lesson } from '../lib/types';

export const lessonList: View = async (root) => {
  await store.load();
  const [lessons, words] = await Promise.all([loadLessons(), loadWords()]);
  const rank = progressRank(words);
  const done = completedLessons();
  root.append(h('main', { class: 'page' }, topbar(rm('Lekcje', 'Lições')),
    lessons.length ? null : h('p', { class: 'muted' }, rm('Brak lekcji.', 'Nenhuma lição.')),
    h('p', { class: 'hint' }, rm(`Lekcje odblokowują się wraz ze słówkami (poznane: ${store.introducedCount()}).`, `As lições vão abrindo conforme você aprende palavras (aprendidas: ${store.introducedCount()}).`)),
    h('ol', { class: 'lesson-list' }, ...lessons.map((l, i) => {
      const open = isUnlocked(l, rank, i);
      return h('li', null, open
        ? h('a', { class: 'lesson-item' + (done.has(l.id) ? ' done' : ''), href: `#/lekcja?id=${l.id}` },
            h('span', { class: 'lesson-num' }, done.has(l.id) ? '✓' : String(i + 1)),
            h('span', { class: 'lesson-txt' }, h('strong', null, l.title), h('small', null, l.situation)))
        : h('div', { class: 'lesson-item locked', 'aria-disabled': 'true' },
            h('span', { class: 'lesson-num' }, icon('lock')),
            h('span', { class: 'lesson-txt' }, h('strong', null, l.title), h('small', null, rm(`odblokuje się po ${l.requires_rank} słówkach`, `abre depois de ${l.requires_rank} palavras`)))));
    }))));
};

type Stage = 'dialog' | 'shadow' | 'role' | 'drill';
const stages = (): [Stage, string][] => [['dialog', rm('1. Dialog', '1. Diálogo')], ['shadow', '2. Shadowing'], ['role', rm('3. Role', '3. Papéis')], ['drill', rm('4. Dryl', '4. Treino')]];

export const lessonPlayer: View = async (root, params) => {
  await store.load();
  const lessons = await loadLessons();
  const lesson = lessons.find((l) => l.id === params.get('id'));
  const fromPlan = params.get('plan') === '1';
  const C = course();
  const STAGES = stages();
  if (!lesson) { root.append(h('main', { class: 'page' }, topbar(rm('Lekcja', 'Lição'), '#/lekcje'), h('p', null, rm('Nie znaleziono lekcji.', 'Lição não encontrada.')))); return; }
  const showPron = store.getSettings().showPron;
  let alive = true;
  let stage: Stage = (params.get('etap') as Stage) || 'dialog';
  let stageCleanup: (() => void) | null = null;
  const body = h('div');
  const tabs = h('nav', { class: 'tabs', role: 'tablist' });
  const back = fromPlan ? '#/plan' : '#/lekcje';

  const lineEl = (l: Lesson['lines'][number], i: number, hidePt = false) => h('div', { class: 'line line-' + l.speaker, 'data-i': String(i) },
    h('div', { class: 'line-who' }, lesson.speakers?.[l.speaker] ?? l.speaker),
    h('div', { class: 'line-pt' + (hidePt ? ' hidden' : ''), lang: C.tgt }, l.t, ' ', h('button', { class: 'icon-btn small', 'aria-label': rm('Odtwórz kwestię', 'Ouvir a fala'), onclick: () => sayT(l.t, l.audio, { pitch: l.speaker === 'A' ? 1 : 1.12 }) }, icon('speaker'))),
    showPron && !hidePt ? h('div', { class: 'line-pron' }, l.pron) : null,
    h('div', { class: 'line-pl', lang: C.nat }, l.n));
  const highlight = (i: number) => body.querySelectorAll('.line').forEach((el) => el.classList.toggle('active', (el as HTMLElement).dataset.i === String(i)));

  function renderTabs() {
    clear(tabs);
    for (const [id, label] of STAGES) tabs.append(h('button', { class: 'tab' + (stage === id ? ' on' : ''), role: 'tab', 'aria-selected': String(stage === id), onclick: () => go(id) }, label));
  }
  function go(s: Stage) { stopSpeaking(); stopAudio(); stageCleanup?.(); stageCleanup = null; stage = s; renderTabs(); renderStage(); }
  const nextStage = () => { const i = STAGES.findIndex(([s]) => s === stage); if (i < STAGES.length - 1) go(STAGES[i + 1][0]); else finish(); };

  async function finish() {
    await store.logDay({ lesson: lesson!.id });
    toast(rm('Lekcja ukończona ✓', 'Lição concluída ✓'));
    location.hash = fromPlan ? '#/plan' : '#/lekcje';
  }

  function renderStage() {
    clear(body);
    if (stage === 'dialog') {
      let playing = false;
      const list = h('div', { class: 'dialog' }, ...lesson!.lines.map((l, i) => lineEl(l, i)));
      body.append(h('p', { class: 'hint' }, rm('Posłuchaj całego dialogu. Stuknij głośnik przy kwestii, żeby ją powtórzyć.', 'Ouça o diálogo inteiro. Toque no alto-falante de uma fala para ouvir de novo.')),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn primary', onclick: async () => { if (playing) return; playing = true; unlockAudio(); unlockSpeech(); await playLines(lesson!.lines, highlight, () => alive && stage === 'dialog'); playing = false; } }, rm('▶︎ Odtwórz dialog', '▶︎ Ouvir o diálogo')),
          h('button', { class: 'btn', onclick: nextStage }, rm('Dalej →', 'Próximo →'))),
        list);
    } else if (stage === 'shadow') {
      let running = false;
      const list = h('div', { class: 'dialog' }, ...lesson!.lines.map((l, i) => lineEl(l, i)));
      body.append(h('p', { class: 'hint' }, rm('Shadowing: po każdej kwestii jest pauza — powtórz na głos od razu, z tą samą melodią.', 'Shadowing: depois de cada fala tem uma pausa — repita em voz alta na hora, com a mesma melodia.')),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn primary', onclick: async () => {
            if (running) return; running = true; unlockAudio(); unlockSpeech();
            for (let i = 0; i < lesson!.lines.length && alive && stage === 'shadow'; i++) {
              const l = lesson!.lines[i];
              highlight(i);
              if (!(await sayT(l.t, l.audio, { pitch: l.speaker === 'A' ? 1 : 1.12 }))) break; // stuknięto inny głośnik
              await playSound('bip');
              await sleep(1200 + l.t.length * 70);
            }
            highlight(-1); running = false;
          } }, rm('▶︎ Start shadowingu', '▶︎ Começar o shadowing')),
          h('button', { class: 'btn', onclick: nextStage }, rm('Dalej →', 'Próximo →'))),
        list);
    } else if (stage === 'role') {
      const list = h('div', { class: 'dialog' });
      const status = h('div', { class: 'drill-result', 'aria-live': 'polite' });
      let running = false;
      body.append(h('p', { class: 'hint' }, rm(`Ty mówisz kwestie „${lesson!.speakers?.B ?? 'B'}”. Apka czyta resztę. Po sygnale powiedz swoją kwestię po portugalsku.`, `Você fala as falas de „${lesson!.speakers?.B ?? 'B'}”. O app lê o resto. Depois do sinal, diga a sua fala em polonês.`)),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn primary', onclick: async () => {
            if (running) return; running = true; unlockAudio(); unlockSpeech(); clear(list);
            for (let i = 0; i < lesson!.lines.length && alive && stage === 'role'; i++) {
              const l = lesson!.lines[i];
              if (l.speaker !== 'B') {
                list.append(lineEl(l, i)); highlight(i);
                await sayT(l.t, l.audio);
                continue;
              }
              const el = lineEl(l, i, true); list.append(el); highlight(i);
              el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
              await playSound('bip');
              if (sttSupported()) {
                status.replaceChildren(icon('mic'), rm(' Chwila…', ' Espera…'));
                const r = await sayAndCheck(C.tgt, [l.t], { threshold: Math.min(0.6, store.getSettings().threshold), timeoutMs: 6000, onReady: () => status.replaceChildren(icon('mic'), rm(' Twoja kolej — mów', ' Sua vez — fale')), onInterim: (t) => { status.replaceChildren(icon('mic'), ' ' + t); } });
                status.textContent = r.message; status.className = 'drill-result ' + (r.ok ? 'ok' : 'bad');
                await playSound(r.ok ? 'ok' : 'err');
              } else { status.textContent = rm('Powiedz na głos…', 'Fale em voz alta…'); await sleep(2500 + l.t.length * 60); }
              el.querySelector('.line-pt')?.classList.remove('hidden');
              await sayT(l.t, l.audio, { pitch: 1.12 });
              await sleep(600);
            }
            highlight(-1); running = false; status.textContent = rm('Koniec dialogu. Możesz powtórzyć albo przejść dalej.', 'Fim do diálogo. Você pode repetir ou seguir em frente.'); status.className = 'drill-result';
          } }, rm('▶︎ Start', '▶︎ Começar')),
          h('button', { class: 'btn', onclick: nextStage }, rm('Dalej →', 'Próximo →'))),
        status, list);
    } else {
      stageCleanup = mountDrill(body, lesson!, finish);
    }
  }

  root.append(h('main', { class: 'page lesson' }, topbar(lesson.title, back),
    h('p', { class: 'situation' }, '' + lesson.situation), tabs, body));
  renderTabs(); renderStage();
  return () => { alive = false; stageCleanup?.(); stopSpeaking(); stopAudio(); };
};
