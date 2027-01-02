/** Mini-gry do zapamiętywania (#/gry). Bez punktów, serii i rankingów — tylko informacja zwrotna. */
import { h, clear, sleep } from '../lib/dom';
import { icon } from '../lib/icons';
import type { View } from '../router';
import { topbar } from './ui';
import * as store from '../lib/store';
import { loadWords } from '../lib/data';
import { sayT, sayTSlow } from '../lib/voice';
import { course, rm } from '../lib/course';
import { stopSpeaking, unlockSpeech } from '../lib/tts';
import { playSound, unlockAudio, stopAudio } from '../lib/audio';
import { gamePool, makeMatch, makeQuiz, makeScramble, scrambleCorrect, makeCloze, makeTrueFalse, dictationScore, DICTATION_THRESHOLD, shuffle } from '../lib/games';

export type GameType = 'pary' | 'sluch' | 'zdanie' | 'luka' | 'pf' | 'dyktando';
export const GAMES: { id: GameType; icon: string; title: string; desc: string }[] = [
  { id: 'pary', icon: 'I', title: rm('Dopasuj pary', 'Ligue os pares'), desc: rm('Połącz słówko PT z jego znaczeniem.', 'Ligue a palavra em polonês ao significado.') },
  { id: 'sluch', icon: 'II', title: rm('Ze słuchu', 'De ouvido'), desc: rm('Posłuchaj i wybierz znaczenie.', 'Ouça e escolha o significado.') },
  { id: 'luka', icon: 'III', title: rm('Uzupełnij lukę', 'Complete a frase'), desc: rm('Wstaw brakujące słowo do zdania.', 'Coloque a palavra que falta.') },
  { id: 'zdanie', icon: 'IV', title: rm('Ułóż zdanie', 'Monte a frase'), desc: rm('Ułóż rozsypane słowa w zdanie.', 'Organize as palavras embaralhadas.') },
  { id: 'pf', icon: 'V', title: rm('Prawda czy fałsz?', 'Verdadeiro ou falso?'), desc: rm('Czy tłumaczenie pasuje? Szybko!', 'A tradução está certa? Rápido!') },
  { id: 'dyktando', icon: 'VI', title: rm('Dyktando', 'Ditado'), desc: rm('Posłuchaj i napisz po portugalsku.', 'Ouça e escreva em polonês.') },
];

/** Uruchamia jedną rundę gry w kontenerze. onDone — po zakończeniu rundy. */
export async function mountGame(host: HTMLElement, type: GameType, onDone?: () => void): Promise<() => void> {
  await store.load();
  const all = await loadWords();
  const introduced = new Set(store.allCards().map((c) => c.wordId));
  let alive = true;
  const C = course();
  let practiced = new Set<string>();
  // Kiedy słówko ostatnio było w grze — następne gry biorą najpierw te dawno niewidziane.
  const seenKey = `papo.gameSeen.${C.id}`;
  const seen = new Map<string, number>(Object.entries((() => { try { return JSON.parse(localStorage.getItem(seenKey) || '{}'); } catch { return {}; } })()));
  const mark = (id: string) => {
    practiced.add(id); seen.set(id, Date.now());
    try { localStorage.setItem(seenKey, JSON.stringify(Object.fromEntries(seen))); } catch { /* pełna pamięć — trudno */ }
  };
  let pool = gamePool(all, introduced, 12, Math.random, seen);
  const area = h('div', { class: 'game' });
  host.append(area);
  unlockAudio(); unlockSpeech();

  // Każde pytanie ma swój numer: spóźniony dźwięk, timer czy stuknięcie ze starego pytania
  // nie rusza następnego (wcześniej szybkie „Dalej” potrafiło odpalić stary dźwięk albo
  // przeskoczyć pytanie).
  let turn = 0;
  let shownAt = 0;
  const begin = () => { turn++; shownAt = Date.now(); stopSpeaking(); stopAudio(); clear(area); return turn; };
  const live = (my: number) => alive && my === turn;
  // Drugie stuknięcie „Dalej” trafiało w odpowiedź następnego pytania (przycisk znika pod palcem).
  const ghost = () => Date.now() - shownAt < 400;

  const feedback = (ok: boolean, el?: HTMLElement) => { playSound(ok ? 'ok' : 'err'); if (el) { el.classList.add(ok ? 'right' : 'wrong'); } };
  const progress = (i: number, n: number) => h('div', { class: 'bar fc-bar g-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(n), 'aria-valuenow': String(i) },
    h('div', { class: 'bar-fill', style: `width:${Math.round((i / Math.max(1, n)) * 100)}%` }));
  const nextBtn = (go: () => void) => h('button', { class: 'btn primary big g-next', onclick: () => { if (!ghost()) go(); } }, rm('Dalej →', 'Próximo →'));
  /** Dźwięk po odpowiedzi nie może zatrzymać gry: najdłużej czekamy kilka sekund. */
  const sayBriefly = (text: string, audio?: string, ms = 3500) => Promise.race([sayT(text, audio), sleep(ms)]);

  function finish() {
    if (!alive) return;
    begin();
    area.append(h('div', { class: 'card-box center' },
      h('h2', null, pick(C.content.praise)),
      h('p', null, rm(`Przećwiczone słówka: ${practiced.size}.`, `Palavras praticadas: ${practiced.size}.`)),
      h('div', { class: 'row-btns center-row' },
        onDone ? h('button', { class: 'btn primary big', onclick: onDone }, rm('Dalej →', 'Próximo →'))
          : h('button', { class: 'btn primary big', onclick: again }, rm('Jeszcze raz', 'De novo')),
        onDone ? null : h('a', { class: 'btn', href: '#/gry' }, rm('Inna gra', 'Outro jogo')))));
  }
  /** Nowa runda w tym samym ekranie — dzięki temu wyjście z gry nadal ją sprząta. */
  function again() { practiced = new Set(); pool = gamePool(all, introduced, 12, Math.random, seen); run(); }

  // --- Dopasuj pary ---
  function runPairs() {
    const my = begin();
    const m = makeMatch(pool, 6);
    let selected: HTMLButtonElement | null = null;
    let matched = 0;
    let busy = false;
    const byId = new Map(pool.map((w) => [w.id, w]));
    const bar = progress(0, m.left.length);
    const col = (items: { id: string; text: string }[], side: 'L' | 'R') => h('div', { class: 'pairs-col' }, ...items.map((it) => {
      const b = h('button', { class: 'pair', 'data-id': it.id, 'data-side': side, lang: side === 'L' ? C.tgt : C.nat }, it.text) as HTMLButtonElement;
      b.onclick = async () => {
        if (busy || !live(my) || b.classList.contains('done')) return;
        const w = byId.get(it.id)!;
        if (!selected || selected.dataset.side === side) {
          selected?.classList.remove('sel'); selected = b; b.classList.add('sel');
          if (side === 'L') sayT(w.t, w.audio);
          return;
        }
        const other = selected; selected = null; other.classList.remove('sel');
        if (other.dataset.id === it.id) {
          [b, other].forEach((x) => x.classList.add('done')); mark(it.id);
          matched++;
          (bar.firstChild as HTMLElement).style.width = `${Math.round((matched / m.left.length) * 100)}%`;
          // Para trafiona: słówko jeszcze raz (utrwalenie) zamiast samego „ding”.
          sayT(w.t, w.audio);
          if (matched === m.left.length) { await sleep(1200); if (live(my)) finish(); }
        } else {
          busy = true;
          [b, other].forEach((x) => x.classList.add('wrong')); playSound('err');
          await sleep(550);
          [b, other].forEach((x) => x.classList.remove('wrong'));
          busy = false;
        }
      };
      return b;
    }));
    area.append(bar, h('p', { class: 'hint' }, rm('Stuknij słówko po lewej, potem jego znaczenie po prawej.', 'Toque na palavra à esquerda e depois no significado à direita.')), h('div', { class: 'pairs' }, col(m.left, 'L'), col(m.right, 'R')));
  }

  // --- Quiz ze słuchu ---
  function runListen() {
    const items = makeQuiz(pool, all, 8);
    let i = 0;
    const show = async () => {
      const my = begin();
      if (i >= items.length) return finish();
      const q = items[i];
      let answered = false;
      const word = h('div', { class: 'g-hidden', lang: C.tgt }, '?');
      const opts = h('div', { class: 'options' }, ...q.options.map((o) => {
        const b = h('button', { class: 'option', lang: C.nat }, o.n, h('small', null, o.en));
        b.onclick = () => {
          if (answered || ghost() || !live(my)) return;
          answered = true;
          const ok = o.id === q.answerId;
          feedback(ok, b);
          if (!ok) opts.querySelectorAll('.option').forEach((x, k) => { if (q.options[k].id === q.answerId) x.classList.add('right'); });
          opts.classList.add('answered');
          word.textContent = q.word.t + ' — „' + q.word.pron + '”'; word.classList.add('shown');
          mark(q.word.id);
          card.append(nextBtn(() => { i++; show(); }));
        };
        return b;
      }));
      const card = h('div', { class: 'card-box g-card' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — ` + rm('co słyszysz?', 'o que você ouve?')),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn big teal', onclick: () => sayT(q.word.t, q.word.audio) }, icon('speaker'), rm(' Posłuchaj', ' Ouvir')),
          h('button', { class: 'btn big', 'aria-label': rm('Posłuchaj wolniej', 'Ouvir mais devagar'), onclick: () => sayTSlow(q.word.t, q.word.slow_audio) }, icon('slow'), rm(' Wolniej', ' Devagar'))),
        word, opts);
      area.append(progress(i, items.length), card);
      await sleep(250); if (live(my)) sayT(q.word.t, q.word.audio);
    };
    show();
  }

  // --- Uzupełnij lukę ---
  function runCloze() {
    const items = makeCloze(pool.length >= 6 ? [...pool, ...shuffle(all.slice(0, 200))] : all, all, 6);
    let i = 0;
    const show = () => {
      const my = begin();
      if (i >= items.length) return finish();
      const c = items[i];
      const gap = h('span', { class: 'gap' }, '_____');
      const same = (x: string) => x.toLowerCase() === c.gap.toLowerCase();
      const opts = h('div', { class: 'options' }, ...c.options.map((o) => {
        const b = h('button', { class: 'option', lang: C.tgt }, o);
        b.onclick = () => {
          if (gap.classList.contains('filled') || ghost() || !live(my)) return;
          const ok = same(o);
          feedback(ok, b);
          if (!ok) opts.querySelectorAll('.option').forEach((x) => { if (same(x.textContent || '')) x.classList.add('right'); });
          opts.classList.add('answered');
          gap.textContent = c.gap; gap.classList.add('filled');
          mark(c.word.id);
          sleep(350).then(() => { if (live(my)) sayT(c.word.ex_t, c.word.ex_audio); }); // po „ding”, nie zamiast
          card.append(h('div', { class: 'row-btns' },
            h('button', { class: 'btn', onclick: () => sayT(c.word.ex_t, c.word.ex_audio) }, icon('speaker'), rm(' Zdanie', ' Frase')),
            nextBtn(() => { i++; show(); })));
        };
        return b;
      }));
      const card = h('div', { class: 'card-box g-card' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — ` + rm('wstaw brakujące słowo', 'coloque a palavra que falta')),
        h('div', { class: 'cloze', lang: C.tgt }, c.before, gap, c.after),
        h('div', { class: 'hint', lang: C.nat }, c.word.ex_n),
        opts);
      area.append(progress(i, items.length), card);
    };
    show();
  }

  // --- Ułóż zdanie ---
  function runScramble() {
    const items = makeScramble([...pool, ...all.slice(0, 150)], 5);
    let i = 0;
    const show = () => {
      const my = begin();
      if (i >= items.length) return finish();
      const s = items[i];
      const picked: string[] = [];
      let checked = false;
      const line = h('div', { class: 'scr-line', lang: C.tgt });
      const bank = h('div', { class: 'scr-bank', lang: C.tgt });
      const result = h('div', { class: 'drill-result' });
      const actions = h('div', { class: 'row-btns' });
      const check = h('button', { class: 'btn primary big', onclick: () => {
        if (checked || picked.length < s.tokens.length || !live(my)) return;
        checked = true;
        const ok = scrambleCorrect(picked, s.answer);
        playSound(ok ? 'ok' : 'err');
        result.textContent = ok ? '✓ ' + pick(C.content.praise) : rm('✗ Poprawnie: ', '✗ O certo é: ') + s.word.ex_t;
        result.className = 'drill-result ' + (ok ? 'ok' : 'bad');
        mark(s.word.id);
        render();
        sleep(350).then(() => { if (live(my)) sayT(s.word.ex_t, s.word.ex_audio); });
        actions.replaceChildren(
          h('button', { class: 'btn', onclick: () => sayT(s.word.ex_t, s.word.ex_audio) }, icon('speaker'), rm(' Zdanie', ' Frase')),
          nextBtn(() => { i++; show(); }));
      } }, rm('Sprawdź', 'Conferir')) as HTMLButtonElement;
      const render = () => {
        clear(line); clear(bank);
        // Po sprawdzeniu słowa są już tylko do czytania.
        picked.forEach((t, k) => line.append(h('button', { class: 'chip-word in', disabled: checked, onclick: () => { if (!checked) { picked.splice(k, 1); render(); } } }, t)));
        const left = [...s.tokens];
        for (const t of picked) left.splice(left.indexOf(t), 1);
        left.forEach((t) => bank.append(h('button', { class: 'chip-word', disabled: checked, onclick: () => { if (!checked) { picked.push(t); render(); } } }, t)));
        if (!picked.length) line.append(h('span', { class: 'scr-placeholder' }, rm('stukaj słowa w kolejności…', 'toque nas palavras na ordem…')));
        // „Sprawdź” dopiero, gdy wszystkie słowa są ułożone — wcześniej puste zdanie liczyło się jako błąd.
        check.disabled = picked.length < s.tokens.length;
      };
      render();
      actions.append(check);
      area.append(progress(i, items.length), h('div', { class: 'card-box g-card' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — ` + rm('ułóż po portugalsku:', 'monte em polonês:')),
        h('div', { class: 'drill-pl', lang: C.nat }, s.word.ex_n),
        line, bank, result, actions));
    };
    show();
  }

  // --- Prawda czy fałsz ---
  function runTF() {
    const items = makeTrueFalse(pool, all, 10);
    let i = 0;
    const show = () => {
      const my = begin();
      if (i >= items.length) return finish();
      const t = items[i];
      let done = false;
      const info = h('div', { class: 'drill-result' });
      const answer = async (yes: boolean) => {
        if (done || ghost() || !live(my)) return;
        done = true;
        const ok = yes === t.isTrue;
        feedback(ok);
        mark(t.w.id);
        card.classList.add('tf-done', ok ? 'right' : 'wrong');
        info.textContent = (ok ? '✓ ' : '✗ ') + `${t.w.t} = ${t.w.n}`;
        await sleep(300);
        // Wcześniej gra czekała na koniec nagrania — gdy iOS go nie zgłosił, stała w miejscu.
        if (live(my)) await sayBriefly(t.w.t, t.w.audio);
        await sleep(ok ? 400 : 1200); // przy błędzie chwila na przeczytanie poprawnej pary
        if (live(my)) { i++; show(); }
      };
      const card = h('div', { class: 'card-box g-card tf' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length}`),
        h('div', { class: 'tf-pt', lang: C.tgt }, t.w.t),
        h('div', { class: 'tf-eq' }, '='),
        h('div', { class: 'tf-pl', lang: C.nat }, t.shown),
        info,
        h('div', { class: 'tf-btns' },
          h('button', { class: 'btn coral big', onclick: () => answer(false) }, rm('✗ Fałsz', '✗ Falso')),
          h('button', { class: 'btn primary big', onclick: () => answer(true) }, rm('✓ Prawda', '✓ Verdadeiro'))));
      area.append(progress(i, items.length), card);
    };
    show();
  }

  // --- Dyktando ---
  function runDictation() {
    const items = pool.slice(0, 6);
    let i = 0;
    const show = async () => {
      const my = begin();
      if (i >= items.length) return finish();
      const w = items[i];
      let checked = false;
      const input = h('input', { class: 'dict-input', type: 'text', lang: C.tgt, autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'aria-label': rm('Wpisz po portugalsku', 'Escreva em polonês'), placeholder: rm('wpisz, co słyszysz…', 'escreva o que você ouve…') }) as HTMLInputElement;
      const result = h('div', { class: 'drill-result' });
      const actions = h('div', { class: 'row-btns' });
      const reveal = (ok: boolean | null) => {
        checked = true; input.readOnly = true;
        if (ok !== null) playSound(ok ? 'ok' : 'err');
        mark(w.id);
        result.className = 'drill-result ' + (ok ? 'ok' : 'bad');
        result.textContent = (ok ? '✓ ' : ok === null ? '' : '✗ ') + `${w.t} — ${w.n}`;
        actions.replaceChildren(nextBtn(() => { i++; show(); }));
      };
      const check = () => {
        if (checked || !live(my)) return;
        if (!input.value.trim()) { input.focus(); return; }
        reveal(dictationScore(input.value, w) >= DICTATION_THRESHOLD);
      };
      input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (!checked) check(); else if (live(my)) { i++; show(); }
      });
      actions.append(
        h('button', { class: 'btn', onclick: () => { if (!checked) reveal(null); } }, rm('Nie wiem', 'Não sei')),
        h('button', { class: 'btn primary big', onclick: check }, rm('Sprawdź', 'Conferir')));
      area.append(progress(i, items.length), h('div', { class: 'card-box g-card' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — ` + rm('napisz, co słyszysz', 'escreva o que você ouve')),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn big teal', onclick: () => sayT(w.t, w.audio) }, icon('speaker'), rm(' Posłuchaj', ' Ouvir')),
          h('button', { class: 'btn big', 'aria-label': rm('Posłuchaj wolniej', 'Ouvir mais devagar'), onclick: () => sayTSlow(w.t, w.slow_audio) }, icon('slow'), rm(' Wolniej', ' Devagar'))),
        h('div', { class: 'hint' }, rm('Podpowiedź: ', 'Dica: ') + w.n),
        input, result, actions));
      await sleep(250); if (live(my)) sayT(w.t, w.audio);
    };
    show();
  }

  const run = () => ({ pary: runPairs, sluch: runListen, luka: runCloze, zdanie: runScramble, pf: runTF, dyktando: runDictation } as Record<GameType, () => void>)[type]();
  run();
  return () => { alive = false; turn++; stopSpeaking(); stopAudio(); };
}

function pick<T>(a: T[]) { return a[Math.floor(Math.random() * a.length)]; }

export const gameList: View = async (root) => {
  await store.load();
  root.append(h('main', { class: 'page' }, topbar(rm('Gry', 'Jogos')),
    h('p', { class: 'hint' }, rm('Krótkie gry na zapamiętywanie — głównie ze słówek, które już poznałeś. Bez punktów, po prostu ćwiczenie.', 'Jogos curtos para memorizar — principalmente com as palavras que você já aprendeu. Sem pontos, só prática.')),
    h('div', { class: 'games-grid' }, ...GAMES.map((g) => h('a', { class: 'game-tile', href: `#/gra?typ=${g.id}` },
      h('span', { class: 'game-icon', 'aria-hidden': 'true' }, g.icon), h('strong', null, g.title), h('small', null, g.desc))))));
};

export const gameRun: View = async (root, params) => {
  const type = (params.get('typ') as GameType) || 'pary';
  const g = GAMES.find((x) => x.id === type) || GAMES[0];
  const host = h('div');
  root.append(h('main', { class: 'page' }, topbar(g.title, '#/gry'), host));
  return mountGame(host, g.id);
};
