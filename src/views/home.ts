import { h } from '../lib/dom';
import type { View } from '../router';
import * as store from '../lib/store';
import { exportBackup } from '../lib/backup';
import { toast } from './ui';
import { sayPt } from '../lib/voice';
import { unlockAudio } from '../lib/audio';
import { unlockSpeech } from '../lib/tts';
import { sunWaves } from './art';

const GREETINGS: [string, string, string][] = [
  ['Oi, Radek! Bora estudar?', 'oj, HA-dek! BO-ra esz-tu-DA(h)?', 'Cześć, Radek! Uczymy się?'],
  ['E aí, Radek, tudo massa?', 'i a-I, HA-dek, TU-du MA-sa?', 'Siema, Radek, wszystko super?'],
  ['Oxe, Radek! Bora pro português?', 'O-szi, HA-dek! BO-ra pru poh-tu-GEJS?', 'Ej, Radek! Lecimy z portugalskim?'],
  ['Bom dia, meu rei! Vamos lá?', 'bõ DI-a, mew hej! VÃ-mus la?', 'Dzień dobry, królu! Lecimy?'],
  ['Eita, Radek! Hoje tem papo novo.', 'EJ-ta, HA-dek! O-żi tẽj PA-pu NO-vu.', 'O, Radek! Dziś nowa pogadanka.'],
];

const home: View = async (root) => {
  await store.load();
  const total = 1000;
  const mastered = store.masteredCount();
  const introduced = store.introducedCount();
  const due = store.dueCards('mixed').length;
  const g = GREETINGS[new Date().getDate() % GREETINGS.length];
  const reviewDay = store.isReviewDay();

  const banner = store.backupReminderDue()
    ? h('div', { class: 'banner', role: 'note' },
        h('span', null, '💾 Minął tydzień od ostatniej kopii postępów.'),
        h('button', { class: 'btn small yellow', onclick: async () => { const r = await exportBackup(); if (r !== 'cancelled') { toast('Kopia zapisana ✓'); banner?.remove(); } } }, 'Zrób kopię'))
    : null;

  root.append(h('main', { class: 'page home', onpointerdown: () => { unlockAudio(); unlockSpeech(); } },
    h('header', { class: 'hero' },
      sunWaves(),
      h('div', { class: 'hero-text' },
        h('p', { class: 'brand' }, 'Papo Potiguar'),
        h('h1', { lang: 'pt-BR' }, g[0], ' ', h('button', { class: 'icon-btn light', 'aria-label': 'Odtwórz powitanie', onclick: () => sayPt(g[0]) }, '🔊')),
        h('p', { class: 'hero-pron' }, '„' + g[1] + '” — ' + g[2]))),
    banner,
    h('section', { class: 'progress-box', 'aria-label': 'Postęp' },
      h('div', { class: 'progress-label' }, h('span', null, 'Opanowane'), h('strong', null, `${mastered} / ${total}`)),
      h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(mastered) }, h('div', { class: 'bar-fill', style: `width:${(mastered / total) * 100}%` })),
      h('p', { class: 'hint' }, `Poznane: ${introduced} · do powtórki teraz: ${due}${reviewDay ? ' · dziś dzień powtórki (bez nowych)' : ''}`)),
    h('nav', { class: 'home-nav' },
      h('a', { class: 'btn big primary', href: '#/plan' }, '☀️ Plan na dziś'),
      h('a', { class: 'btn big navy', href: '#/auto' }, '🚗 Tryb Auto'),
      h('div', { class: 'home-grid' },
        h('a', { class: 'btn teal', href: '#/fiszki' }, '🃏 Fiszki'),
        h('a', { class: 'btn teal', href: '#/lekcje' }, '💬 Lekcje'),
        h('a', { class: 'btn teal', href: '#/gry' }, '🎲 Gry'),
        h('a', { class: 'btn', href: '#/ustawienia' }, '⚙️ Ustawienia'))),
  ));
};
export default home;
