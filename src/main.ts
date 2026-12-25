import './styles/main.css';
import { route, startRouter } from './router';
import { course, rm } from './lib/course';
import { installAutoUnlock } from './lib/audio';
import { recordingsReady } from './lib/voice';
import { loadVoices, unlockSpeech } from './lib/tts';

document.documentElement.lang = course().nat.slice(0, 2);
document.title = rm('Papo Potiguar', 'Cebula Talk');
// Kurs Mariny = „Cebula Talk” z logo cebuli: ikona, nazwa i manifest dla „Dodaj do ekranu głównego”.
if (course().id === 'pl') {
  const set = (sel: string, attr: string, v: string) => document.querySelector(sel)?.setAttribute(attr, v);
  set('link[rel="manifest"]', 'href', './manifest-pl.webmanifest');
  set('link[rel="icon"]', 'href', './icons/cebula.svg');
  set('link[rel="apple-touch-icon"]', 'href', './icons/cebula-apple-touch-icon.png');
  set('meta[name="apple-mobile-web-app-title"]', 'content', 'Cebula Talk');
  set('meta[name="description"]', 'content', 'Polonês de Wrocław — palavras, Modo Auto, lições.');
}

route('', () => import('./views/home').then((m) => m.default));
route('test', () => import('./views/test').then((m) => m.default));
route('fiszki', () => import('./views/cards').then((m) => m.default));
route('ustawienia', () => import('./views/settings').then((m) => m.default));
route('plan', () => import('./views/plan').then((m) => m.default));
route('auto', () => import('./views/auto').then((m) => m.default));
route('slowka', () => import('./views/words').then((m) => m.default));
route('gry', () => import('./views/games').then((m) => m.gameList));
route('gra', () => import('./views/games').then((m) => m.gameRun));
route('lekcje', () => import('./views/lessons').then((m) => m.lessonList));
route('lekcja', () => import('./views/lessons').then((m) => m.lessonPlayer));

// Dźwięk gotowy zanim ktoś stuknie w głośnik: wynik sprawdzenia nagrań i lista głosów w pamięci,
// a pierwszy dotyk ekranu odblokowuje odtwarzanie (iOS).
recordingsReady();
loadVoices();
installAutoUnlock(unlockSpeech);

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
