import './styles/main.css';
import { route, startRouter } from './router';

route('', () => import('./views/home').then((m) => m.default));
route('test', () => import('./views/test').then((m) => m.default));

startRouter(document.getElementById('app')!);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => { /* offline niedostępny */ });
}
