import { h } from '../lib/dom';
import type { View } from '../router';
import { topbar } from './ui';
import { mountFlashcards } from './flashcards';
import * as store from '../lib/store';
import type { DirSetting } from '../lib/types';
import { rm } from '../lib/course';
import { dirLabels } from './settings';

/**
 * Ekran fiszek z przełącznikiem kierunku (3 przyciski zamiast listy — jedno stuknięcie).
 * Zmiana kierunku zawsze najpierw zamyka poprzednią sesję fiszek, a szybkie kolejne stuknięcia
 * nie uruchamiają kilku sesji naraz (numer `gen`) — wcześniej przełączanie potrafiło „zawiesić” fiszki.
 */
const cards: View = async (root, params) => {
  await store.load();
  const host = h('div');
  let cleanup: (() => void) | null = null;
  let gen = 0;
  const mode = (params.get('tryb') as 'all' | 'review' | 'new') || 'all';

  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': rm('Kierunek', 'Direção') });
  const paint = (d: DirSetting) => seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dir === d)));
  for (const [d, label] of dirLabels()) {
    seg.append(h('button', { class: 'seg-btn', 'data-dir': d, onclick: async () => {
      if (store.getSettings().cardDir === d) return;
      paint(d);
      await store.saveSettings({ cardDir: d });
      start();
    } }, label));
  }
  paint(store.getSettings().cardDir);

  async function start() {
    const my = ++gen;
    cleanup?.(); cleanup = null;
    host.replaceChildren(h('p', { class: 'hint center' }, rm('Ładuję…', 'Carregando…')));
    const box = h('div');
    const stop = await mountFlashcards(box, { mode, onAgain: () => start() });
    if (my !== gen) { stop(); return; }   // w międzyczasie kliknięto inny kierunek — ta sesja już niepotrzebna
    cleanup = stop;
    host.replaceChildren(box);
  }

  root.append(h('main', { class: 'page fc-page' }, topbar(rm('Fiszki', 'Cartões'), '#/'), seg, host));
  await start();
  return () => { gen++; cleanup?.(); };
};
export default cards;
