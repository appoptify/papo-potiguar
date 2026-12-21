/** Lista słówek z wyszukiwarką (#/slowka): podgląd, odsłuch i stan nauki. Niczego nie zmienia w postępach. */
import { h, clear } from '../lib/dom';
import { icon } from '../lib/icons';
import type { View } from '../router';
import { topbar, speakerBtn } from './ui';
import * as store from '../lib/store';
import { loadWords } from '../lib/data';
import { searchWords } from '../lib/search';
import { isMastered } from '../lib/srs';
import { sayT, sayTSlow } from '../lib/voice';
import { stopAudio } from '../lib/audio';
import { stopSpeaking } from '../lib/tts';
import { course, rm } from '../lib/course';
import { regionLabel } from './flashcards';
import type { Word } from '../lib/types';

type Filter = 'all' | 'known' | 'hard' | 'local';
const PAGE = 50;

const wordsView: View = async (root) => {
  await store.load();
  const words = await loadWords();
  const C = course();
  const showPron = store.getSettings().showPron;
  let filter: Filter = 'all';
  let shown = PAGE;
  let openId: string | null = null;

  const wrong = (w: Word) => (store.card(w.id, 'pl2pt')?.wrong ?? 0) + (store.card(w.id, 'pt2pl')?.wrong ?? 0);
  const FILTERS: [Filter, string][] = [['all', rm('Wszystkie', 'Todas')], ['known', rm('Poznane', 'Aprendidas')], ['hard', rm('Trudne', 'Difíceis')], ['local', rm('Natal i Nordeste', 'Wrocław e gíria')]];
  const pool = (): Word[] => {
    if (filter === 'known') return words.filter((w) => store.isIntroduced(w.id));
    if (filter === 'hard') return words.filter((w) => wrong(w) > 0).sort((a, b) => wrong(b) - wrong(a));
    if (filter === 'local') return words.filter((w) => w.region !== 'geral');
    return words;
  };

  function status(w: Word): string {
    const a = store.card(w.id, 'pl2pt'), b = store.card(w.id, 'pt2pl');
    if (!a && !b) return rm('Jeszcze nie poznane', 'Ainda não aprendida');
    const dues = [a, b].filter((c) => c && c.reps > 0).map((c) => c!.due);
    const days = dues.length ? Math.ceil((Math.min(...dues) - Date.now()) / 86_400_000) : 0;
    const next = days <= 0 ? rm('do powtórki teraz', 'para revisar agora') : days === 1 ? rm('następna powtórka w ciągu doby', 'próxima revisão em até um dia') : rm(`następna powtórka za ${days} dni`, `próxima revisão em ${days} dias`);
    return (isMastered(a, b) ? rm('Opanowane', 'Dominada') : rm('W nauce', 'Em estudo')) + ' · ' + next;
  }

  const slowBtn = (label: string, fn: () => unknown) => h('button', { class: 'icon-btn', 'aria-label': label, title: label, onclick: fn }, icon('slow'));

  const details = (w: Word) => h('div', { class: 'wl-details', id: 'wl-' + w.id },
    h('div', { class: 'wl-ex', lang: C.tgt }, w.ex_t),
    showPron ? h('div', { class: 'fc-ex-pron' }, w.ex_pron) : null,
    h('div', { class: 'hint', lang: C.nat }, w.ex_n),
    h('div', { class: 'wl-btns' },
      slowBtn(rm('Słówko wolniej', 'Palavra mais devagar'), () => sayTSlow(w.t, w.slow_audio)),
      h('button', { class: 'btn', onclick: () => sayT(w.ex_t, w.ex_audio) }, icon('speaker'), rm('Zdanie', 'Frase')),
      h('button', { class: 'btn', onclick: () => sayTSlow(w.ex_t, w.ex_slow_audio) }, icon('slow'), rm('Zdanie wolniej', 'Frase devagar'))),
    w.note ? h('p', { class: 'fc-note' }, rm('Wskazówka: ', 'Dica: ') + w.note) : null,
    h('p', { class: 'wl-status' }, status(w)));

  function row(w: Word): HTMLElement {
    const li = h('li', { class: 'wl-item' });
    const btn = h('button', { class: 'wl-main', 'aria-expanded': String(openId === w.id), onclick: () => {
      const opening = openId !== w.id;
      list.querySelector('.wl-details')?.remove();
      list.querySelector('.wl-main[aria-expanded="true"]')?.setAttribute('aria-expanded', 'false');
      openId = opening ? w.id : null;
      if (opening) { btn.setAttribute('aria-expanded', 'true'); li.append(details(w)); }
    } },
      h('span', { class: 'wl-t', lang: C.tgt }, w.t, regionLabel(w.region) ? h('span', { class: 'tag ' + w.region }, regionLabel(w.region)) : null),
      showPron ? h('span', { class: 'wl-pron' }, w.pron) : null,
      h('span', { class: 'wl-n' }, h('span', { lang: C.nat }, w.n), ' · ', h('span', { lang: 'en' }, w.en)));
    li.append(h('div', { class: 'wl-row' }, btn, speakerBtn(rm('Odtwórz: ', 'Ouvir: ') + w.t, () => sayT(w.t, w.audio))));
    if (openId === w.id) li.append(details(w));
    return li;
  }

  const input = h('input', { class: 'wl-search', type: 'search', placeholder: rm('Szukaj po polsku, portugalsku, angielsku', 'Busque em polonês, português ou inglês'), 'aria-label': rm('Szukaj słówka', 'Buscar palavra'),
    autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search',
    oninput: () => { shown = PAGE; openId = null; render(); },
    onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') input.blur(); } });
  const chips = h('div', { class: 'wl-filters', role: 'group', 'aria-label': rm('Filtr', 'Filtro') }, ...FILTERS.map(([id, label]) =>
    h('button', { class: 'chip', 'data-f': id, 'aria-pressed': String(filter === id), onclick: () => {
      filter = id; shown = PAGE; openId = null;
      chips.querySelectorAll<HTMLElement>('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.f === id)));
      render();
    } }, label)));
  const count = h('p', { class: 'hint wl-count', 'aria-live': 'polite' });
  const list = h('ul', { class: 'wl-list' });
  const more = h('button', { class: 'btn wl-more', onclick: () => { shown += PAGE; render(); } });

  function render() {
    const base = pool();
    const found = searchWords(base, input.value);
    clear(list);
    list.append(...found.slice(0, shown).map(row));
    count.textContent = found.length ? rm(`Słówka: ${found.length}`, `Palavras: ${found.length}`)
      : base.length ? rm('Nic nie znaleziono. Spróbuj krótszego fragmentu albo filtra „Wszystkie”.', 'Nada encontrado. Tente um pedaço menor ou o filtro „Todas”.')
        : filter === 'hard' ? rm('Nie masz jeszcze trudnych słówek.', 'Você ainda não tem palavras difíceis.') : rm('Nie masz jeszcze poznanych słówek.', 'Você ainda não aprendeu palavras.');
    more.textContent = rm(`Pokaż więcej (zostało ${found.length - shown})`, `Mostrar mais (faltam ${found.length - shown})`);
    more.classList.toggle('hidden', found.length <= shown);
  }

  root.append(h('main', { class: 'page wl' }, topbar(rm('Słówka', 'Palavras')), input, chips, count, list, more));
  render();
  return () => { stopSpeaking(); stopAudio(); };
};
export default wordsView;
