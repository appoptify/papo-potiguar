/** Mini-gry do zapamiętywania (#/gry). Bez punktów, serii i rankingów — tylko informacja zwrotna. */
import { h, clear, sleep } from '../lib/dom';
import { icon } from '../lib/icons';
import type { View } from '../router';
import { topbar } from './ui';
import * as store from '../lib/store';
import { loadWords } from '../lib/data';
import { sayPt, sayPtSlow } from '../lib/voice';
import { stopSpeaking, unlockSpeech } from '../lib/tts';
import { playSound, unlockAudio } from '../lib/audio';
import { gamePool, makeMatch, makeQuiz, makeScramble, scrambleCorrect, makeCloze, makeTrueFalse, dictationScore, DICTATION_THRESHOLD, shuffle } from '../lib/games';

export type GameType = 'pary' | 'sluch' | 'zdanie' | 'luka' | 'pf' | 'dyktando';
export const GAMES: { id: GameType; icon: string; title: string; desc: string }[] = [
  { id: 'pary', icon: 'I', title: 'Dopasuj pary', desc: 'Połącz słówko PT z jego znaczeniem.' },
  { id: 'sluch', icon: 'II', title: 'Ze słuchu', desc: 'Posłuchaj i wybierz znaczenie.' },
  { id: 'luka', icon: 'III', title: 'Uzupełnij lukę', desc: 'Wstaw brakujące słowo do zdania.' },
  { id: 'zdanie', icon: 'IV', title: 'Ułóż zdanie', desc: 'Ułóż rozsypane słowa w zdanie.' },
  { id: 'pf', icon: 'V', title: 'Prawda czy fałsz?', desc: 'Czy tłumaczenie pasuje? Szybko!' },
  { id: 'dyktando', icon: 'VI', title: 'Dyktando', desc: 'Posłuchaj i napisz po portugalsku.' },
];

/** Uruchamia jedną rundę gry w kontenerze. onDone — po zakończeniu rundy. */
export async function mountGame(host: HTMLElement, type: GameType, onDone?: () => void): Promise<() => void> {
  await store.load();
  const all = await loadWords();
  const introduced = new Set(store.allCards().map((c) => c.wordId));
  let alive = true;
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
      h('h2', null, pick(['Tá massa!', 'Arretado!', 'Muito bem!', 'Boa, visse?'])),
      h('p', null, `Przećwiczone słówka: ${practiced.size}.`),
      h('div', { class: 'row-btns center-row' },
        onDone ? h('button', { class: 'btn primary big', onclick: onDone }, 'Dalej →')
          : h('button', { class: 'btn primary', onclick: () => { clear(host); mountGame(host, type); } }, 'Jeszcze raz'),
        onDone ? null : h('a', { class: 'btn', href: '#/gry' }, 'Inna gra'))));
  }

  // --- Dopasuj pary ---
  function runPairs() {
    const m = makeMatch(pool, 6);
    let selected: HTMLButtonElement | null = null;
    let matched = 0;
    const byId = new Map(pool.map((w) => [w.id, w]));
    const col = (items: { id: string; text: string }[], side: 'L' | 'R') => h('div', { class: 'pairs-col' }, ...items.map((it) => {
      const b = h('button', { class: 'pair', 'data-id': it.id, 'data-side': side, lang: side === 'L' ? 'pt-BR' : 'pl' }, it.text) as HTMLButtonElement;
      b.onclick = async () => {
        if (b.classList.contains('done')) return;
        if (side === 'L') sayPt(byId.get(it.id)!.pt, byId.get(it.id)!.audio);
        if (!selected || selected.dataset.side === side) { selected?.classList.remove('sel'); selected = b; b.classList.add('sel'); return; }
        const other = selected; selected = null; other.classList.remove('sel');
        if (other.dataset.id === it.id) {
          [b, other].forEach((x) => x.classList.add('done')); practiced.add(it.id); playSound('ok');
          if (++matched === m.left.length) { await sleep(700); finish(); }
        } else { [b, other].forEach((x) => x.classList.add('wrong')); playSound('err'); await sleep(500); [b, other].forEach((x) => x.classList.remove('wrong')); }
      };
      return b;
    }));
    area.append(h('p', { class: 'hint' }, 'Stuknij słówko po lewej, potem jego znaczenie po prawej.'), h('div', { class: 'pairs' }, col(m.left, 'L'), col(m.right, 'R')));
  }

  // --- Quiz ze słuchu ---
  function runListen() {
    const items = makeQuiz(pool, all, 8);
    let i = 0;
    const show = async () => {
      clear(area);
      if (i >= items.length) return finish();
      const q = items[i];
      const word = h('div', { class: 'g-hidden', lang: 'pt-BR' }, '?');
      area.append(h('div', { class: 'card-box g-card' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — co słyszysz?`),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn big teal', onclick: () => sayPt(q.word.pt, q.word.audio) }, icon('speaker'), ' Posłuchaj jeszcze raz'),
          h('button', { class: 'btn big', 'aria-label': 'Posłuchaj wolniej', onclick: () => sayPtSlow(q.word.pt, q.word.slow_audio) }, icon('slow'), ' Wolniej')),
        word,
        h('div', { class: 'options' }, ...q.options.map((o) => {
          const b = h('button', { class: 'option' }, o.pl, h('small', null, o.en));
          b.onclick = async () => {
            if (area.querySelector('.option.right')) return;
            const ok = o.id === q.answerId;
            feedback(ok, b);
            if (!ok) area.querySelectorAll('.option').forEach((x, k) => { if (q.options[k].id === q.answerId) x.classList.add('right'); });
            word.textContent = q.word.pt + ' — „' + q.word.pron_pl + '”'; word.classList.add('shown');
            practiced.add(q.word.id);
            area.append(h('button', { class: 'btn primary big', onclick: () => { i++; show(); } }, 'Dalej →'));
          };
          return b;
        }))));
      await sleep(250); if (alive) sayPt(q.word.pt, q.word.audio);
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
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — wstaw brakujące słowo`),
        h('div', { class: 'cloze', lang: 'pt-BR' }, c.before, gap, c.after),
        h('div', { class: 'hint' }, c.word.ex_pl),
        h('div', { class: 'options' }, ...c.options.map((o) => {
          const b = h('button', { class: 'option', lang: 'pt-BR' }, o);
          b.onclick = async () => {
            if (gap.classList.contains('filled')) return;
            const ok = o.toLowerCase() === c.gap.toLowerCase();
            feedback(ok, b);
            if (!ok) area.querySelectorAll('.option').forEach((x) => { if (x.textContent?.toLowerCase() === c.gap.toLowerCase()) x.classList.add('right'); });
            gap.textContent = c.gap; gap.classList.add('filled');
            practiced.add(c.word.id);
            sayPt(c.word.ex_pt, c.word.ex_audio);
            area.append(h('button', { class: 'btn primary big', onclick: () => { stopSpeaking(); i++; show(); } }, 'Dalej →'));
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
      const line = h('div', { class: 'scr-line', lang: 'pt-BR' });
      const bank = h('div', { class: 'scr-bank', lang: 'pt-BR' });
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
        result.textContent = ok ? '✓ Isso!' : '✗ Poprawnie: ' + s.word.ex_pt;
        result.className = 'drill-result ' + (ok ? 'ok' : 'bad');
        practiced.add(s.word.id);
        check.replaceWith(h('button', { class: 'btn primary', onclick: () => { stopSpeaking(); i++; show(); } }, 'Dalej →'));
        sayPt(s.word.ex_pt, s.word.ex_audio);
      } }, 'Sprawdź');
      area.append(h('div', { class: 'card-box g-card' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — ułóż po portugalsku:`),
        h('div', { class: 'drill-pl' }, s.word.ex_pl),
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
        practiced.add(t.pt.id);
        area.querySelector('.g-card')?.classList.add('tf-done', ok ? 'right' : 'wrong');
        info.textContent = (ok ? '✓ ' : '✗ ') + `${t.pt.pt} = ${t.pt.pl}`;
        await sayPt(t.pt.pt, t.pt.audio);
        await sleep(500);
        if (alive) { i++; show(); }
      };
      const info = h('div', { class: 'drill-result' });
      area.append(h('div', { class: 'card-box g-card tf' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length}`),
        h('div', { class: 'tf-pt', lang: 'pt-BR' }, t.pt.pt),
        h('div', { class: 'tf-eq' }, '='),
        h('div', { class: 'tf-pl' }, t.shownPl),
        info,
        h('div', { class: 'tf-btns' },
          h('button', { class: 'btn coral big', onclick: () => answer(false) }, '✗ Fałsz'),
          h('button', { class: 'btn primary big', onclick: () => answer(true) }, '✓ Prawda'))));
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
      const input = h('input', { class: 'dict-input', type: 'text', lang: 'pt-BR', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Wpisz po portugalsku', placeholder: 'wpisz, co słyszysz…' }) as HTMLInputElement;
      const result = h('div', { class: 'drill-result' });
      const check = h('button', { class: 'btn primary', onclick: () => {
        if (!input.value.trim()) { input.focus(); return; }
        const sc = dictationScore(input.value, w);
        const ok = sc >= DICTATION_THRESHOLD;
        playSound(ok ? 'ok' : 'err');
        practiced.add(w.id);
        result.className = 'drill-result ' + (ok ? 'ok' : 'bad');
        result.textContent = (ok ? '✓ ' : '✗ ') + `${w.pt} — ${w.pl}`;
        check.replaceWith(h('button', { class: 'btn primary', onclick: () => { i++; show(); } }, 'Dalej →'));
      } }, 'Sprawdź');
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') (area.querySelector('.g-card .btn.primary') as HTMLButtonElement)?.click(); });
      area.append(h('div', { class: 'card-box g-card' },
        h('div', { class: 'muted' }, `${i + 1} / ${items.length} — napisz, co słyszysz`),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn big teal', onclick: () => sayPt(w.pt, w.audio) }, icon('speaker'), ' Posłuchaj'),
          h('button', { class: 'btn big', 'aria-label': 'Posłuchaj wolniej', onclick: () => sayPtSlow(w.pt, w.slow_audio) }, icon('slow'), ' Wolniej')),
        h('div', { class: 'hint' }, 'Podpowiedź: ' + w.pl),
        input, result, h('div', { class: 'row-btns' }, check)));
      await sleep(250); if (alive) sayPt(w.pt, w.audio);
    };
    show();
  }

  ({ pary: runPairs, sluch: runListen, luka: runCloze, zdanie: runScramble, pf: runTF, dyktando: runDictation } as Record<GameType, () => void>)[type]();
  return () => { alive = false; stopSpeaking(); };
}

function pick<T>(a: T[]) { return a[Math.floor(Math.random() * a.length)]; }

export const gameList: View = async (root) => {
  await store.load();
  root.append(h('main', { class: 'page' }, topbar('Gry'),
    h('p', { class: 'hint' }, 'Krótkie gry na zapamiętywanie — głównie ze słówek, które już poznałeś. Bez punktów, po prostu ćwiczenie.'),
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
