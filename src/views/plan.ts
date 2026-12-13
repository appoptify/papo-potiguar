/** Plan dnia (METODYKA 2): apka prowadzi przez etapy; co 5. dzień nauki — powtórka. */
import { h, clear } from '../lib/dom';
import { icon } from '../lib/icons';
import type { View } from '../router';
import { topbar } from './ui';
import * as store from '../lib/store';
import { kvGet, kvSet } from '../lib/db';
import { ymd } from '../lib/dates';
import { loadWords, loadLessons, wordById } from '../lib/data';
import { nextLesson, lastCompleted, progressRank } from '../lib/lessons';
import { mountFlashcards } from './flashcards';
import { mountDrill } from './drill';
import { mountGame, GAMES } from './games';
import { sayPt } from '../lib/voice';
import { sayAndCheck, keywordScore } from '../lib/speech-check';
import { sttSupported } from '../lib/stt';
import { stopSpeaking, unlockSpeech } from '../lib/tts';
import { unlockAudio, playSound } from '../lib/audio';
import { BASE_URL } from './base';
import type { Lesson, Word } from '../lib/types';

interface Step { id: string; title: string; min: number; desc: string; run?: (host: HTMLElement, done: () => void) => Promise<(() => void) | void> | (() => void) | void; href?: string; auto?: () => boolean }
interface Challenge { id: string; requires_rank: number; pt: string; pl: string; pron_pl: string; keywords: string[]; example: string }

const plan: View = async (root) => {
  await store.load();
  const [words, lessons] = await Promise.all([loadWords(), loadLessons()]);
  const key = 'plan:' + ymd();
  const done = new Set<string>((await kvGet<string[]>(key)) || []);
  const markDone = async (id: string) => { done.add(id); await kvSet(key, [...done]); };
  const reviewDay = store.isReviewDay();
  const today = store.today();
  const rank = progressRank(words);
  const lesson = nextLesson(lessons, Math.max(rank, 25));
  if (lesson && today.lessons.includes(lesson.id)) done.add('lesson');
  let cleanup: (() => void) | void;

  const flash = (opts: Parameters<typeof mountFlashcards>[1]) => (host: HTMLElement, finish: () => void) =>
    mountFlashcards(host, { ...opts, embedded: true, onDone: () => finish() });

  const warmupItems = () => store.allCards().filter((c) => c.reps > 0 && c.dir === 'pl2pt').sort((a, b) => b.stability - a.stability).slice(0, 5).map((c) => ({ wordId: c.wordId, dir: c.dir }));
  const reviewItems = () => { const d = store.dueCards('mixed'); return [...d.filter((c) => c.dir === 'pl2pt'), ...d.filter((c) => c.dir === 'pt2pl')].map((c) => ({ wordId: c.wordId, dir: c.dir })); };

  const steps: Step[] = [];
  steps.push({ id: 'warmup', title: 'Rozgrzewka', min: 3, desc: '5 łatwych powtórek i powitanie',
    auto: () => warmupItems().length === 0,
    run: async (host, finish) => { sayPt('Oi, Radek! Bora esquentar?'); return flash({ mode: 'review', items: warmupItems() })(host, finish); } });
  steps.push({ id: 'review', title: 'Powtórki należne', min: 12, desc: 'Fiszki SRS — najpierw PL/EN → PT', auto: () => reviewItems().length === 0,
    run: (host, finish) => flash({ mode: 'review', items: reviewItems() })(host, finish) });
  if (!reviewDay) {
    steps.push({ id: 'new', title: 'Nowe słówka', min: 18,
      desc: today.autoNew > 0 ? 'Zrobione dziś w aucie ✓ — więcej lekcji zamiast tego' : `${store.newLeftToday()} nowych w porcjach po 10: poznaj → rozpoznaj → powiedz`,
      auto: () => today.autoNew > 0 || store.newLeftToday() === 0,
      run: (host, finish) => {
        let portion = 0;
        let inner: (() => void) | null = null;
        const runPortion = async () => {
          portion++;
          clear(host);
          host.append(h('p', { class: 'hint' }, `Porcja ${portion} z 3`));
          const sub = h('div'); host.append(sub);
          inner = await mountFlashcards(sub, { mode: 'new', dir: 'mixed', maxNew: 10, embedded: true, onDone: () => {
            if (portion < 3 && store.newLeftToday() > 0) setTimeout(runPortion, 50); else finish();
          } });
        };
        runPortion();
        return () => inner?.();
      } });
  } else {
    steps.push({ id: 'hard', title: 'Trudne słówka', min: 10, desc: 'Słówka z największą liczbą pomyłek', auto: () => store.hardCards(20).length === 0,
      run: (host, finish) => flash({ mode: 'review', items: store.hardCards(20).map((c) => ({ wordId: c.wordId, dir: c.dir })) })(host, finish) });
  }
  if (lesson && !reviewDay) {
    steps.push({ id: 'drill', title: 'Dryl wzorca', min: 8, desc: `„${lesson.pattern}” — z lekcji „${lesson.title_pl}”`,
      run: (host, finish) => mountDrill(host, lesson, finish) });
    steps.push({ id: 'lesson', title: 'Lekcja-dialog', min: 10, desc: `${lesson.title_pl} — ${lesson.situation}`, href: `#/lekcja?id=${lesson.id}&plan=1` });
  }
  if (reviewDay) {
    const last = lastCompleted(lessons, 2);
    last.forEach((l: Lesson, i) => steps.push({ id: 'relesson' + i, title: 'Powtórka dialogu', min: 6, desc: l.title_pl, href: `#/lekcja?id=${l.id}&plan=1&etap=role` }));
  }
  {
    const g = GAMES[(store.studyDayNumber() - 1) % GAMES.length];
    steps.push({ id: 'game', title: 'Mini-gra: ' + g.title, min: 4, desc: g.desc + ' (codziennie inna gra)', run: (host, finish) => mountGame(host, g.id, finish) });
  }
  steps.push({ id: 'speak', title: 'Wyzwanie mówienia', min: 3, desc: '3 pytania po portugalsku — odpowiedz pełnym zdaniem', run: (host, finish) => runChallenge(host, rank, finish) });
  steps.push({ id: 'end', title: 'Zwroty dnia', min: 2, desc: '3–5 zwrotów do zapamiętania', run: (host, finish) => runEnd(host, words, finish) });

  // Etapy bez treści (np. brak powtórek) oznaczamy od razu jako zrobione.
  for (const s of steps) if (!done.has(s.id) && s.auto?.()) await markDone(s.id);

  const listEl = h('ol', { class: 'plan-steps' });
  const runner = h('div', { class: 'plan-runner' });
  const header = h('div', { class: 'card-box plan-head' });

  function renderList() {
    cleanup?.(); cleanup = undefined;
    clear(runner); clear(listEl); clear(header);
    listEl.classList.remove('hidden');
    const next = steps.find((s) => !done.has(s.id));
    const left = steps.filter((s) => !done.has(s.id)).reduce((a, s) => a + s.min, 0);
    header.append(
      h('h2', null, reviewDay ? 'Dzień powtórki' : 'Plan na dziś'),
      h('p', { class: 'hint' }, reviewDay ? 'Co 5. dzień nauki: zero nowych słówek — powtórki, trudne słowa i ostatnie dialogi.' : `Zostało ok. ${left} min. Możesz przerwać i wrócić — apka zapamięta, gdzie jesteś.`),
      next ? h('button', { class: 'btn primary big', onclick: () => open(next) }, `▶︎ ${done.size ? 'Dalej' : 'Zaczynamy'}: ${next.title}`)
        : h('div', { class: 'center' }, h('p', null, h('strong', null, 'Tudo feito! Na dziś wszystko. Tá massa!')), h('a', { class: 'btn', href: '#/' }, 'Na start')));
    for (const s of steps) {
      const isDone = done.has(s.id);
      listEl.append(h('li', { class: 'plan-step' + (isDone ? ' done' : '') + (s === next ? ' next' : '') },
        h('button', { class: 'plan-step-btn', onclick: () => open(s) },
          h('span', { class: 'plan-check' }, isDone ? '✓' : '○'),
          h('span', { class: 'plan-txt' }, h('strong', null, s.title), h('small', null, s.desc)),
          h('span', { class: 'plan-min' }, `${s.min} min`))));
    }
  }

  async function open(s: Step) {
    unlockAudio(); unlockSpeech();
    if (s.href) { await markDone(s.id); location.hash = s.href; return; }
    listEl.classList.add('hidden'); clear(header);
    header.append(h('div', { class: 'plan-run-head' }, h('button', { class: 'btn small', onclick: () => { stopSpeaking(); renderList(); } }, '← Plan'), h('strong', null, s.title)));
    clear(runner);
    const host = h('div'); runner.append(host);
    cleanup = await s.run?.(host, async () => { await markDone(s.id); stopSpeaking(); renderList(); });
  }

  root.append(h('main', { class: 'page plan' }, topbar('Plan dnia'), header, runner, listEl));
  renderList();
  return () => { cleanup?.(); stopSpeaking(); };
};
export default plan;

async function runChallenge(host: HTMLElement, rank: number, finish: () => void) {
  let all: Challenge[] = [];
  try { all = await (await fetch(BASE_URL + 'data/challenges.json')).json(); } catch { /* offline bez cache */ }
  const pool = all.filter((c) => c.requires_rank <= Math.max(rank, 1));
  const start = new Date().getDate() % Math.max(1, pool.length);
  const qs = [0, 1, 2].map((k) => pool[(start + k) % pool.length]).filter((c, i, a) => c && a.indexOf(c) === i);
  let i = 0;
  const render = () => {
    clear(host);
    if (i >= qs.length) { host.append(h('div', { class: 'card-box center' }, h('h2', null, 'Arretado!'), h('button', { class: 'btn primary big', onclick: finish }, 'Dalej →'))); return; }
    const q = qs[i];
    const res = h('div', { class: 'drill-result', 'aria-live': 'polite' });
    const example = h('div', { class: 'hint hidden' }, 'Przykładowa odpowiedź: ', h('strong', { lang: 'pt-BR' }, q.example), ' ', h('button', { class: 'icon-btn small', 'aria-label': 'Odtwórz', onclick: () => sayPt(q.example) }, icon('speaker')));
    const mic = h('button', { class: 'btn primary', onclick: async () => {
      mic.replaceChildren(icon('mic'), ' Chwila…');
      const r = await sayAndCheck('pt-BR', [q.example], { threshold: 2, timeoutMs: 7000, onReady: () => mic.replaceChildren(icon('mic'), ' Mów teraz'), onInterim: (t) => { res.replaceChildren(icon('mic'), ' ' + t); } });
      mic.replaceChildren(icon('mic'), ' Odpowiedz');
      if (!r.heard) { res.textContent = r.message; return; }
      const ok = keywordScore(r.heard, q.keywords) > 0 || r.heard.split(' ').length >= 3;
      playSound(ok ? 'ok' : 'err');
      res.textContent = (ok ? '✓ Tá massa! Usłyszałem: ' : '✗ Spróbuj pełnym zdaniem. Usłyszałem: ') + `„${r.heard}”`;
      res.className = 'drill-result ' + (ok ? 'ok' : 'bad');
      example.classList.remove('hidden');
    } }, icon('mic'), ' Odpowiedz');
    host.append(h('div', { class: 'card-box drill-card' },
      h('div', { class: 'muted' }, `Pytanie ${i + 1} / ${qs.length}`),
      h('div', { class: 'drill-pt', lang: 'pt-BR' }, q.pt, ' ', h('button', { class: 'icon-btn small', 'aria-label': 'Odtwórz pytanie', onclick: () => sayPt(q.pt) }, icon('speaker'))),
      h('div', { class: 'line-pron' }, q.pron_pl), h('div', { class: 'hint' }, q.pl),
      res, example,
      h('div', { class: 'row-btns' }, sttSupported() ? mic : null,
        h('button', { class: 'btn', onclick: () => { example.classList.remove('hidden'); sayPt(q.example); } }, icon('eye'), ' Podpowiedź'),
        h('button', { class: 'btn teal', onclick: () => { stopSpeaking(); i++; render(); } }, 'Dalej →'))));
    sayPt(q.pt);
  };
  render();
}

async function runEnd(host: HTMLElement, words: Word[], finish: () => void) {
  const since = new Date(); since.setHours(0, 0, 0, 0);
  const todays = store.allCards().filter((c) => (c.last_review ?? 0) >= since.getTime() && c.reps <= 4).map((c) => c.wordId);
  const uniq = [...new Set(todays)];
  const list: Word[] = [];
  for (const id of uniq) { const w = await wordById(id); if (w) list.push(w); }
  list.sort((a, b) => (a.kind === 'phrase' ? -1 : 1) - (b.kind === 'phrase' ? -1 : 1) || (a.region === 'geral' ? 1 : -1));
  const pick = (list.length ? list : words.slice(0, 5)).slice(0, 5);
  host.append(h('div', { class: 'card-box' },
    h('h2', null, 'Zwroty dnia'),
    h('ul', { class: 'phrases' }, ...pick.map((w) => h('li', null,
      h('div', { class: 'drill-pt', lang: 'pt-BR' }, w.pt, ' ', h('button', { class: 'icon-btn small', 'aria-label': 'Odtwórz', onclick: () => sayPt(w.pt, w.audio) }, icon('speaker'))),
      h('div', { class: 'line-pron' }, w.pron_pl), h('div', { class: 'hint' }, `${w.pl} · ${w.en}`)))),
    h('button', { class: 'btn primary big', onclick: finish }, 'Koniec na dziś ✓')));
}
