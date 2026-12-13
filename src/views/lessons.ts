/** Lista lekcji i odtwarzacz lekcji: dialog → shadowing → odgrywanie ról → dryl (SPEC 2.4). */
import { h, clear, sleep } from '../lib/dom';
import { icon } from '../lib/icons';
import type { View } from '../router';
import { topbar, toast } from './ui';
import * as store from '../lib/store';
import { loadLessons, loadWords } from '../lib/data';
import { isUnlocked, completedLessons, progressRank } from '../lib/lessons';
import { sayPt } from '../lib/voice';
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
  root.append(h('main', { class: 'page' }, topbar('Lekcje'),
    lessons.length ? null : h('p', { class: 'muted' }, 'Brak lekcji.'),
    h('p', { class: 'hint' }, `Lekcje odblokowują się wraz ze słówkami (poznane: ${store.introducedCount()}).`),
    h('ol', { class: 'lesson-list' }, ...lessons.map((l, i) => {
      const open = isUnlocked(l, rank, i);
      return h('li', null, open
        ? h('a', { class: 'lesson-item' + (done.has(l.id) ? ' done' : ''), href: `#/lekcja?id=${l.id}` },
            h('span', { class: 'lesson-num' }, done.has(l.id) ? '✓' : String(i + 1)),
            h('span', { class: 'lesson-txt' }, h('strong', null, l.title_pl), h('small', null, l.situation)))
        : h('div', { class: 'lesson-item locked', 'aria-disabled': 'true' },
            h('span', { class: 'lesson-num' }, icon('lock')),
            h('span', { class: 'lesson-txt' }, h('strong', null, l.title_pl), h('small', null, `odblokuje się po ${l.requires_rank} słówkach`))));
    }))));
};

type Stage = 'dialog' | 'shadow' | 'role' | 'drill';
const STAGES: [Stage, string][] = [['dialog', '1. Dialog'], ['shadow', '2. Shadowing'], ['role', '3. Role'], ['drill', '4. Dryl']];

export const lessonPlayer: View = async (root, params) => {
  await store.load();
  const lessons = await loadLessons();
  const lesson = lessons.find((l) => l.id === params.get('id'));
  const fromPlan = params.get('plan') === '1';
  if (!lesson) { root.append(h('main', { class: 'page' }, topbar('Lekcja', '#/lekcje'), h('p', null, 'Nie znaleziono lekcji.'))); return; }
  const showPron = store.getSettings().showPron;
  let alive = true;
  let stage: Stage = (params.get('etap') as Stage) || 'dialog';
  let stageCleanup: (() => void) | null = null;
  const body = h('div');
  const tabs = h('nav', { class: 'tabs', role: 'tablist' });
  const back = fromPlan ? '#/plan' : '#/lekcje';

  const lineEl = (l: Lesson['lines'][number], i: number, hidePt = false) => h('div', { class: 'line line-' + l.speaker, 'data-i': String(i) },
    h('div', { class: 'line-who' }, lesson.speakers?.[l.speaker] ?? l.speaker),
    h('div', { class: 'line-pt' + (hidePt ? ' hidden' : ''), lang: 'pt-BR' }, l.pt, ' ', h('button', { class: 'icon-btn small', 'aria-label': 'Odtwórz kwestię', onclick: () => sayPt(l.pt, l.audio, { pitch: l.speaker === 'A' ? 1 : 1.12 }) }, icon('speaker'))),
    showPron && !hidePt ? h('div', { class: 'line-pron' }, l.pron_pl) : null,
    h('div', { class: 'line-pl' }, l.pl));
  const highlight = (i: number) => body.querySelectorAll('.line').forEach((el) => el.classList.toggle('active', (el as HTMLElement).dataset.i === String(i)));

  function renderTabs() {
    clear(tabs);
    for (const [id, label] of STAGES) tabs.append(h('button', { class: 'tab' + (stage === id ? ' on' : ''), role: 'tab', 'aria-selected': String(stage === id), onclick: () => go(id) }, label));
  }
  function go(s: Stage) { stopSpeaking(); stopAudio(); stageCleanup?.(); stageCleanup = null; stage = s; renderTabs(); renderStage(); }
  const nextStage = () => { const i = STAGES.findIndex(([s]) => s === stage); if (i < STAGES.length - 1) go(STAGES[i + 1][0]); else finish(); };

  async function finish() {
    await store.logDay({ lesson: lesson!.id });
    toast('Lekcja ukończona ✓');
    location.hash = fromPlan ? '#/plan' : '#/lekcje';
  }

  function renderStage() {
    clear(body);
    if (stage === 'dialog') {
      let playing = false;
      const list = h('div', { class: 'dialog' }, ...lesson!.lines.map((l, i) => lineEl(l, i)));
      body.append(h('p', { class: 'hint' }, 'Posłuchaj całego dialogu. Stuknij głośnik przy kwestii, żeby ją powtórzyć.'),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn primary', onclick: async () => { if (playing) return; playing = true; unlockAudio(); unlockSpeech(); await playLines(lesson!.lines, highlight, () => alive && stage === 'dialog'); playing = false; } }, '▶︎ Odtwórz dialog'),
          h('button', { class: 'btn', onclick: nextStage }, 'Dalej →')),
        list);
    } else if (stage === 'shadow') {
      let running = false;
      const list = h('div', { class: 'dialog' }, ...lesson!.lines.map((l, i) => lineEl(l, i)));
      body.append(h('p', { class: 'hint' }, 'Shadowing: po każdej kwestii jest pauza — powtórz na głos od razu, z tą samą melodią.'),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn primary', onclick: async () => {
            if (running) return; running = true; unlockAudio(); unlockSpeech();
            for (let i = 0; i < lesson!.lines.length && alive && stage === 'shadow'; i++) {
              const l = lesson!.lines[i];
              highlight(i);
              await sayPt(l.pt, l.audio, { pitch: l.speaker === 'A' ? 1 : 1.12 });
              await playSound('bip');
              await sleep(1200 + l.pt.length * 70);
            }
            highlight(-1); running = false;
          } }, '▶︎ Start shadowingu'),
          h('button', { class: 'btn', onclick: nextStage }, 'Dalej →')),
        list);
    } else if (stage === 'role') {
      const list = h('div', { class: 'dialog' });
      const status = h('div', { class: 'drill-result', 'aria-live': 'polite' });
      let running = false;
      body.append(h('p', { class: 'hint' }, `Ty mówisz kwestie „${lesson!.speakers?.B ?? 'B'}”. Apka czyta resztę. Po sygnale powiedz swoją kwestię po portugalsku.`),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn primary', onclick: async () => {
            if (running) return; running = true; unlockAudio(); unlockSpeech(); clear(list);
            for (let i = 0; i < lesson!.lines.length && alive && stage === 'role'; i++) {
              const l = lesson!.lines[i];
              if (l.speaker !== 'B') {
                list.append(lineEl(l, i)); highlight(i);
                await sayPt(l.pt, l.audio);
                continue;
              }
              const el = lineEl(l, i, true); list.append(el); highlight(i);
              el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
              await playSound('bip');
              if (sttSupported()) {
                status.replaceChildren(icon('mic'), ' Chwila…');
                const r = await sayAndCheck('pt-BR', [l.pt], { threshold: Math.min(0.6, store.getSettings().threshold), timeoutMs: 6000, onReady: () => status.replaceChildren(icon('mic'), ' Twoja kolej — mów'), onInterim: (t) => { status.replaceChildren(icon('mic'), ' ' + t); } });
                status.textContent = r.message; status.className = 'drill-result ' + (r.ok ? 'ok' : 'bad');
                await playSound(r.ok ? 'ok' : 'err');
              } else { status.textContent = 'Powiedz na głos…'; await sleep(2500 + l.pt.length * 60); }
              el.querySelector('.line-pt')?.classList.remove('hidden');
              await sayPt(l.pt, l.audio, { pitch: 1.12 });
              await sleep(600);
            }
            highlight(-1); running = false; status.textContent = 'Koniec dialogu. Możesz powtórzyć albo przejść dalej.'; status.className = 'drill-result';
          } }, '▶︎ Start'),
          h('button', { class: 'btn', onclick: nextStage }, 'Dalej →')),
        status, list);
    } else {
      stageCleanup = mountDrill(body, lesson!, finish);
    }
  }

  root.append(h('main', { class: 'page lesson' }, topbar(lesson.title_pl, back),
    h('p', { class: 'situation' }, '' + lesson.situation), tabs, body));
  renderTabs(); renderStage();
  return () => { alive = false; stageCleanup?.(); stopSpeaking(); stopAudio(); };
};
