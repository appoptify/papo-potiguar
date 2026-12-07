import { h } from '../lib/dom';
import type { View } from '../router';
import { topbar } from './ui';
import { mountFlashcards } from './flashcards';
import * as store from '../lib/store';
import type { DirSetting } from '../lib/types';

const LABEL: Record<DirSetting, string> = { pl2pt: 'PL/EN → PT', pt2pl: 'PT → PL/EN', mixed: 'Mieszany' };

const cards: View = async (root, params) => {
  await store.load();
  const host = h('div');
  const dirSel = h('select', { class: 'chip-select', 'aria-label': 'Kierunek' },
    ...(['pl2pt', 'pt2pl', 'mixed'] as DirSetting[]).map((d) => h('option', { value: d, selected: store.getSettings().cardDir === d }, LABEL[d])));
  let cleanup: (() => void) | null = null;
  const start = async () => { cleanup?.(); host.innerHTML = ''; cleanup = await mountFlashcards(host, { mode: (params.get('tryb') as 'all' | 'review' | 'new') || 'all' }); };
  dirSel.addEventListener('change', async () => { await store.saveSettings({ cardDir: dirSel.value as DirSetting }); start(); });
  root.append(h('main', { class: 'page fc-page' }, topbar('Fiszki', '#/', dirSel), host));
  await start();
  return () => cleanup?.();
};
export default cards;
