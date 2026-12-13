/** Tryb Auto — po „Start” wszystko głosem (SPEC 4). */
import { h, clear, sleep } from '../lib/dom';
import { icon } from '../lib/icons';
import type { View } from '../router';
import * as store from '../lib/store';
import { loadWords, loadLessons, wordById } from '../lib/data';
import { AutoPlan, detectCommand, type AutoItem } from '../lib/auto-plan';
import { sayPt, sayPtSlow, sayPl, sayEn } from '../lib/voice';
import { speak, stopSpeaking, unlockSpeech } from '../lib/tts';
import { playSound, unlockAudio, stopAudio } from '../lib/audio';
import { listen, sttSupported, getSttStatus, setSttStatus, judgeStt, type SttLang } from '../lib/stt';
import { bestScore } from '../lib/grade';
import { keepAwake, releaseAwake } from '../lib/wakelock';
import { isStandalone, isIOS, safariUrl } from '../lib/env';
import type { Dir, Lesson } from '../lib/types';

const SESSION_SOFT_MAX_MS = 50 * 60_000;
const ANNOUNCE_EVERY_MS = 10 * 60_000;
const MAX_ERR_STREAK = 3;      // CLAUDE.md 13: maks. 3 restarty rozpoznawania z rzędu bez wyniku
const PRAISE = ['Isso!', 'Arretado!', 'Massa!', 'Tá massa, visse?', 'Muito bem!', 'Boa!'];
const OOPS = ['Oxe, quase!', 'Quase!', 'Bora de novo.'];
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

const auto: View = async (root, params) => {
  await store.load();
  const [words, lessons] = await Promise.all([loadWords(), loadLessons()]);
  const s = store.getSettings();
  const standalone = isStandalone();
  const sttStatus = getSttStatus();
  const micPossible = sttSupported() && !s.autoListenOnly;
  let listenOnly = !micPossible || params.get('sluchanie') === '1';

  let alive = true;
  let controller: AbortController | null = null;
  const cleanup = () => {
    alive = false; controller?.abort(); stopSpeaking(); stopAudio(); releaseAwake();
    document.body.classList.remove('auto-running');
  };

  // ---------- ekran startowy ----------
  const due = store.dueCards(s.autoDir).length;
  const newCount = store.newLeftToday();
  const warnSafari = standalone && isIOS() && sttStatus !== 'ok' && micPossible;
  const modeToggle = h('label', { class: 'field toggle auto-toggle' }, h('span', null, 'Tryb słuchania', h('small', { class: 'hint' }, 'bez mikrofonu i oceniania — apka robi pauzę na Twoją odpowiedź')),
    h('input', { type: 'checkbox', checked: listenOnly, disabled: !micPossible && !s.autoListenOnly ? true : undefined, onchange: (e: Event) => { listenOnly = (e.target as HTMLInputElement).checked; } }));

  root.append(h('main', { class: 'page auto-start' },
    h('header', { class: 'topbar' }, h('a', { href: '#/', class: 'back', 'aria-label': 'Wróć' }, '←'), h('h1', null, 'Tryb Auto')),
    h('p', { class: 'auto-summary' }, `Dziś: ${due} powtórek · ${newCount} nowych słówek${store.isReviewDay() ? ' (dzień powtórki)' : ''}`),
    warnSafari ? h('div', { class: 'banner warn' },
      h('div', null, h('strong', null, sttStatus === 'fail' ? 'Rozpoznawanie mowy nie działa w trybie ekranu głównego.' : 'Na iPhonie rozpoznawanie mowy może nie działać z ekranu głównego.'),
        h('p', null, 'Na iPhonie otwórz tryb Auto w Safari — albo jedź w trybie słuchania.')),
      h('a', { class: 'btn small yellow', href: safariUrl('#/auto') }, 'Otwórz w Safari')) : null,
    !sttSupported() ? h('p', { class: 'hint' }, 'Ta przeglądarka nie ma rozpoznawania mowy — będzie tryb słuchania.') : null,
    h('button', { class: 'auto-go', 'aria-label': 'Start', onclick: () => start() }, h('span', null, 'Start')),
    h('p', { class: 'hint center' }, 'Stuknij Start na postoju. Potem wszystko głosem. Komendy: „pauza”, „dalej”, „powtórz”, „nie wiem”, „koniec”.'),
    modeToggle,
    h('p', { class: 'hint center' }, 'Ekran nie powinien gasnąć. Jeśli gaśnie — ustaw Ustawienia → Ekran i jasność → Autoblokada → Nigdy na czas jazdy.'),
  ));

  // ---------- sesja ----------
  async function start() {
    // To stuknięcie odblokowuje dźwięk i mowę na iOS.
    unlockAudio(); unlockSpeech();
    document.body.classList.add('auto-running');
    const awake = await keepAwake();

    const phaseEl = h('div', { class: 'auto-phase' }, 'Start');
    const wordEl = h('div', { class: 'auto-word' }, 'Bora!');
    const subEl = h('div', { class: 'auto-sub' }, '');
    const micEl = h('div', { class: 'auto-mic', 'aria-hidden': 'true' }, icon('mic'));
    const barFill = h('div', { class: 'bar-fill' });
    const info = h('div', { class: 'auto-info', 'aria-live': 'polite' }, '');
    const resumeBtn = h('button', { class: 'auto-go resume hidden', 'aria-label': 'Wznów' }, h('span', null, 'Wznów'));
    const pauseBtn = h('button', { class: 'btn small', onclick: () => { pauseRequested = true; controller?.abort(); } }, icon('pause'), ' Pauza');
    const endBtn = h('button', { class: 'btn small coral', onclick: () => { endRequested = true; controller?.abort(); } }, icon('stop'), ' Koniec');
    clear(root);
    root.append(h('main', { class: 'page auto-run' },
      h('div', { class: 'auto-head' }, phaseEl, h('div', { class: 'bar' }, barFill)),
      h('div', { class: 'auto-center' }, wordEl, subEl, micEl, info),
      resumeBtn,
      h('div', { class: 'auto-foot' }, pauseBtn, endBtn)));

    const setWord = (big: string, sub = '', lang?: string) => { wordEl.textContent = big; subEl.textContent = sub; if (lang) wordEl.setAttribute('lang', lang); };
    const mic = (on: boolean) => micEl.classList.toggle('on', on);

    // plan
    const reviews = store.dueCards(s.autoDir).slice(0, 80).map((c) => ({ wordId: c.wordId, dir: c.dir }));
    const unpr = store.unpracticedCards(s.autoDir).slice(0, 20).map((c) => ({ wordId: c.wordId, dir: c.dir }));
    const newIds = store.nextNewWords(words, store.newLeftToday()).map((w) => w.id);
    const maxRank = Math.max(store.maxIntroducedRank(words), newIds.length ? (words.find((w) => w.id === newIds[newIds.length - 1])?.rank ?? 0) : 0);
    const lesson = [...lessons].filter((l) => l.requires_rank <= Math.max(maxRank, 25)).pop();
    const drills = lesson ? lesson.drill.slice(0, 6).map((_, i) => ({ lessonId: lesson.id, index: i })) : [];
    const sessionStart = Date.now();
    const plan = new AutoPlan({ reviews: [...reviews, ...unpr], newIds, drills, dir: s.autoDir,
      hard: () => store.hardCards(10, sessionStart).map((c) => ({ wordId: c.wordId, dir: c.dir })) });
    const total = reviews.length + unpr.length + newIds.length * 4 + drills.length;
    let doneItems = 0, okCount = 0, badCount = 0, newDone = 0;
    let errStreak = 0;
    let pauseRequested = false, endRequested = false;
    let lastAnnounce = sessionStart;

    const progress = () => { barFill.style.width = Math.min(100, (doneItems / Math.max(1, total)) * 100) + '%'; };

    async function listenFor(lang: SttLang, ms: number) {
      controller = new AbortController();
      const r = await listen(lang, { timeoutMs: ms, signal: controller.signal, onReady: () => mic(true), onInterim: (t) => { info.textContent = '… ' + t; } });
      mic(false); info.textContent = '';
      controller = null;
      const verdict = judgeStt(r);
      if (verdict === 'ok') { errStreak = 0; setSttStatus('ok'); }
      else if (r.error && !['no-speech', 'aborted'].includes(r.error)) errStreak++;
      else if (!r.started) errStreak++;
      else errStreak = 0;
      if (verdict === 'fail' && errStreak >= MAX_ERR_STREAK) setSttStatus('fail');
      return r;
    }

    async function micFailed() {
      listenOnly = true;
      phaseEl.textContent = 'Tryb słuchania';
      await sayPl('Rozpoznawanie mowy nie odpowiada. Przechodzę w tryb słuchania: mów odpowiedź na głos, a ja podam poprawną.');
    }

    async function waitResume(): Promise<void> {
      pauseRequested = false;
      phaseEl.textContent = 'Pauza';
      setWord('Pauza', listenOnly ? 'Stuknij „Wznów” na postoju' : 'Powiedz „dalej”');
      resumeBtn.classList.remove('hidden');
      let resolveTap: () => void = () => {};
      const tapped = new Promise<void>((r) => { resolveTap = r; });
      resumeBtn.onclick = () => { unlockAudio(); controller?.abort(); resolveTap(); };
      await sayPl(listenOnly ? 'Pauza. Stuknij „Wznów”, gdy będziesz na postoju.' : 'Pauza. Powiedz „dalej”, żeby wrócić.');
      let tappedFlag = false;
      tapped.then(() => { tappedFlag = true; });
      if (!listenOnly) {
        let errs = 0;
        for (let i = 0; i < 40 && alive && !tappedFlag && !endRequested; i++) {
          const r = await listenFor('pl-PL', 8000);
          const cmd = detectCommand([r.text, ...r.alternatives], true);
          if (cmd === 'resume') break;
          if (cmd === 'end') { endRequested = true; break; }
          if (r.error && !['no-speech', 'aborted'].includes(r.error)) { if (++errs >= MAX_ERR_STREAK) { await sayPl('Nie słyszę komend. Stuknij „Wznów” na postoju.'); await tapped; break; } }
          else errs = 0;
          if (i === 39) { await sayPl('Czekam. Stuknij „Wznów” na postoju.'); await tapped; }
        }
      } else await tapped;
      resumeBtn.classList.add('hidden');
      if (alive && !endRequested) await sayPt('Bora!');
    }

    async function ask(prompt: () => Promise<void>, lang: SttLang, accepted: string[]): Promise<{ ok: boolean; heard: string; skipped?: boolean }> {
      for (let attempt = 0; attempt < 4 && alive; attempt++) {
        if (pauseRequested) await waitResume();
        if (endRequested) return { ok: false, heard: '', skipped: true };
        await prompt();
        await playSound('bip');
        if (listenOnly) {
          mic(true); await sleep(s.autoAnswerSec * 1000); mic(false);
          return { ok: false, heard: '' };
        }
        const r = await listenFor(lang, s.autoAnswerSec * 1000);
        if (pauseRequested || endRequested) { if (endRequested) return { ok: false, heard: '', skipped: true }; continue; }
        if (errStreak >= MAX_ERR_STREAK) { await micFailed(); return { ok: false, heard: '' }; }
        const texts = [r.text, ...r.alternatives];
        const b = bestScore(texts, accepted);
        if (b.score >= s.threshold) return { ok: true, heard: r.text };
        const cmd = detectCommand(texts);
        if (cmd === 'repeat') continue;
        if (cmd === 'pause') { await waitResume(); continue; }
        if (cmd === 'end') { endRequested = true; return { ok: false, heard: '', skipped: true }; }
        if (cmd === 'dontknow') return { ok: false, heard: '' };
        return { ok: false, heard: r.text };
      }
      return { ok: false, heard: '' };
    }

    async function feedback(ok: boolean, heard: string, lang: SttLang) {
      if (listenOnly) return;
      await playSound(ok ? 'ok' : 'err');
      if (ok) { if (Math.random() < 0.3) await sayPt(pick(PRAISE)); }
      else if (heard) { await sayPl('Usłyszałem:'); await speak(heard, lang); }
      else if (Math.random() < 0.3) await sayPt(pick(OOPS));
    }

    async function doWord(item: Extract<AutoItem, { wordId: string }>) {
      const w = await wordById(item.wordId);
      if (!w) return;
      const dir: Dir = item.dir;
      if (item.type === 'intro') {
        phaseEl.textContent = 'Nowe słówko';
        await store.introduce(w.id, true); newDone++;
        setWord(w.pt, `${w.pl} · ${w.en}`, 'pt-BR');
        await sayPl(w.pl); if (s.autoReadEnglish) await sayEn(w.en);
        await sayPt(w.pt, w.audio); await sleep(2000);       // shadowing: normalnie, potem wolniej
        await sayPtSlow(w.pt, w.slow_audio); await sleep(1800);
        if (s.autoExamples) { await sayPt(w.ex_pt, w.ex_audio); await sayPl(w.ex_pl); }
        plan.introduced(w.id, Date.now());
        return;
      }
      phaseEl.textContent = item.type === 'review' ? 'Powtórki' : item.type === 'hard' ? 'Trudne z dziś' : 'Pytanie';
      const pl2pt = dir === 'pl2pt';
      setWord(pl2pt ? w.pl : w.pt, pl2pt ? w.en : '', pl2pt ? 'pl' : 'pt-BR');
      const res = pl2pt
        ? await ask(async () => { await sayPl(w.pl); if (s.autoReadEnglish) await sayEn(w.en); }, 'pt-BR', w.accept_pt)
        : await ask(() => sayPt(w.pt, w.audio), 'pl-PL', [...w.accept_pl, ...w.accept_en]);
      if (res.skipped) return;
      await feedback(res.ok, res.heard, pl2pt ? 'pt-BR' : 'pl-PL');
      // Zawsze poprawna odpowiedź + shadowing
      setWord(w.pt, `${w.pl} · ${w.en}`, 'pt-BR');
      if (pl2pt) {
        await sayPt(w.pt, w.audio); await sleep(2000);
        if (!res.ok && !listenOnly) { await sayPtSlow(w.pt, w.slow_audio); await sleep(1800); } // po błędzie jeszcze raz wolniej
      }
      else { await sayPl(w.pl); if (s.autoReadEnglish) await sayEn(w.en); await sayPt(w.pt, w.audio); await sleep(1800); }
      const withExample = s.autoExamples && (item.type === 'review' || (item.type === 'test' && item.step === 0) || !res.ok);
      if (withExample) { await sayPt(w.ex_pt, w.ex_audio); await sayPl(w.ex_pl); }
      if (listenOnly) await store.markHeard(w.id, dir);
      else {
        await store.grade(w.id, dir, res.ok);
        if (res.ok) okCount++; else { badCount++; plan.failed(item, Date.now()); }
      }
    }

    async function doDrill(item: Extract<AutoItem, { type: 'drill' }>) {
      const l: Lesson | undefined = lessons.find((x) => x.id === item.lessonId);
      const d = l?.drill[item.index];
      if (!l || !d) return;
      phaseEl.textContent = 'Dryl: ' + l.pattern;
      if (item.index === 0) { await sayPl('Teraz dryl wzorca.'); await sayPt(l.pattern.replace(/_+/g, '…')); }
      setWord(d.pl, '', 'pl');
      const res = await ask(() => sayPl(d.pl), 'pt-BR', [d.pt, ...(d.accept_pt || [])]);
      if (res.skipped) return;
      await feedback(res.ok, res.heard, 'pt-BR');
      setWord(d.pt, d.pl, 'pt-BR');
      await sayPt(d.pt, d.audio); await sleep(1800);
      if (res.ok) okCount++; else if (!listenOnly) badCount++;
    }

    // ---------- start ----------
    phaseEl.textContent = 'Start';
    await sayPt('Bora! Começamos.');
    if (!awake) await sayPl('Uwaga: ekran może zgasnąć. Ustaw autoblokadę na nigdy.');
    await sayPl(`Dziś ${reviews.length + unpr.length} powtórek i ${newIds.length} nowych słówek. Komendy: pauza, powtórz, nie wiem, koniec.`);

    if (!listenOnly && getSttStatus() !== 'ok') {
      // Realny test mikrofonu na starcie (SPEC 4.6).
      setWord('Powiedz: „bora”', 'test mikrofonu');
      await sayPl('Test mikrofonu. Powiedz: bora.');
      await playSound('bip');
      const r = await listenFor('pt-BR', 5000);
      const v = judgeStt(r);
      if (v === 'fail') {
        setSttStatus('fail');
        await micFailed();
        if (standalone && isIOS()) await sayPl('Następnym razem otwórz tryb Auto w Safari.');
      } else if (v === 'ok') await sayPt('Massa! Te ouvi.');
      else await sayPl('Nic nie usłyszałem, ale jedziemy dalej.');
    }

    while (alive && !endRequested) {
      if (pauseRequested) { await waitResume(); continue; }
      const now = Date.now();
      if (now - lastAnnounce >= ANNOUNCE_EVERY_MS) { lastAnnounce = now; await sayPt('Mais dez minutos. Tá indo bem!'); }
      if (now - sessionStart > SESSION_SOFT_MAX_MS) { await sayPl('Minęło ponad 45 minut. Kończymy na dziś.'); break; }
      const item = plan.next(now);
      if (!item) break;
      if (item.type === 'drill') await doDrill(item); else await doWord(item);
      doneItems++; progress();
      await sleep(400);
    }

    // ---------- koniec ----------
    if (!alive) return;
    const minutes = Math.round((Date.now() - sessionStart) / 60000);
    await store.logDay({ seconds: (Date.now() - sessionStart) / 1000 });
    phaseEl.textContent = 'Fim!';
    setWord('Fim! Tá massa!', listenOnly ? `${minutes} min · ${newDone} nowych` : `${minutes} min · dobrze ${okCount} · do poprawy ${badCount} · nowe ${newDone}`, 'pt-BR');
    resumeBtn.classList.add('hidden');
    await sayPt('Fim! Tá massa, visse?');
    await sayPl(listenOnly ? `Koniec sesji. ${minutes} minut, ${newDone} nowych słówek.` : `Koniec sesji. ${minutes} minut. Dobrze: ${okCount}. Do poprawy: ${badCount}. Nowe słówka: ${newDone}.`);
    releaseAwake();
    document.body.classList.remove('auto-running');
    clear(root.querySelector('.auto-foot')!);
    root.querySelector('.auto-foot')!.append(h('a', { class: 'btn primary big', href: '#/' }, 'Na start'));
  }

  return cleanup;
};
export default auto;
