/** Tryb Auto — po „Start” wszystko głosem (SPEC 4). */
import { h, clear, sleep } from '../lib/dom';
import { icon } from '../lib/icons';
import type { View } from '../router';
import * as store from '../lib/store';
import { loadWords, loadLessons, wordById } from '../lib/data';
import { AutoPlan, detectCommand, type AutoItem } from '../lib/auto-plan';
import * as voice from '../lib/voice';
import { course, rm } from '../lib/course';
import * as tts from '../lib/tts';
import { stopSpeaking, unlockSpeech } from '../lib/tts';
import * as audio from '../lib/audio';
import { unlockAudio, stopAudio } from '../lib/audio';
import { listen, sttSupported, getSttStatus, setSttStatus, judgeStt, type SttLang } from '../lib/stt';
import { bestScore } from '../lib/grade';
import { keepAwake, releaseAwake } from '../lib/wakelock';
import { isStandalone, isIOS, safariUrl } from '../lib/env';
import type { Dir, Lesson } from '../lib/types';

const SESSION_SOFT_MAX_MS = 50 * 60_000;
const ANNOUNCE_EVERY_MS = 10 * 60_000;
const MAX_ERR_STREAK = 3;      // CLAUDE.md 13: maks. 3 restarty rozpoznawania z rzędu bez wyniku
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

const auto: View = async (root, params) => {
  await store.load();
  const [words, lessons] = await Promise.all([loadWords(), loadLessons()]);
  const s = store.getSettings();
  const C = course();
  const T = C.content;
  const standalone = isStandalone();
  const sttStatus = getSttStatus();
  const micPossible = sttSupported() && !s.autoListenOnly;
  let listenOnly = !micPossible || params.get('sluchanie') === '1';

  let alive = true;
  let controller: AbortController | null = null;
  // Po wyjściu z ekranu reszta bieżącego słówka ma się nie odzywać.
  const sayT = async (...a: Parameters<typeof voice.sayT>) => { if (alive) await voice.sayT(...a); };
  const sayTSlow = async (...a: Parameters<typeof voice.sayTSlow>) => { if (alive) await voice.sayTSlow(...a); };
  const sayN = async (t: string) => { if (alive) await voice.sayN(t); };
  const sayEn = async (t: string) => { if (alive) await voice.sayEn(t); };
  const speak = async (...a: Parameters<typeof tts.speak>) => { if (alive) await tts.speak(...a); };
  const playSound = async (s: audio.Sound) => { if (alive) await audio.playSound(s); };
  const cleanup = () => {
    alive = false; controller?.abort(); stopSpeaking(); stopAudio(); releaseAwake();
    document.body.classList.remove('auto-running');
  };

  // ---------- ekran startowy ----------
  const due = store.dueCards(s.autoDir).length;
  const newCount = store.newLeftToday();
  const warnSafari = standalone && isIOS() && sttStatus !== 'ok' && micPossible;
  const modeToggle = h('label', { class: 'field toggle auto-toggle' }, h('span', null, rm('Tryb słuchania', 'Modo só ouvir'), h('small', { class: 'hint' }, rm('bez mikrofonu i oceniania — apka robi pauzę na Twoją odpowiedź', 'sem microfone e sem avaliação — o app faz uma pausa para você responder'))),
    h('input', { type: 'checkbox', checked: listenOnly, disabled: !micPossible && !s.autoListenOnly ? true : undefined, onchange: (e: Event) => { listenOnly = (e.target as HTMLInputElement).checked; } }));

  root.append(h('main', { class: 'page auto-start' },
    h('header', { class: 'topbar' }, h('a', { href: '#/', class: 'back', 'aria-label': rm('Wróć', 'Voltar') }, '←'), h('h1', null, rm('Tryb Auto', 'Modo Auto'))),
    h('p', { class: 'auto-summary' }, rm(`Dziś: ${due} powtórek · ${newCount} nowych słówek${store.isReviewDay() ? ' (dzień powtórki)' : ''}`, `Hoje: ${due} revisões · ${newCount} palavras novas${store.isReviewDay() ? ' (dia de revisão)' : ''}`)),
    store.newReduced() ? h('p', { class: 'hint center' }, rm('Mniej nowych słówek, bo czeka dużo powtórek.', 'Menos palavras novas, porque há muitas revisões.')) : null,
    warnSafari ? h('div', { class: 'banner warn' },
      h('div', null, h('strong', null, sttStatus === 'fail' ? rm('Rozpoznawanie mowy nie działa w trybie ekranu głównego.', 'O reconhecimento de fala não funciona no app da tela inicial.') : rm('Na iPhonie rozpoznawanie mowy może nie działać z ekranu głównego.', 'No iPhone o reconhecimento de fala pode não funcionar pela tela inicial.')),
        h('p', null, rm('Na iPhonie otwórz tryb Auto w Safari — albo jedź w trybie słuchania.', 'No iPhone abra o Modo Auto no Safari — ou use o modo só ouvir.'))),
      h('a', { class: 'btn small yellow', href: safariUrl('#/auto') }, rm('Otwórz w Safari', 'Abrir no Safari'))) : null,
    !sttSupported() ? h('p', { class: 'hint' }, rm('Ta przeglądarka nie ma rozpoznawania mowy — będzie tryb słuchania.', 'Este navegador não reconhece fala — vai ser o modo só ouvir.')) : null,
    h('button', { class: 'auto-go', 'aria-label': rm('Start', 'Começar'), onclick: () => start() }, h('span', null, rm('Start', 'Começar'))),
    h('p', { class: 'hint center' }, rm('Stuknij Start na postoju. Potem wszystko głosem. Komendy: „pauza”, „dalej”, „powtórz”, „nie wiem”, „koniec”.', 'Toque em Começar com o carro parado. Depois tudo é por voz. Comandos: „pausa”, „continua”, „repete”, „não sei”, „fim”.')),
    modeToggle,
    h('p', { class: 'hint center' }, rm('Ekran nie powinien gasnąć. Jeśli gaśnie — ustaw Ustawienia → Ekran i jasność → Autoblokada → Nigdy na czas jazdy.', 'A tela não deve apagar. Se apagar — Ajustes → Tela e Brilho → Bloqueio Automático → Nunca, durante a viagem.')),
  ));

  // ---------- sesja ----------
  async function start() {
    // To stuknięcie odblokowuje dźwięk i mowę na iOS.
    unlockAudio(); unlockSpeech();
    document.body.classList.add('auto-running');
    const awake = await keepAwake();

    const phaseEl = h('div', { class: 'auto-phase' }, rm('Start', 'Começo'));
    const wordEl = h('div', { class: 'auto-word' }, T.say.resume);
    const subEl = h('div', { class: 'auto-sub' }, '');
    const micEl = h('div', { class: 'auto-mic', 'aria-hidden': 'true' }, icon('mic'));
    const barFill = h('div', { class: 'bar-fill' });
    const info = h('div', { class: 'auto-info', 'aria-live': 'polite' }, '');
    const resumeBtn = h('button', { class: 'auto-go resume hidden', 'aria-label': rm('Wznów', 'Continuar') }, h('span', null, rm('Wznów', 'Continuar')));
    const pauseBtn = h('button', { class: 'btn small', onclick: () => { pauseRequested = true; controller?.abort(); } }, icon('pause'), rm(' Pauza', ' Pausa'));
    const endBtn = h('button', { class: 'btn small coral', onclick: () => { endRequested = true; controller?.abort(); } }, icon('stop'), rm(' Koniec', ' Fim'));
    clear(root);
    root.append(h('main', { class: 'page auto-run' },
      h('div', { class: 'auto-head' }, phaseEl, h('div', { class: 'bar' }, barFill)),
      h('div', { class: 'auto-center' }, wordEl, subEl, micEl, info),
      resumeBtn,
      h('div', { class: 'auto-foot' }, pauseBtn, endBtn)));

    const setWord = (big: string, sub = '', lang?: string) => { wordEl.textContent = big; subEl.textContent = sub; if (lang) wordEl.setAttribute('lang', lang); };
    const mic = (on: boolean) => micEl.classList.toggle('on', on);

    // plan
    const reviews = store.dueCards(s.autoDir).slice(0, Math.min(80, store.maxReviews())).map((c) => ({ wordId: c.wordId, dir: c.dir }));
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
      phaseEl.textContent = rm('Tryb słuchania', 'Modo só ouvir');
      await sayN(rm('Rozpoznawanie mowy nie odpowiada. Przechodzę w tryb słuchania: mów odpowiedź na głos, a ja podam poprawną.', 'O reconhecimento de fala não responde. Vou para o modo só ouvir: fale a resposta em voz alta e eu digo a certa.'));
    }

    async function waitResume(): Promise<void> {
      pauseRequested = false;
      phaseEl.textContent = rm('Pauza', 'Pausa');
      setWord(rm('Pauza', 'Pausa'), listenOnly ? rm('Stuknij „Wznów” na postoju', 'Toque em „Continuar” com o carro parado') : rm('Powiedz „dalej”', 'Diga „continua”'));
      resumeBtn.classList.remove('hidden');
      let resolveTap: () => void = () => {};
      const tapped = new Promise<void>((r) => { resolveTap = r; });
      resumeBtn.onclick = () => { unlockAudio(); controller?.abort(); resolveTap(); };
      await sayN(listenOnly ? rm('Pauza. Stuknij „Wznów”, gdy będziesz na postoju.', 'Pausa. Toque em continuar quando estiver parada.') : rm('Pauza. Powiedz „dalej”, żeby wrócić.', 'Pausa. Diga continua para voltar.'));
      let tappedFlag = false;
      tapped.then(() => { tappedFlag = true; });
      if (!listenOnly) {
        let errs = 0;
        for (let i = 0; i < 40 && alive && !tappedFlag && !endRequested; i++) {
          const r = await listenFor(C.nat, 8000);
          const cmd = detectCommand([r.text, ...r.alternatives], true);
          if (cmd === 'resume') break;
          if (cmd === 'end') { endRequested = true; break; }
          if (r.error && !['no-speech', 'aborted'].includes(r.error)) { if (++errs >= MAX_ERR_STREAK) { await sayN(rm('Nie słyszę komend. Stuknij „Wznów” na postoju.', 'Não estou ouvindo os comandos. Toque em continuar com o carro parado.')); await tapped; break; } }
          else errs = 0;
          if (i === 39) { await sayN(rm('Czekam. Stuknij „Wznów” na postoju.', 'Estou esperando. Toque em continuar com o carro parado.')); await tapped; }
        }
      } else await tapped;
      resumeBtn.classList.add('hidden');
      if (alive && !endRequested) await sayT(T.say.resume);
    }

    async function ask(prompt: () => Promise<void>, lang: SttLang, accepted: string[]): Promise<{ ok: boolean; heard: string; skipped?: boolean }> {
      for (let attempt = 0; attempt < 4 && alive; attempt++) {
        if (pauseRequested) await waitResume();
        if (endRequested) return { ok: false, heard: '', skipped: true };
        await prompt();
        await playSound('bip');
        if (!alive) break;
        if (listenOnly) {
          mic(true); await sleep(s.autoAnswerSec * 1000); mic(false);
          if (!alive) break;
          return { ok: false, heard: '' };
        }
        const r = await listenFor(lang, s.autoAnswerSec * 1000);
        if (!alive) break; // wyjście z ekranu w trakcie pytania to nie błędna odpowiedź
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
      return { ok: false, heard: '', skipped: !alive };
    }

    async function feedback(ok: boolean, heard: string, lang: SttLang) {
      if (listenOnly) return;
      await playSound(ok ? 'ok' : 'err');
      if (ok) { if (Math.random() < 0.3) await sayT(pick(T.praise)); }
      else if (heard) { await sayN(rm('Usłyszałem:', 'Eu ouvi:')); await speak(heard, lang); }
      else if (Math.random() < 0.3) await sayT(pick(T.oops));
    }

    async function doWord(item: Extract<AutoItem, { wordId: string }>) {
      const w = await wordById(item.wordId);
      if (!w) return;
      const dir: Dir = item.dir;
      if (item.type === 'intro') {
        phaseEl.textContent = rm('Nowe słówko', 'Palavra nova');
        await store.introduce(w.id, true); newDone++;
        setWord(w.t, `${w.n} · ${w.en}`, C.tgt);
        await sayN(w.n); if (s.autoReadEnglish) await sayEn(w.en);
        await sayT(w.t, w.audio); await sleep(2000);       // shadowing: normalnie, potem wolniej
        await sayTSlow(w.t, w.slow_audio); await sleep(1800);
        if (s.autoExamples) { await sayT(w.ex_t, w.ex_audio); await sayN(w.ex_n); }
        plan.introduced(w.id, Date.now());
        return;
      }
      phaseEl.textContent = item.type === 'review' ? rm('Powtórki', 'Revisões') : item.type === 'hard' ? rm('Trudne z dziś', 'Difíceis de hoje') : rm('Pytanie', 'Pergunta');
      const pl2pt = dir === 'pl2pt';
      setWord(pl2pt ? w.n : w.t, pl2pt ? w.en : '', pl2pt ? C.nat : C.tgt);
      const res = pl2pt
        ? await ask(async () => { await sayN(w.n); if (s.autoReadEnglish) await sayEn(w.en); }, C.tgt, w.accept_t)
        : await ask(() => sayT(w.t, w.audio), C.nat, [...w.accept_n, ...w.accept_en]);
      if (res.skipped) return;
      await feedback(res.ok, res.heard, pl2pt ? C.tgt : C.nat);
      // Zawsze poprawna odpowiedź + shadowing
      setWord(w.t, `${w.n} · ${w.en}`, C.tgt);
      if (pl2pt) {
        await sayT(w.t, w.audio); await sleep(2000);
        if (!res.ok && !listenOnly) { await sayTSlow(w.t, w.slow_audio); await sleep(1800); } // po błędzie jeszcze raz wolniej
      }
      else { await sayN(w.n); if (s.autoReadEnglish) await sayEn(w.en); await sayT(w.t, w.audio); await sleep(1800); }
      const withExample = s.autoExamples && (item.type === 'review' || (item.type === 'test' && item.step === 0) || !res.ok);
      if (withExample) { await sayT(w.ex_t, w.ex_audio); await sayN(w.ex_n); }
      if (listenOnly) await store.markHeard(w.id, dir);
      else {
        await store.grade(w.id, dir, res.ok);
        if (res.ok) { okCount++; plan.passed(item); } else { badCount++; plan.failed(item, Date.now()); }
      }
    }

    async function doDrill(item: Extract<AutoItem, { type: 'drill' }>) {
      const l: Lesson | undefined = lessons.find((x) => x.id === item.lessonId);
      const d = l?.drill[item.index];
      if (!l || !d) return;
      phaseEl.textContent = rm('Dryl: ', 'Treino: ') + l.pattern;
      if (item.index === 0) { await sayN(rm('Teraz dryl wzorca.', 'Agora o treino de frase.')); await sayT(l.pattern.replace(/_+/g, '…')); }
      setWord(d.n, '', C.nat);
      const res = await ask(() => sayN(d.n), C.tgt, [d.t, ...(d.accept_t || [])]);
      if (res.skipped) return;
      await feedback(res.ok, res.heard, C.tgt);
      setWord(d.t, d.n, C.tgt);
      await sayT(d.t, d.audio); await sleep(1800);
      if (res.ok) okCount++; else if (!listenOnly) badCount++;
    }

    // ---------- start ----------
    phaseEl.textContent = rm('Start', 'Começo');
    await sayT(T.say.start);
    if (!awake) await sayN(rm('Uwaga: ekran może zgasnąć. Ustaw autoblokadę na nigdy.', 'Atenção: a tela pode apagar. Coloque o bloqueio automático em nunca.'));
    await sayN(rm(`Dziś ${reviews.length + unpr.length} powtórek i ${newIds.length} nowych słówek. Komendy: pauza, powtórz, nie wiem, koniec.`, `Hoje são ${reviews.length + unpr.length} revisões e ${newIds.length} palavras novas. Comandos: pausa, repete, não sei, fim.`));

    if (!listenOnly && getSttStatus() !== 'ok') {
      // Realny test mikrofonu na starcie (SPEC 4.6).
      const testWord = rm('bora', 'cześć');
      setWord(rm(`Powiedz: „${testWord}”`, `Diga: „${testWord}”`), rm('test mikrofonu', 'teste do microfone'));
      await sayN(rm('Test mikrofonu. Powiedz: bora.', 'Teste do microfone. Diga em polonês: oi.'));
      await playSound('bip');
      const r = await listenFor(C.tgt, 5000);
      const v = judgeStt(r);
      if (v === 'fail') {
        setSttStatus('fail');
        await micFailed();
        if (standalone && isIOS()) await sayN(rm('Następnym razem otwórz tryb Auto w Safari.', 'Da próxima vez abra o Modo Auto no Safari.'));
      } else if (v === 'ok') await sayT(T.say.micOk);
      else await sayN(rm('Nic nie usłyszałem, ale jedziemy dalej.', 'Não ouvi nada, mas vamos em frente.'));
    }

    while (alive && !endRequested) {
      if (pauseRequested) { await waitResume(); continue; }
      const now = Date.now();
      if (now - lastAnnounce >= ANNOUNCE_EVERY_MS) { lastAnnounce = now; await sayT(T.say.tenMin); }
      if (now - sessionStart > SESSION_SOFT_MAX_MS) { await sayN(rm('Minęło ponad 45 minut. Kończymy na dziś.', 'Já passaram mais de 45 minutos. Por hoje é só.')); break; }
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
    phaseEl.textContent = rm('Fim!', 'Koniec!');
    setWord(T.say.end, listenOnly ? rm(`${minutes} min · ${newDone} nowych`, `${minutes} min · ${newDone} novas`) : rm(`${minutes} min · dobrze ${okCount} · do poprawy ${badCount} · nowe ${newDone}`, `${minutes} min · certas ${okCount} · para melhorar ${badCount} · novas ${newDone}`), C.tgt);
    resumeBtn.classList.add('hidden');
    await sayT(T.say.end);
    await sayN(listenOnly ? rm(`Koniec sesji. ${minutes} minut, ${newDone} nowych słówek.`, `Fim da sessão. ${minutes} minutos, ${newDone} palavras novas.`) : rm(`Koniec sesji. ${minutes} minut. Dobrze: ${okCount}. Do poprawy: ${badCount}. Nowe słówka: ${newDone}.`, `Fim da sessão. ${minutes} minutos. Certas: ${okCount}. Para melhorar: ${badCount}. Palavras novas: ${newDone}.`));
    releaseAwake();
    document.body.classList.remove('auto-running');
    clear(root.querySelector('.auto-foot')!);
    root.querySelector('.auto-foot')!.append(h('a', { class: 'btn primary big', href: '#/' }, rm('Na start', 'Início')));
  }

  return cleanup;
};
export default auto;
