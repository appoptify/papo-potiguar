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
  // Numer bieżącego „przebiegu” (dialog, shadowing, role). Zmiana zakładki albo „Stop” go podbija,
  // więc stara pętla sama się kończy. Wcześniej powrót na tę samą zakładkę i ponowny „Start”
  // uruchamiał drugą pętlę obok pierwszej — dwa głosy naraz i mikrofon, który nie przestawał słuchać.
  let epoch = 0;
  let listening: AbortController | null = null;
  const halt = () => { epoch++; listening?.abort(); listening = null; stopSpeaking(); stopAudio(); };
  let finishing = false;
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
  function go(s: Stage) { halt(); stageCleanup?.(); stageCleanup = null; stage = s; renderTabs(); renderStage(); window.scrollTo(0, 0); }
  const nextStage = () => { const i = STAGES.findIndex(([s]) => s === stage); if (i < STAGES.length - 1) go(STAGES[i + 1][0]); else finish(); };

  async function finish() {
    if (finishing) return;
    finishing = true;
    try { await store.logDay({ lesson: lesson!.id }); } catch { /* zapis dnia nie może zablokować wyjścia */ }
    toast(rm('Lekcja ukończona ✓', 'Lição concluída ✓'));
    location.hash = fromPlan ? '#/plan' : '#/lekcje';
  }

  /** Przycisk ▶︎ Start / ■ Stop dla przebiegu etapu. run dostaje funkcję „czy dalej?”. */
  function runButton(label: string, run: (on: () => boolean) => Promise<void>) {
    let my = -1;
    const btn = h('button', { class: 'btn primary run-btn' }, label) as HTMLButtonElement;
    const idle = () => { btn.textContent = label; btn.classList.remove('running'); };
    btn.onclick = async () => {
      if (my === epoch) { halt(); idle(); highlight(-1); return; } // drugi dotyk = stop
      halt(); unlockAudio(); unlockSpeech();
      const me = (my = epoch);
      btn.textContent = rm('■ Stop', '■ Parar'); btn.classList.add('running');
      try { await run(() => alive && me === epoch); }
      finally { if (me === epoch) { my = -1; idle(); highlight(-1); } }
    };
    return btn;
  }
  const nextBtn = () => h('button', { class: 'btn', onclick: nextStage }, rm('Dalej →', 'Próximo →'));
  const scrollTo = (i: number) => (body.querySelector(`.line[data-i="${i}"]`) as HTMLElement | null)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

  function renderStage() {
    clear(body);
    if (stage === 'dialog') {
      const list = h('div', { class: 'dialog' }, ...lesson!.lines.map((l, i) => lineEl(l, i)));
      body.append(h('p', { class: 'hint' }, rm('Posłuchaj całego dialogu. Stuknij głośnik przy kwestii, żeby ją powtórzyć.', 'Ouça o diálogo inteiro. Toque no alto-falante de uma fala para ouvir de novo.')),
        h('div', { class: 'row-btns' },
          runButton(rm('▶︎ Odtwórz dialog', '▶︎ Ouvir o diálogo'), (on) => playLines(lesson!.lines, (i) => { highlight(i); if (i >= 0) scrollTo(i); }, on)),
          nextBtn()),
        list);
    } else if (stage === 'shadow') {
      const list = h('div', { class: 'dialog' }, ...lesson!.lines.map((l, i) => lineEl(l, i)));
      body.append(h('p', { class: 'hint' }, rm('Shadowing: po każdej kwestii jest pauza — powtórz na głos od razu, z tą samą melodią.', 'Shadowing: depois de cada fala tem uma pausa — repita em voz alta na hora, com a mesma melodia.')),
        h('div', { class: 'row-btns' },
          runButton(rm('▶︎ Start shadowingu', '▶︎ Começar o shadowing'), async (on) => {
            for (let i = 0; i < lesson!.lines.length && on(); i++) {
              const l = lesson!.lines[i];
              highlight(i); scrollTo(i);
              if (!(await sayT(l.t, l.audio, { pitch: l.speaker === 'A' ? 1 : 1.12 })) || !on()) break; // stuknięto inny głośnik
              await playSound('bip');
              await sleep(1200 + l.t.length * 70);
            }
          }),
          nextBtn()),
        list);
    } else if (stage === 'role') {
      const list = h('div', { class: 'dialog' });
      const status = h('div', { class: 'drill-result', 'aria-live': 'polite' });
      body.append(h('p', { class: 'hint' }, rm(`Ty mówisz kwestie „${lesson!.speakers?.B ?? 'B'}”. Apka czyta resztę. Po sygnale powiedz swoją kwestię po portugalsku.`, `Você fala as falas de „${lesson!.speakers?.B ?? 'B'}”. O app lê o resto. Depois do sinal, diga a sua fala em polonês.`)),
        h('div', { class: 'row-btns' },
          runButton(rm('▶︎ Start', '▶︎ Começar'), async (on) => {
            clear(list); status.textContent = ''; status.className = 'drill-result';
            for (let i = 0; i < lesson!.lines.length && on(); i++) {
              const l = lesson!.lines[i];
              if (l.speaker !== 'B') {
                list.append(lineEl(l, i)); highlight(i); scrollTo(i);
                await sayT(l.t, l.audio);
                continue;
              }
              const el = lineEl(l, i, true); list.append(el); highlight(i); scrollTo(i);
              await playSound('bip');
              if (!on()) break;
              if (sttSupported()) {
                status.className = 'drill-result'; status.replaceChildren(icon('mic'), rm(' Chwila…', ' Espera…'));
                const ctl = (listening = new AbortController());
                const r = await sayAndCheck(C.tgt, [l.t], { threshold: Math.min(0.6, store.getSettings().threshold), timeoutMs: 6000, signal: ctl.signal, onReady: () => { if (on()) status.replaceChildren(icon('mic'), rm(' Twoja kolej — mów', ' Sua vez — fale')); }, onInterim: (t) => { if (on()) status.replaceChildren(icon('mic'), ' ' + t); } });
                if (!on()) break;
                status.textContent = r.message; status.className = 'drill-result ' + (r.ok ? 'ok' : 'bad');
                await playSound(r.ok ? 'ok' : 'err');
              } else { status.textContent = rm('Powiedz na głos…', 'Fale em voz alta…'); await sleep(2500 + l.t.length * 60); }
              if (!on()) break;
              el.querySelector('.line-pt')?.classList.remove('hidden');
              await sayT(l.t, l.audio, { pitch: 1.12 });
              await sleep(600);
            }
            if (on()) { status.textContent = rm('Koniec dialogu. Możesz powtórzyć albo przejść dalej.', 'Fim do diálogo. Você pode repetir ou seguir em frente.'); status.className = 'drill-result'; }
          }),
          nextBtn()),
        status, list);
    } else {
      stageCleanup = mountDrill(body, lesson!, finish);
    }
  }

  root.append(h('main', { class: 'page lesson' }, topbar(lesson.title, back),
    h('p', { class: 'situation' }, '' + lesson.situation), tabs, body));
  renderTabs(); renderStage();
  return () => { alive = false; halt(); stageCleanup?.(); };
};
