import { h } from '../lib/dom';
import { icon } from '../lib/icons';
import type { View } from '../router';
import * as store from '../lib/store';
import { exportBackup } from '../lib/backup';
import { toast } from './ui';
import { sayT } from '../lib/voice';
import { course, rm } from '../lib/course';
import { unlockAudio } from '../lib/audio';
import { unlockSpeech } from '../lib/tts';
import { cordelSun, cordelOnion } from './art';
import { kvGet } from '../lib/db';
import { ymd } from '../lib/dates';
import { completedLessons } from '../lib/lessons';
import { loadLessons } from '../lib/data';

const home: View = async (root) => {
  await store.load();
  const total = 1000;
  const mastered = store.masteredCount();
  const introduced = store.introducedCount();
  const due = store.dueCards('mixed').length;
  const C = course();
  const G = C.content.greetings;
  const g = G[new Date().getDate() % G.length];
  const reviewDay = store.isReviewDay();

  const banner = store.backupReminderDue()
    ? h('div', { class: 'banner', role: 'note' },
        h('span', null, rm('Minął tydzień od ostatniej kopii postępów.', 'Já faz uma semana desde o último backup.')),
        h('button', { class: 'btn small yellow', onclick: async () => { const r = await exportBackup(); if (r !== 'cancelled') { toast(rm('Kopia zapisana ✓', 'Backup salvo ✓')); banner?.remove(); } } }, rm('Zrób kopię', 'Fazer backup')))
    : null;

  const studyDay = store.studyDayNumber();
  const planDone = ((await kvGet<string[]>('plan:' + ymd())) || []).length;
  const lessonsDone = completedLessons().size;
  const lessonsTotal = (await loadLessons().catch(() => [])).length;
  const row = (num: string, href: string, title: string, meta: string) =>
    h('a', { class: 'menu-row', href }, h('span', { class: 'menu-num', 'aria-hidden': 'true' }, num), h('span', { class: 'menu-title' }, title), h('span', { class: 'menu-meta' }, meta));

  root.append(h('main', { class: 'page home', onpointerdown: () => { unlockAudio(); unlockSpeech(); } },
    h('header', { class: 'masthead' },
      rm(cordelSun(), cordelOnion()),
      h('div', { class: 'masthead-txt' },
        h('span', { class: 'kicker' }, rm(`Folheto nº ${studyDay} · Natal`, `Zeszyt nr ${studyDay} · Wrocław`)),
        h('p', { class: 'brand' }, rm('Papo', 'Cebula'), h('br'), rm('Potiguar', 'Talk')))),
    h('section', { class: 'greet' },
      h('h1', { lang: C.tgt }, g[0], ' ', h('button', { class: 'icon-btn', 'aria-label': rm('Odtwórz powitanie', 'Ouvir a saudação'), onclick: () => sayT(g[0]) }, icon('speaker'))),
      h('p', { class: 'greet-sub' }, g[1] + ' — ' + g[2])),
    banner,
    h('a', { class: 'cta', href: '#/plan' },
      h('span', { class: 'cta-txt' },
        h('strong', null, reviewDay ? rm('Dia de revisão', 'Dzień powtórki') : rm('Plan do dia', 'Plan dnia')),
        h('span', null, planDone ? rm(`Zrobione etapy: ${planDone} · kontynuuj`, `Etapas feitas: ${planDone} · continuar`) : reviewDay ? rm('Dziś powtórki, bez nowych słówek', 'Hoje só revisões, sem palavras novas') : rm('Ok. 45 min · zaczynamy od rozgrzewki', 'Uns 45 min · começa com aquecimento'))),
      h('span', { class: 'cta-arrow', 'aria-hidden': 'true' }, '→')),
    h('nav', { class: 'menu', 'aria-label': 'Menu' },
      row('I', '#/auto', rm('Tryb Auto', 'Modo Auto'), rm('bez rąk', 'sem as mãos')),
      row('II', '#/fiszki', rm('Fiszki', 'Cartões'), due ? rm(`${due} do powtórki`, `${due} para revisar`) : rm('nowe słówka', 'palavras novas')),
      row('III', '#/lekcje', rm('Lekcje-dialogi', 'Lições-diálogos'), lessonsTotal ? rm(`${lessonsDone} z ${lessonsTotal}`, `${lessonsDone} de ${lessonsTotal}`) : `${lessonsDone}`),
      row('IV', '#/gry', rm('Gry', 'Jogos'), rm('6 gier', '6 jogos')),
      row('V', '#/slowka', rm('Słówka', 'Palavras'), rm('lista i szukanie', 'lista e busca')),
      row('VI', '#/ustawienia', rm('Ustawienia', 'Ajustes'), rm('kopia, głos, kurs', 'backup, voz, curso'))),
    h('section', { class: 'stats', 'aria-label': rm('Postęp', 'Progresso') },
      h('div', null, h('strong', null, String(mastered)), h('span', null, rm(`opanowane z ${total}`, `dominadas de ${total}`))),
      h('div', null, h('strong', null, String(introduced)), h('span', null, rm('poznane', 'aprendidas'))),
      h('div', null, h('strong', { class: due ? 'red' : '' }, String(due)), h('span', null, rm('do powtórki', 'para revisar')))),
  ));
};
export default home;
