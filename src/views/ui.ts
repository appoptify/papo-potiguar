/** Wspólne elementy interfejsu. */
import { h } from '../lib/dom';
import { icon } from '../lib/icons';
import { rm } from '../lib/course';

export function topbar(title: string, back = '#/', ...extra: (HTMLElement | null)[]) {
  return h('header', { class: 'topbar' }, h('a', { href: back, class: 'back', 'aria-label': rm('Wróć', 'Voltar') }, '←'), h('h1', null, title), ...extra);
}

export function speakerBtn(label: string, fn: () => unknown, cls = '') {
  return h('button', { class: 'icon-btn ' + cls, 'aria-label': label, title: label, onclick: (e: Event) => { e.stopPropagation(); fn(); } }, icon('speaker'));
}

export function toast(msg: string, ms = 2500) {
  const el = h('div', { class: 'toast', role: 'status' }, msg);
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('show'), 10);
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, ms);
}

export function loadingView(root: HTMLElement, text = rm('Ładowanie…', 'Carregando…')) {
  root.append(h('main', { class: 'page' }, h('p', { class: 'muted' }, text)));
}

export function errorView(root: HTMLElement, err: unknown) {
  root.append(h('main', { class: 'page' }, h('h1', null, rm('Oxe! Coś poszło nie tak', 'Ops! Algo deu errado')), h('p', null, String(err)), h('a', { class: 'btn', href: '#/' }, rm('Na start', 'Início'))));
}
