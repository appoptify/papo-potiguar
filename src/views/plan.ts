/** Plan dnia (METODYKA 2): apka prowadzi przez etapy; co 5. dzień nauki — powtórka. */
import { h, clear } from '../lib/dom';
import { icon } from '../lib/icons';
import type { View } from '../router';
import { topbar } from './ui';
import * as store from '../lib/store';
import { kvGet, kvSet } from '../lib/db';
import { ymd, DAY } from '../lib/dates';
import { loadWords, loadLessons, loadChallenges, wordById } from '../lib/data';
import { nextLesson, lastCompleted, progressRank } from '../lib/lessons';
import { mountFlashcards } from './flashcards';
import { mountDrill } from './drill';
import { mountGame, GAMES } from './games';
import { sayT } from '../lib/voice';
import { course, rm } from '../lib/course';
import { sayAndCheck, keywordScore } from '../lib/speech-check';
import { sttSupported } from '../lib/stt';
import { stopSpeaking, unlockSpeech } from '../lib/tts';
import { unlockAudio, playSound } from '../lib/audio';
import type { Challenge, Lesson, Word } from '../lib/types';

interface Step { id: string; title: string; min: number; desc: string; run?: (host: HTMLElement, done: () => void) => Promise<(() => void) | void> | (() => void) | void; href?: string; auto?: () => boolean }

const plan: View = async (root) => {
  await store.load();
  const [words, lessons] = await Promise.all([loadWords(), loadLessons()]);
  const key = 'plan:' + ymd();
  const done = new Set<string>((await kvGet<string[]>(key)) || []);
  const saved = new Set(done);
  const markDone = async (id: string) => { done.add(id); saved.add(id); await kvSet(key, [...saved]); };
  const reviewDay = store.isReviewDay();
  const today = store.today();
  const rank = progressRank(words);
  // Lekcja ukończona dziś po raz pierwszy zostaje „lekcją dnia” (nie podmieniamy jej na następną).
  const before = new Set(store.allDays().filter((d) => d.date < today.date).flatMap((d) => d.lessons || []));
  const lesson = lessons.find((l) => today.lessons.includes(l.id) && !before.has(l.id)) ?? nextLesson(lessons, Math.max(rank, 25));
  let cleanup: (() => void) | void;

  const flash = (opts: Parameters<typeof mountFlashcards>[1]) => (host: HTMLElement, finish: () => void) =>
    mountFlashcards(host, { ...opts, embedded: true, onDone: () => finish() });

  // Rozgrzewka: 5 łatwych słówek, ale za każdym razem innych. Wcześniej brała 5 najmocniejszych —
  // czyli codziennie te same — i potrafiła dublować powtórki należne z następnego etapu.
  const warmupItems = (() => {
    let picked: { wordId: string; dir: 'pl2pt' }[] | null = null;
    return () => {
      if (picked) return picked;
      const now = Date.now();
      const easy = store.allCards()
        .filter((c) => c.reps > 0 && c.state === 2 && c.dir === 'pl2pt' && c.due > now + DAY && now - (c.last_review ?? 0) > 2 * DAY)
        .sort((a, b) => b.stability - a.stability).slice(0, 40);
      for (let i = easy.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [easy[i], easy[j]] = [easy[j], easy[i]]; }
      picked = easy.slice(0, 5).map((c) => ({ wordId: c.wordId, dir: 'pl2pt' as const }));
      return picked;
    };
  })();
  const reviewItems = () => { const d = [...store.dueCards('mixed'), ...store.unpracticedCards('mixed')].slice(0, store.maxReviews()); return [...d.filter((c) => c.dir === 'pl2pt'), ...d.filter((c) => c.dir === 'pt2pl')].map((c) => ({ wordId: c.wordId, dir: c.dir })); };

  const steps: Step[] = [];
  const C = course();
  steps.push({ id: 'warmup', title: rm('Rozgrzewka', 'Aquecimento'), min: 3, desc: rm('5 łatwych powtórek i powitanie', '5 revisões fáceis e um oi'),
    auto: () => warmupItems().length === 0,
    run: async (host, finish) => { sayT(C.content.say.warmup); return flash({ mode: 'review', items: warmupItems() })(host, finish); } });
  const waiting = store.dueCards('mixed').length + store.unpracticedCards('mixed').length;
  const reviewDesc = waiting > store.maxReviews()
    ? rm(`${store.maxReviews()} z ${waiting} czekających — reszta w następne dni`, `${store.maxReviews()} de ${waiting} — o resto nos próximos dias`)
    : rm('Fiszki SRS — najpierw PL/EN → PT', 'Cartões SRS — primeiro PT/EN → PL');
  steps.push({ id: 'review', title: rm('Powtórki należne', 'Revisões do dia'), min: 12, desc: reviewDesc, auto: () => reviewItems().length === 0,
    run: (host, finish) => flash({ mode: 'review', items: reviewItems() })(host, finish) });
  if (!reviewDay) {
    steps.push({ id: 'new', title: rm('Nowe słówka', 'Palavras novas'), min: 18,
      desc: store.newCapToday() === 0 ? rm('Dziś bez nowych — najpierw nadrabiamy powtórki', 'Hoje sem novas — primeiro as revisões') : store.newLeftToday() === 0 ? rm('Zrobione na dziś ✓', 'Feito por hoje ✓') : rm(`${store.newLeftToday()} nowych w porcjach po 10: poznaj → rozpoznaj → powiedz${store.newReduced() ? ' (mniej, bo dużo powtórek)' : ''}`, `${store.newLeftToday()} novas em partes de 10: conheça → reconheça → fale${store.newReduced() ? ' (menos, porque há muitas revisões)' : ''}`),
      auto: () => store.newLeftToday() === 0,
      run: (host, finish) => {
        let portion = 0;
        const portions = Math.max(1, Math.ceil(store.newLeftToday() / 10));
        let inner: (() => void) | null = null;
        const runPortion = async () => {
          portion++;
          clear(host);
          host.append(h('p', { class: 'hint' }, rm(`Porcja ${portion} z ${portions}`, `Parte ${portion} de ${portions}`)));
          const sub = h('div'); host.append(sub);
          inner = await mountFlashcards(sub, { mode: 'new', dir: 'mixed', maxNew: 10, embedded: true, onDone: () => {
            if (portion < portions && store.newLeftToday() > 0) setTimeout(runPortion, 50); else finish();
          } });
        };
        runPortion();
        return () => inner?.();
      } });
  } else {
    steps.push({ id: 'hard', title: rm('Trudne słówka', 'Palavras difíceis'), min: 10, desc: rm('Słówka z największą liczbą pomyłek', 'As palavras em que você mais errou'), auto: () => store.hardCards(20).length === 0,
      run: (host, finish) => flash({ mode: 'review', items: store.hardCards(20).map((c) => ({ wordId: c.wordId, dir: c.dir })) })(host, finish) });
  }
  if (lesson && !reviewDay) {
    steps.push({ id: 'drill', title: rm('Dryl wzorca', 'Treino de frase'), min: 8, desc: rm(`„${lesson.pattern}” — z lekcji „${lesson.title}”`, `„${lesson.pattern}” — da lição „${lesson.title}”`),
      run: (host, finish) => mountDrill(host, lesson, finish) });
    steps.push({ id: 'lesson', title: rm('Lekcja-dialog', 'Lição-diálogo'), min: 10, desc: `${lesson.title} — ${lesson.situation}`, href: `#/lekcja?id=${lesson.id}&plan=1`, auto: () => today.lessons.includes(lesson.id) });
  }
  if (reviewDay) {
    const last = lastCompleted(lessons, 2);
    last.forEach((l: Lesson) => steps.push({ id: 'relesson-' + l.id, title: rm('Powtórka dialogu', 'Revisão do diálogo'), min: 6, desc: l.title, href: `#/lekcja?id=${l.id}&plan=1&etap=role`, auto: () => today.lessons.includes(l.id) }));
  }
  {
    const g = GAMES[(store.studyDayNumber() - 1) % GAMES.length];
    steps.push({ id: 'game', title: rm('Mini-gra: ', 'Minijogo: ') + g.title, min: 4, desc: g.desc + rm(' (codziennie inna gra)', ' (cada dia um jogo diferente)'), run: (host, finish) => mountGame(host, g.id, finish) });
  }
  steps.push({ id: 'speak', title: rm('Wyzwanie mówienia', 'Desafio de fala'), min: 3, desc: rm('3 pytania po portugalsku — odpowiedz pełnym zdaniem', '3 perguntas em polonês — responda com uma frase completa'), run: (host, finish) => runChallenge(host, rank, finish) });
  steps.push({ id: 'end', title: rm('Zwroty dnia', 'Frases do dia'), min: 2, desc: rm('3–5 zwrotów do zapamiętania', '3–5 frases para guardar'), run: (host, finish) => runEnd(host, words, finish) });

  // Etapy bez treści (np. brak powtórek) i ukończone dziś lekcje oznaczamy od razu jako zrobione.
  // „Nowe słówka” bez zapisu: po zmianie limitu w Ustawieniach etap ma wrócić jeszcze dziś.
  for (const s of steps) if (!done.has(s.id) && s.auto?.()) { if (s.id === 'new') done.add(s.id); else await markDone(s.id); }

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
      h('h2', null, reviewDay ? rm('Dzień powtórki', 'Dia de revisão') : rm('Plan na dziś', 'Plano de hoje')),
      h('p', { class: 'hint' }, reviewDay ? rm('Co 5. dzień nauki: zero nowych słówek — powtórki, trudne słowa i ostatnie dialogi.', 'A cada 5 dias de estudo: nenhuma palavra nova — revisões, palavras difíceis e os últimos diálogos.') : rm(`Zostało ok. ${left} min. Możesz przerwać i wrócić — apka zapamięta, gdzie jesteś.`, `Faltam uns ${left} min. Pode parar e voltar — o app lembra onde você parou.`)),
      next ? h('button', { class: 'btn primary big', onclick: () => open(next) }, `▶︎ ${done.size ? rm('Dalej', 'Continuar') : rm('Zaczynamy', 'Começar')}: ${next.title}`)
        : h('div', { class: 'center' }, h('p', null, h('strong', null, rm('Tudo feito! Na dziś wszystko. Tá massa!', 'Wszystko zrobione! Por hoje é só. Super!'))), h('a', { class: 'btn', href: '#/' }, rm('Na start', 'Início'))));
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
    if (s.href) { location.hash = s.href; return; }
    listEl.classList.add('hidden'); clear(header);
    header.append(h('div', { class: 'plan-run-head' }, h('button', { class: 'btn small', onclick: () => { stopSpeaking(); renderList(); } }, rm('← Plan', '← Plano')), h('strong', null, s.title)));
    clear(runner);
    const host = h('div'); runner.append(host);
    cleanup = await s.run?.(host, async () => { await markDone(s.id); stopSpeaking(); renderList(); });
  }

  root.append(h('main', { class: 'page plan' }, topbar(rm('Plan dnia', 'Plano do dia')), header, runner, listEl));
  renderList();
  return () => { cleanup?.(); stopSpeaking(); };
};
export default plan;

async function runChallenge(host: HTMLElement, rank: number, finish: () => void) {
  const C = course();
  const all: Challenge[] = await loadChallenges();
  const pool = all.filter((c) => c.requires_rank <= Math.max(rank, 1));
  const start = new Date().getDate() % Math.max(1, pool.length);
  const qs = [0, 1, 2].map((k) => pool[(start + k) % pool.length]).filter((c, i, a) => c && a.indexOf(c) === i);
  let i = 0;
  const render = () => {
    clear(host);
    if (i >= qs.length) { host.append(h('div', { class: 'card-box center' }, h('h2', null, rm('Arretado!', 'Brawo!')), h('button', { class: 'btn primary big', onclick: finish }, rm('Dalej →', 'Próximo →')))); return; }
    const q = qs[i];
    const res = h('div', { class: 'drill-result', 'aria-live': 'polite' });
    const example = h('div', { class: 'hint hidden' }, rm('Przykładowa odpowiedź: ', 'Exemplo de resposta: '), h('strong', { lang: C.tgt }, q.example), ' ', h('button', { class: 'icon-btn small', 'aria-label': rm('Odtwórz', 'Ouvir'), onclick: () => sayT(q.example) }, icon('speaker')));
    const mic = h('button', { class: 'btn primary', onclick: async () => {
      mic.replaceChildren(icon('mic'), rm(' Chwila…', ' Espera…'));
      const r = await sayAndCheck(C.tgt, [q.example], { threshold: 2, timeoutMs: 7000, onReady: () => mic.replaceChildren(icon('mic'), rm(' Mów teraz', ' Fale agora')), onInterim: (t) => { res.replaceChildren(icon('mic'), ' ' + t); } });
      mic.replaceChildren(icon('mic'), rm(' Odpowiedz', ' Responder'));
      if (!r.heard) { res.textContent = r.message; return; }
      const ok = keywordScore(r.heard, q.keywords) > 0 || r.heard.split(' ').length >= 3;
      playSound(ok ? 'ok' : 'err');
      res.textContent = (ok ? rm('✓ Tá massa! Usłyszałem: ', '✓ Super! Eu ouvi: ') : rm('✗ Spróbuj pełnym zdaniem. Usłyszałem: ', '✗ Tente com uma frase completa. Eu ouvi: ')) + `„${r.heard}”`;
      res.className = 'drill-result ' + (ok ? 'ok' : 'bad');
      example.classList.remove('hidden');
    } }, icon('mic'), rm(' Odpowiedz', ' Responder'));
    host.append(h('div', { class: 'card-box drill-card' },
      h('div', { class: 'muted' }, rm(`Pytanie ${i + 1} / ${qs.length}`, `Pergunta ${i + 1} / ${qs.length}`)),
      h('div', { class: 'drill-pt', lang: C.tgt }, q.t, ' ', h('button', { class: 'icon-btn small', 'aria-label': rm('Odtwórz pytanie', 'Ouvir a pergunta'), onclick: () => sayT(q.t) }, icon('speaker'))),
      h('div', { class: 'line-pron' }, q.pron), h('div', { class: 'hint', lang: C.nat }, q.n),
      res, example,
      h('div', { class: 'row-btns' }, sttSupported() ? mic : null,
        h('button', { class: 'btn', onclick: () => { example.classList.remove('hidden'); sayT(q.example); } }, icon('eye'), rm(' Podpowiedź', ' Dica')),
        h('button', { class: 'btn teal', onclick: () => { stopSpeaking(); i++; render(); } }, rm('Dalej →', 'Próximo →')))));
    sayT(q.t);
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
  const C = course();
  host.append(h('div', { class: 'card-box' },
    h('h2', null, rm('Zwroty dnia', 'Frases do dia')),
    h('ul', { class: 'phrases' }, ...pick.map((w) => h('li', null,
      h('div', { class: 'drill-pt', lang: C.tgt }, w.t, ' ', h('button', { class: 'icon-btn small', 'aria-label': rm('Odtwórz', 'Ouvir'), onclick: () => sayT(w.t, w.audio) }, icon('speaker'))),
      h('div', { class: 'line-pron' }, w.pron), h('div', { class: 'hint', lang: C.nat }, `${w.n} · ${w.en}`)))),
    h('button', { class: 'btn primary big', onclick: finish }, rm('Koniec na dziś ✓', 'Fim por hoje ✓'))));
}
