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
import { playSound, unlockAudio } from '../lib/audio';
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
  const practiced = new Set<string>();
  const pool = gamePool(all, introduced, 12);
  const area = h('div', { class: 'game' });
  host.append(area);
  unlockAudio(); unlockSpeech();

  const feedback = (ok: boolean, el?: HTMLElement) => { playSound(ok ? 'ok' : 'err'); if (el) { el.classList.add(ok ? 'right' : 'wrong'); } };

  function finish() {
    if (!alive) return;
    clear(area);
    area.append(h('div', { class: 'card-box center' },
      h('h2', null, pick(C.content.praise)),
      h('p', null, rm(`Przećwiczone słówka: ${practiced.size}.`, `Palavras praticadas: ${practiced.size}.`)),
      h('div', { class: 'row-btns center-row' },
        onDone ? h('button', { class: 'btn primary big', onclick: onDone }, rm('Dalej →', 'Próximo →'))
          : h('button', { class: 'btn primary', onclick: () => { clear(host); mountGame(host, type); } }, rm('Jeszcze raz', 'De novo')),
        onDone ? null : h('a', { class: 'btn', href: '#/gry' }, rm('Inna gra', 'Outro jogo')))));
  }

  // --- Dopasuj pary ---
  function runPairs() {
    const m = makeMatch(pool, 6);
    let selected: HTMLButtonElement | null = null;
    let matched = 0;
    const byId = new Map(pool.map((w) => [w.id, w]));
    const col = (items: { id: string; text: string }[], side: 'L' | 'R') => h('div', { class: 'pairs-col' }, ...items.map((it) => {
      const b = h('button', { class: 'pair', 'data-id': it.id, 'data-side': side, lang: side === 'L' ? C.tgt : C.nat }, it.text) as HTMLButtonElement;
      b.onclick = async () => {
        if (b.classList.contains('done')) return;
        if (side === 'L') sayT(byId.get(it.id)!.t, byId.get(it.id)!.audio);
        if (!selected || selected.dataset.side === side) { selected?.classList.remove('sel'); selected = b; b.classList.add('sel'); return; }
        const other = selected; selected = null; other.classList.remove('sel');
        if (other.dataset.id === it.id) {
          [b, other].forEach((x) => x.classList.add('done')); practiced.add(it.id); playSound('ok');
          if (++matched === m.left.length) { await sleep(700); finish(); }
        } else { [b, other].forEach((x) => x.classList.add('wrong')); playSound('err'); await sleep(500); [b, other].forEach((x) => x.classList.remove('wrong')); }
      };
      return b;
    }));
    area.append(h('p', { class: 'hint' }, rm('Stuknij słówko po lewej, potem jego znaczenie po prawej.', 'Toque na palavra à esquerda e depois no significado à direita.')), h('div', { class: 'pairs' }, col(m.left, 'L'), col(m.right, 'R')));
  }

  // --- Quiz ze słuchu ---
  function runListen() {
    const items = makeQuiz(pool, all, 8);
    let i = 0;
    const show = async () => {
      clear(area);
      if (i >= items.length) return finish();
      const q = items[i];
      const word = h('div', { class: 'g-hidden', lang: C.tgt }, '?');
      area.append(h('div', { class: 'card-box g-card' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — ` + rm('co słyszysz?', 'o que você ouve?')),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn big teal', onclick: () => sayT(q.word.t, q.word.audio) }, icon('speaker'), rm(' Posłuchaj jeszcze raz', ' Ouvir de novo')),
          h('button', { class: 'btn big', 'aria-label': rm('Posłuchaj wolniej', 'Ouvir mais devagar'), onclick: () => sayTSlow(q.word.t, q.word.slow_audio) }, icon('slow'), rm(' Wolniej', ' Devagar'))),
        word,
        h('div', { class: 'options' }, ...q.options.map((o) => {
          const b = h('button', { class: 'option', lang: C.nat }, o.n, h('small', null, o.en));
          b.onclick = async () => {
            if (area.querySelector('.option.right')) return;
            const ok = o.id === q.answerId;
            feedback(ok, b);
            if (!ok) area.querySelectorAll('.option').forEach((x, k) => { if (q.options[k].id === q.answerId) x.classList.add('right'); });
            word.textContent = q.word.t + ' — „' + q.word.pron + '”'; word.classList.add('shown');
            practiced.add(q.word.id);
            area.append(h('button', { class: 'btn primary big', onclick: () => { i++; show(); } }, rm('Dalej →', 'Próximo →')));
          };
          return b;
        }))));
      await sleep(250); if (alive) sayT(q.word.t, q.word.audio);
    };
    show();
  }

  // --- Uzupełnij lukę ---
  function runCloze() {
    const items = makeCloze(pool.length >= 6 ? [...pool, ...shuffle(all.slice(0, 200))] : all, all, 6);
    let i = 0;
    const show = () => {
      clear(area);
      if (i >= items.length) return finish();
      const c = items[i];
      const gap = h('span', { class: 'gap' }, '_____');
      area.append(h('div', { class: 'card-box g-card' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — ` + rm('wstaw brakujące słowo', 'coloque a palavra que falta')),
        h('div', { class: 'cloze', lang: C.tgt }, c.before, gap, c.after),
        h('div', { class: 'hint', lang: C.nat }, c.word.ex_n),
        h('div', { class: 'options' }, ...c.options.map((o) => {
          const b = h('button', { class: 'option', lang: C.tgt }, o);
          b.onclick = async () => {
            if (gap.classList.contains('filled')) return;
            const ok = o.toLowerCase() === c.gap.toLowerCase();
            feedback(ok, b);
            if (!ok) area.querySelectorAll('.option').forEach((x) => { if (x.textContent?.toLowerCase() === c.gap.toLowerCase()) x.classList.add('right'); });
            gap.textContent = c.gap; gap.classList.add('filled');
            practiced.add(c.word.id);
            sayT(c.word.ex_t, c.word.ex_audio);
            area.append(h('button', { class: 'btn primary big', onclick: () => { stopSpeaking(); i++; show(); } }, rm('Dalej →', 'Próximo →')));
          };
          return b;
        }))));
    };
    show();
  }

  // --- Ułóż zdanie ---
  function runScramble() {
    const items = makeScramble([...pool, ...all.slice(0, 150)], 5);
    let i = 0;
    const show = () => {
      clear(area);
      if (i >= items.length) return finish();
      const s = items[i];
      const picked: string[] = [];
      const line = h('div', { class: 'scr-line', lang: C.tgt });
      const bank = h('div', { class: 'scr-bank', lang: C.tgt });
      const result = h('div', { class: 'drill-result' });
      const render = () => {
        clear(line); clear(bank);
        picked.forEach((t, k) => line.append(h('button', { class: 'chip-word in', onclick: () => { picked.splice(k, 1); render(); } }, t)));
        const left = [...s.tokens];
        for (const t of picked) left.splice(left.indexOf(t), 1);
        left.forEach((t) => bank.append(h('button', { class: 'chip-word', onclick: () => { picked.push(t); render(); } }, t)));
      };
      render();
      const check = h('button', { class: 'btn primary', onclick: async () => {
        const ok = scrambleCorrect(picked, s.answer);
        playSound(ok ? 'ok' : 'err');
        result.textContent = ok ? '✓ ' + pick(C.content.praise) : rm('✗ Poprawnie: ', '✗ O certo é: ') + s.word.ex_t;
        result.className = 'drill-result ' + (ok ? 'ok' : 'bad');
        practiced.add(s.word.id);
        check.replaceWith(h('button', { class: 'btn primary', onclick: () => { stopSpeaking(); i++; show(); } }, rm('Dalej →', 'Próximo →')));
        sayT(s.word.ex_t, s.word.ex_audio);
      } }, rm('Sprawdź', 'Conferir'));
      area.append(h('div', { class: 'card-box g-card' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — ` + rm('ułóż po portugalsku:', 'monte em polonês:')),
        h('div', { class: 'drill-pl', lang: C.nat }, s.word.ex_n),
        line, bank, result, h('div', { class: 'row-btns' }, check)));
    };
    show();
  }

  // --- Prawda czy fałsz ---
  function runTF() {
    const items = makeTrueFalse(pool, all, 10);
    let i = 0;
    const show = () => {
      clear(area);
      if (i >= items.length) return finish();
      const t = items[i];
      const answer = async (yes: boolean) => {
        if (area.querySelector('.tf-done')) return;
        const ok = yes === t.isTrue;
        feedback(ok);
        practiced.add(t.w.id);
        area.querySelector('.g-card')?.classList.add('tf-done', ok ? 'right' : 'wrong');
        info.textContent = (ok ? '✓ ' : '✗ ') + `${t.w.t} = ${t.w.n}`;
        await sayT(t.w.t, t.w.audio);
        await sleep(500);
        if (alive) { i++; show(); }
      };
      const info = h('div', { class: 'drill-result' });
      area.append(h('div', { class: 'card-box g-card tf' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length}`),
        h('div', { class: 'tf-pt', lang: C.tgt }, t.w.t),
        h('div', { class: 'tf-eq' }, '='),
        h('div', { class: 'tf-pl', lang: C.nat }, t.shown),
        info,
        h('div', { class: 'tf-btns' },
          h('button', { class: 'btn coral big', onclick: () => answer(false) }, rm('✗ Fałsz', '✗ Falso')),
          h('button', { class: 'btn primary big', onclick: () => answer(true) }, rm('✓ Prawda', '✓ Verdadeiro')))));
    };
    show();
  }

  // --- Dyktando ---
  function runDictation() {
    const items = pool.slice(0, 6);
    let i = 0;
    const show = async () => {
      clear(area);
      if (i >= items.length) return finish();
      const w = items[i];
      const input = h('input', { class: 'dict-input', type: 'text', lang: C.tgt, autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'aria-label': rm('Wpisz po portugalsku', 'Escreva em polonês'), placeholder: rm('wpisz, co słyszysz…', 'escreva o que você ouve…') }) as HTMLInputElement;
      const result = h('div', { class: 'drill-result' });
      const check = h('button', { class: 'btn primary', onclick: () => {
        if (!input.value.trim()) { input.focus(); return; }
        const sc = dictationScore(input.value, w);
        const ok = sc >= DICTATION_THRESHOLD;
        playSound(ok ? 'ok' : 'err');
        practiced.add(w.id);
        result.className = 'drill-result ' + (ok ? 'ok' : 'bad');
        result.textContent = (ok ? '✓ ' : '✗ ') + `${w.t} — ${w.n}`;
        check.replaceWith(h('button', { class: 'btn primary', onclick: () => { i++; show(); } }, rm('Dalej →', 'Próximo →')));
      } }, rm('Sprawdź', 'Conferir'));
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') (area.querySelector('.g-card .btn.primary') as HTMLButtonElement)?.click(); });
      area.append(h('div', { class: 'card-box g-card' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — ` + rm('napisz, co słyszysz', 'escreva o que você ouve')),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn big teal', onclick: () => sayT(w.t, w.audio) }, icon('speaker'), rm(' Posłuchaj', ' Ouvir')),
          h('button', { class: 'btn big', 'aria-label': rm('Posłuchaj wolniej', 'Ouvir mais devagar'), onclick: () => sayTSlow(w.t, w.slow_audio) }, icon('slow'), rm(' Wolniej', ' Devagar'))),
        h('div', { class: 'hint' }, rm('Podpowiedź: ', 'Dica: ') + w.n),
        input, result, h('div', { class: 'row-btns' }, check)));
      await sleep(250); if (alive) sayT(w.t, w.audio);
    };
    show();
  }

  ({ pary: runPairs, sluch: runListen, luka: runCloze, zdanie: runScramble, pf: runTF, dyktando: runDictation } as Record<GameType, () => void>)[type]();
  return () => { alive = false; stopSpeaking(); };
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
