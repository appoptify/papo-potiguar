import './styles/main.css';
import { route, startRouter } from './router';
import { course, rm } from './lib/course';

document.documentElement.lang = course().nat.slice(0, 2);
document.title = rm('Papo Potiguar', 'Papo Polaco');

route('', () => import('./views/home').then((m) => m.default));
route('test', () => import('./views/test').then((m) => m.default));
route('fiszki', () => import('./views/cards').then((m) => m.default));
route('ustawienia', () => import('./views/settings').then((m) => m.default));
route('plan', () => import('./views/plan').then((m) => m.default));
route('auto', () => import('./views/auto').then((m) => m.default));
route('gry', () => import('./views/games').then((m) => m.gameList));
route('gra', () => import('./views/games').then((m) => m.gameRun));
route('lekcje', () => import('./views/lessons').then((m) => m.lessonList));
route('lekcja', () => import('./views/lessons').then((m) => m.lessonPlayer));

startRouter(document.getElementById('app')!);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => { /* offline niedostępny */ });
  // Nowa wersja apki: przeładuj raz (ale nie w trakcie jazdy w Trybie Auto).
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    if (document.body.classList.contains('auto-running')) return;
    reloaded = true;
    location.reload();
  });
}
