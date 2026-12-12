import { h } from '../lib/dom';
import { icon } from '../lib/icons';
import type { View } from '../router';
import * as store from '../lib/store';
import { exportBackup } from '../lib/backup';
import { toast } from './ui';
import { sayPt } from '../lib/voice';
import { unlockAudio } from '../lib/audio';
import { unlockSpeech } from '../lib/tts';
import { cordelSun } from './art';
import { kvGet } from '../lib/db';
import { ymd } from '../lib/dates';
import { completedLessons } from '../lib/lessons';
import { loadLessons } from '../lib/data';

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
        h('span', null, 'Minął tydzień od ostatniej kopii postępów.'),
        h('button', { class: 'btn small yellow', onclick: async () => { const r = await exportBackup(); if (r !== 'cancelled') { toast('Kopia zapisana ✓'); banner?.remove(); } } }, 'Zrób kopię'))
    : null;

  const studyDay = store.studyDayNumber();
  const planDone = ((await kvGet<string[]>('plan:' + ymd())) || []).length;
  const lessonsDone = completedLessons().size;
  const lessonsTotal = (await loadLessons().catch(() => [])).length;
  const row = (num: string, href: string, title: string, meta: string) =>
    h('a', { class: 'menu-row', href }, h('span', { class: 'menu-num', 'aria-hidden': 'true' }, num), h('span', { class: 'menu-title' }, title), h('span', { class: 'menu-meta' }, meta));

  root.append(h('main', { class: 'page home', onpointerdown: () => { unlockAudio(); unlockSpeech(); } },
    h('header', { class: 'masthead' },
      cordelSun(),
      h('div', { class: 'masthead-txt' },
        h('span', { class: 'kicker' }, `Folheto nº ${studyDay} · Natal`),
        h('p', { class: 'brand' }, 'Papo', h('br'), 'Potiguar'))),
    h('section', { class: 'greet' },
      h('h1', { lang: 'pt-BR' }, g[0], ' ', h('button', { class: 'icon-btn', 'aria-label': 'Odtwórz powitanie', onclick: () => sayPt(g[0]) }, icon('speaker'))),
      h('p', { class: 'greet-sub' }, g[1] + ' — ' + g[2])),
    banner,
    h('a', { class: 'cta', href: '#/plan' },
      h('span', { class: 'cta-txt' },
        h('strong', null, reviewDay ? 'Dia de revisão' : 'Plan do dia'),
        h('span', null, planDone ? `Zrobione etapy: ${planDone} · kontynuuj` : reviewDay ? 'Dziś powtórki, bez nowych słówek' : 'Ok. 45 min · zaczynamy od rozgrzewki')),
      h('span', { class: 'cta-arrow', 'aria-hidden': 'true' }, '→')),
    h('nav', { class: 'menu', 'aria-label': 'Menu' },
      row('I', '#/auto', 'Tryb Auto', 'bez rąk'),
      row('II', '#/fiszki', 'Fiszki', due ? `${due} do powtórki` : 'nowe słówka'),
      row('III', '#/lekcje', 'Lekcje-dialogi', lessonsTotal ? `${lessonsDone} z ${lessonsTotal}` : `${lessonsDone}`),
      row('IV', '#/gry', 'Gry', '6 gier'),
      row('V', '#/ustawienia', 'Ustawienia', 'kopia, głos')),
    h('section', { class: 'stats', 'aria-label': 'Postęp' },
      h('div', null, h('strong', null, String(mastered)), h('span', null, `opanowane z ${total}`)),
      h('div', null, h('strong', null, String(introduced)), h('span', null, 'poznane')),
      h('div', null, h('strong', { class: due ? 'red' : '' }, String(due)), h('span', null, 'do powtórki'))),
  ));
};
export default home;
