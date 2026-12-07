import { h } from '../lib/dom';
import type { View } from '../router';

const home: View = (root) => {
  root.append(
    h('main', { class: 'page' },
      h('h1', null, 'Papo Potiguar'),
      h('p', null, 'Faza 0 — strona diagnostyczna. Reszta apki w budowie.'),
      h('a', { class: 'btn big primary', href: '#/test' }, '🔧 Test dźwięku i mikrofonu'),
    ),
  );
};
export default home;
