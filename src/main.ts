import './styles/main.css';
import { route, startRouter } from './router';

const soon = () => import('./views/soon').then((m) => m.default);
route('', () => import('./views/home').then((m) => m.default));
route('test', () => import('./views/test').then((m) => m.default));
route('fiszki', () => import('./views/cards').then((m) => m.default));
route('ustawienia', () => import('./views/settings').then((m) => m.default));
route('plan', soon);
route('auto', () => import('./views/auto').then((m) => m.default));
route('lekcje', soon);

startRouter(document.getElementById('app')!);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => { /* offline niedostępny */ });
}
