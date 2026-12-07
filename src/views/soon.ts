import { h } from '../lib/dom';
import type { View } from '../router';
import { topbar } from './ui';

const soon: View = (root) => {
  root.append(h('main', { class: 'page' }, topbar('Wkrótce'), h('p', null, 'Ta część apki jest jeszcze w budowie.'), h('a', { class: 'btn', href: '#/' }, 'Na start')));
};
export default soon;
