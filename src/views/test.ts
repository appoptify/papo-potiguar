import { h, sleep } from '../lib/dom';
import type { View } from '../router';
import { isStandalone, isIOS, iosVersion, hasRecognition, hasSynthesis, hasWakeLock, appUrl, safariUrl, modeKey } from '../lib/env';
import { playFile, playSound, unlockAudio } from '../lib/audio';
import { speak, loadVoices, pickVoice, unlockSpeech, stopSpeaking, type Lang } from '../lib/tts';
import { listen, judgeStt, setSttStatus, getSttStatus, sttErrorPl, listenLog, type SttLang } from '../lib/stt';
import { keepAwake, releaseAwake, isAwake } from '../lib/wakelock';
import { bestScore } from '../lib/grade';

/** Strona diagnostyczna /#/test (SPEC 6.2). */
const test: View = (root) => {
  const log: string[] = [];
  const results: Record<string, string> = {};
  const logEl = h('pre', { class: 'log', 'aria-live': 'polite' });
  const note = (key: string, value: string) => {
    results[key] = value;
    log.push(`${new Date().toLocaleTimeString('pl-PL')} ${key}: ${value}`);
    logEl.textContent = log.slice(-40).join('\n');
  };
  const status = (id: string) => h('span', { class: 'status', id: 'st-' + id }, '—');
  const setStatus = (id: string, text: string, ok?: boolean) => {
    const el = root.querySelector('#st-' + id);
    if (el) { el.textContent = text; el.className = 'status ' + (ok === true ? 'ok' : ok === false ? 'bad' : ''); }
  };

  const standalone = isStandalone();
  const env = [
    ['Tryb', standalone ? 'EKRAN GŁÓWNY (standalone)' : 'przeglądarka (Safari)'],
    ['iOS', isIOS() ? iosVersion() || 'tak' : 'nie'],
    ['Synteza mowy', hasSynthesis() ? 'jest' : 'BRAK'],
    ['Rozpoznawanie mowy (API)', hasRecognition() ? 'jest' : 'BRAK'],
    ['Wake Lock (API)', hasWakeLock() ? 'jest' : 'BRAK'],
    ['Zapamiętany wynik rozpoznawania w tym trybie', getSttStatus()],
  ];
  for (const [k, v] of env) results[k] = v;

  const row = (label: string, id: string, ...btns: HTMLElement[]) =>
    h('div', { class: 'test-row' }, h('div', { class: 'test-label' }, label, status(id)), h('div', { class: 'test-btns' }, ...btns));
  const btn = (text: string, fn: () => unknown, cls = '') => h('button', { class: 'btn ' + cls, onclick: () => { fn(); } }, text);

  // --- testy ---
  async function testMp3() {
    setStatus('mp3', 'gra…');
    const ok = await playFile('sounds/test.mp3');
    setStatus('mp3', ok ? 'OK' : 'nie zagrało', ok);
    note('MP3', ok ? 'OK' : 'BŁĄD');
  }

  async function testVoice(lang: Lang, text: string, id: string) {
    const v = await pickVoice(lang);
    setStatus(id, `mówi… (${v ? v.name : 'brak głosu ' + lang})`);
    const t0 = Date.now();
    await speak(text, lang);
    const ms = Date.now() - t0;
    setStatus(id, `${v ? v.name : 'domyślny'} · ${ms} ms`, ms > 400);
    note('Głos ' + lang, `${v ? v.name + ' (' + v.lang + ')' : 'brak dedykowanego'} ${ms} ms`);
  }

  async function testListen(lang: SttLang, id: string, prompt: string) {
    setStatus(id, 'chwila… (włączam mikrofon)');
    const r = await listen(lang, { timeoutMs: 5000, extendMs: 7000, onReady: () => setStatus(id, 'mów teraz: ' + prompt), onInterim: (t) => setStatus(id, '' + t) });
    const st = judgeStt(r);
    if (st !== 'unknown') setSttStatus(st);
    const msg = r.text ? `„${r.text}”` + (r.alternatives.length > 1 ? ` (warianty: ${r.alternatives.slice(0, 4).join(' | ')})` : '') : sttErrorPl(r.error) || 'cisza (start: ' + (r.started ? 'tak' : 'nie') + ')';
    setStatus(id, msg, st === 'ok' ? true : st === 'fail' ? false : undefined);
    note('Nasłuch ' + lang, `${st} ${msg}`);
  }

  async function testWake() {
    if (isAwake()) { await releaseAwake(); setStatus('wake', 'zwolniony'); note('Wake Lock', 'zwolniony'); return; }
    const ok = await keepAwake();
    setStatus('wake', ok ? 'AKTYWNY — ekran nie powinien gasnąć (odczekaj dłużej niż Autoblokada)' : 'niedostępny — ustaw Autoblokadę na „Nigdy” na czas jazdy', ok);
    note('Wake Lock', ok ? 'OK' : 'niedostępny');
  }

  async function testMic() {
    setStatus('mic', 'proszę o mikrofon…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      src.connect(an);
      const data = new Uint8Array(an.fftSize);
      let peak = 0;
      const until = Date.now() + 3000;
      while (Date.now() < until) {
        an.getByteTimeDomainData(data);
        for (const d of data) peak = Math.max(peak, Math.abs(d - 128));
        setStatus('mic', 'poziom: ' + '█'.repeat(Math.round(peak / 8)));
        await sleep(100);
      }
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      setStatus('mic', `OK, szczyt ${peak}/128`, peak > 3);
      note('Mikrofon', `OK szczyt ${peak}`);
    } catch (e) {
      setStatus('mic', 'brak dostępu: ' + String(e), false);
      note('Mikrofon', 'BŁĄD ' + String(e));
    }
  }

  /** Pełna pętla jak w Trybie Auto: PL → bip → nasłuch PT → ocena → odpowiedź PT. */
  async function testLoop(withMic: boolean) {
    const id = withMic ? 'loop' : 'loop2';
    setStatus(id, 'trwa…');
    await speak('dziękuję', 'pl-PL');
    await speak('thank you', 'en-US');
    await playSound('bip');
    let verdict = 'tryb słuchania';
    if (withMic) {
      const r = await listen('pt-BR', { timeoutMs: 4000 });
      const s = bestScore([r.text, ...r.alternatives], ['obrigado', 'obrigada']);
      const ok = s.score >= 0.7;
      await playSound(ok ? 'ok' : 'err');
      verdict = r.text ? `usłyszałem „${r.text}” → ${Math.round(s.score * 100)}% ${ok ? '✓' : '✗'}` : `cisza/błąd: ${sttErrorPl(r.error) || 'brak wyniku'}`;
      const st = judgeStt(r); if (st !== 'unknown') setSttStatus(st);
    } else {
      await sleep(4000);
    }
    await speak('obrigado', 'pt-BR');
    await sleep(1500);
    setStatus(id, verdict);
    note(withMic ? 'Pętla Auto (mikrofon)' : 'Pętla Auto (słuchanie)', verdict);
  }

  /** Ostatnie nasłuchy z całej apki: kiedy mikrofon ruszył (audio@ms), co usłyszał i czemu skończył. */
  function listenLogLines(): string[] {
    const l = listenLog();
    return l.length ? l.slice().reverse().map((e) => `${e.at} ${e.lang} → ${e.text ? '„' + e.text + '”' : '(nic)'} · koniec: ${e.why}${e.err ? ' · błąd: ' + e.err : ''} · ${e.ev}`) : ['(brak — użyj mikrofonu w apce)'];
  }

  const llogEl = h('pre', { class: 'log hidden' });
  function showListenLog() {
    llogEl.textContent = listenLogLines().join('\n');
    llogEl.classList.remove('hidden');
    setStatus('llog', `${listenLog().length} ostatnich (najnowsze na górze); „audio@ms” = po ilu ms mikrofon ruszył`);
  }

  function report(): string {
    return ['Papo Potiguar — wyniki testu', `Adres: ${location.href}`, `UA: ${navigator.userAgent}`, '',
      ...Object.entries(results).map(([k, v]) => `${k}: ${v}`), '', 'Ostatnie nasłuchy:', ...listenLogLines()].join('\n');
  }

  async function copyReport() {
    const text = report();
    try { await navigator.clipboard.writeText(text); setStatus('copy', 'skopiowano — wklej Claude’owi', true); }
    catch { setStatus('copy', 'nie udało się skopiować — zrób zrzut ekranu', false); }
  }

  async function voicesList() {
    const v = await loadVoices();
    const pick = v.filter((x) => /^(pl|pt|en)/i.test(x.lang)).map((x) => `${x.lang} ${x.name}${x.localService ? '' : ' (sieć)'}`);
    setStatus('voices', pick.length ? `${pick.length} głosów` : 'brak listy głosów');
    note('Głosy', pick.join('; ') || 'brak');
  }

  const unlock = () => { unlockAudio(); unlockSpeech(); };

  root.append(
    h('main', { class: 'page test-page', onpointerdown: unlock },
      h('header', { class: 'topbar' }, h('a', { href: '#/', class: 'back', 'aria-label': 'Wróć' }, '←'), h('h1', null, 'Test dźwięku i mikrofonu')),
      h('section', { class: 'card-box' },
        h('h2', null, 'Środowisko'),
        h('dl', { class: 'env' }, ...env.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
        h('p', { class: 'hint' }, 'Rozpoznawanie mowy na iPhonie wymaga włączonego Siri i Dyktowania: Ustawienia → Ogólne → Klawiatura → „Włącz dyktowanie” oraz Ustawienia → Siri. Pierwszy nasłuch zapyta o zgodę na mikrofon i rozpoznawanie mowy — zezwól.'),
      ),
      h('section', { class: 'card-box' },
        h('h2', null, '1. Dźwięk'),
        row('Odtwórz plik MP3', 'mp3', btn('▶︎ MP3', testMp3)),
        row('Bip / dobrze / źle', 'snd', btn('bip', () => playSound('bip')), btn('✓', () => playSound('ok')), btn('✗', () => playSound('err'))),
        row('Głos PL (iOS)', 'pl', btn('PL', () => testVoice('pl-PL', 'Dzień dobry, Radek. Zaczynamy naukę.', 'pl'))),
        row('Głos EN (iOS)', 'en', btn('EN', () => testVoice('en-US', 'Good morning. Let us start.', 'en'))),
        row('Głos PT (tymczasowy lektor)', 'pt', btn('PT', () => testVoice('pt-BR', 'Oxe, tudo bom? Bora pra praia!', 'pt'))),
        row('Lista głosów', 'voices', btn('pokaż', voicesList)),
      ),
      h('section', { class: 'card-box' },
        h('h2', null, '2. Mikrofon i rozpoznawanie'),
        row('Mikrofon (poziom 3 s)', 'mic', btn('test', testMic)),
        row('Nasłuch pt-BR — powiedz „obrigado”', 'ptbr', btn('PT', () => testListen('pt-BR', 'ptbr', 'obrigado'))),
        row('Nasłuch pl-PL — powiedz „dziękuję”', 'plpl', btn('PL', () => testListen('pl-PL', 'plpl', 'dziękuję'))),
        row('Nasłuch en-US — powiedz „thank you”', 'enus', btn('EN', () => testListen('en-US', 'enus', 'thank you'))),
        row('Ostatnie nasłuchy w apce (fiszki, lekcje, Auto) — co usłyszał i kiedy ruszył mikrofon', 'llog', btn('pokaż', showListenLog)),
        llogEl,
      ),
      h('section', { class: 'card-box' },
        h('h2', null, '3. Tryb Auto — próba'),
        row('Pętla z oceną: PL → bip → powiedz „obrigado” → ocena → PT', 'loop', btn('▶︎ z mikrofonem', () => testLoop(true), 'primary')),
        row('Plan awaryjny — tryb słuchania (bez mikrofonu)', 'loop2', btn('▶︎ słuchanie', () => testLoop(false))),
        row('Wake Lock (ekran nie gaśnie)', 'wake', btn('włącz / wyłącz', testWake)),
        standalone
          ? h('div', { class: 'hint' },
              'Jeśli rozpoznawanie nie działa tutaj (ekran główny), otwórz to samo w Safari: ',
              h('a', { href: safariUrl('#/test'), class: 'btn small' }, 'Otwórz w Safari'),
              h('br'), 'Gdyby przycisk nie zadziałał: skopiuj adres ', h('code', null, appUrl() + '#/test'), ' i wklej w Safari.')
          : h('p', { class: 'hint' }, 'Teraz dodaj apkę do ekranu głównego (Udostępnij → Do ekranu początk.) i powtórz testy stamtąd.'),
      ),
      h('section', { class: 'card-box' },
        h('h2', null, 'Wyniki'),
        row('Kopiuj raport do schowka', 'copy', btn('kopiuj', copyReport, 'primary')),
        logEl,
        h('p', { class: 'hint' }, `Wyniki rozpoznawania zapisują się osobno dla trybu „${modeKey()}” i Tryb Auto użyje ich do wyboru planu awaryjnego.`),
      ),
    ),
  );
  return () => { stopSpeaking(); releaseAwake(); };
};
export default test;
