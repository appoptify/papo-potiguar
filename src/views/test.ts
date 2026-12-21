import { h, sleep } from '../lib/dom';
import type { View } from '../router';
import { isStandalone, isIOS, iosVersion, hasRecognition, hasSynthesis, hasWakeLock, appUrl, safariUrl, modeKey } from '../lib/env';
import { playFile, playSound, unlockAudio } from '../lib/audio';
import { speak, loadVoices, pickVoice, unlockSpeech, stopSpeaking, type Lang } from '../lib/tts';
import { listen, judgeStt, setSttStatus, getSttStatus, sttErrorText, listenLog, type SttLang } from '../lib/stt';
import { keepAwake, releaseAwake, isAwake } from '../lib/wakelock';
import { bestScore } from '../lib/grade';
import { course, rm } from '../lib/course';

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
    [rm('Tryb', 'Modo'), standalone ? rm('EKRAN GŁÓWNY (standalone)', 'TELA DE INÍCIO (standalone)') : rm('przeglądarka (Safari)', 'navegador (Safari)')],
    ['iOS', isIOS() ? iosVersion() || rm('tak', 'sim') : rm('nie', 'não')],
    [rm('Synteza mowy', 'Voz do sistema'), hasSynthesis() ? rm('jest', 'sim') : rm('BRAK', 'NÃO')],
    [rm('Rozpoznawanie mowy (API)', 'Reconhecimento de fala (API)'), hasRecognition() ? rm('jest', 'sim') : rm('BRAK', 'NÃO')],
    ['Wake Lock (API)', hasWakeLock() ? rm('jest', 'sim') : rm('BRAK', 'NÃO')],
    [rm('Zapamiętany wynik rozpoznawania w tym trybie', 'Último resultado do reconhecimento neste modo'), getSttStatus()],
  ];
  for (const [k, v] of env) results[k] = v;

  const row = (label: string, id: string, ...btns: HTMLElement[]) =>
    h('div', { class: 'test-row' }, h('div', { class: 'test-label' }, label, status(id)), h('div', { class: 'test-btns' }, ...btns));
  const btn = (text: string, fn: () => unknown, cls = '') => h('button', { class: 'btn ' + cls, onclick: () => { fn(); } }, text);

  // --- testy ---
  async function testMp3() {
    setStatus('mp3', rm('gra…', 'tocando…'));
    const ok = (await playFile('sounds/test.mp3')) === 'ended';
    setStatus('mp3', ok ? 'OK' : rm('nie zagrało', 'não tocou'), ok);
    note('MP3', ok ? 'OK' : 'BŁĄD');
  }

  async function testVoice(lang: Lang, text: string, id: string) {
    const v = await pickVoice(lang);
    setStatus(id, rm('mówi… (', 'falando… (') + (v ? v.name : rm('brak głosu ', 'sem voz ') + lang) + ')');
    const t0 = Date.now();
    await speak(text, lang);
    const ms = Date.now() - t0;
    setStatus(id, `${v ? v.name : rm('domyślny', 'padrão')} · ${ms} ms`, ms > 400);
    note('Głos ' + lang, `${v ? v.name + ' (' + v.lang + ')' : 'brak dedykowanego'} ${ms} ms`);
  }

  async function testListen(lang: SttLang, id: string, prompt: string) {
    setStatus(id, rm('chwila… (włączam mikrofon)', 'espera… (ligando o microfone)'));
    const r = await listen(lang, { timeoutMs: 5000, extendMs: 7000, onReady: () => setStatus(id, rm('mów teraz: ', 'fale agora: ') + prompt), onInterim: (t) => setStatus(id, '' + t) });
    const st = judgeStt(r);
    if (st !== 'unknown') setSttStatus(st);
    const msg = r.text ? `„${r.text}”` + (r.alternatives.length > 1 ? rm(' (warianty: ', ' (variantes: ') + `${r.alternatives.slice(0, 4).join(' | ')})` : '') : sttErrorText(r.error) || rm('cisza (start: ', 'silêncio (início: ') + (r.started ? rm('tak', 'sim') : rm('nie', 'não')) + ')';
    setStatus(id, msg, st === 'ok' ? true : st === 'fail' ? false : undefined);
    note('Nasłuch ' + lang, `${st} ${msg}`);
  }

  async function testWake() {
    if (isAwake()) { await releaseAwake(); setStatus('wake', rm('zwolniony', 'desligado')); note('Wake Lock', 'zwolniony'); return; }
    const ok = await keepAwake();
    setStatus('wake', ok ? rm('AKTYWNY — ekran nie powinien gasnąć (odczekaj dłużej niż Autoblokada)', 'ATIVO — a tela não deve apagar (espere mais que o Bloqueio Automático)') : rm('niedostępny — ustaw Autoblokadę na „Nigdy” na czas jazdy', 'indisponível — coloque o Bloqueio Automático em „Nunca” durante a viagem'), ok);
    note('Wake Lock', ok ? 'OK' : 'niedostępny');
  }

  async function testMic() {
    setStatus('mic', rm('proszę o mikrofon…', 'pedindo o microfone…'));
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
        setStatus('mic', rm('poziom: ', 'nível: ') + '█'.repeat(Math.round(peak / 8)));
        await sleep(100);
      }
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      setStatus('mic', rm(`OK, szczyt ${peak}/128`, `OK, pico ${peak}/128`), peak > 3);
      note('Mikrofon', `OK szczyt ${peak}`);
    } catch (e) {
      setStatus('mic', rm('brak dostępu: ', 'sem acesso: ') + String(e), false);
      note('Mikrofon', 'BŁĄD ' + String(e));
    }
  }

  /** Pełna pętla jak w Trybie Auto: PL → bip → nasłuch PT → ocena → odpowiedź PT. */
  async function testLoop(withMic: boolean) {
    const id = withMic ? 'loop' : 'loop2';
    setStatus(id, rm('trwa…', 'rodando…'));
    const C = course();
    const answers = rm(['obrigado', 'obrigada'], ['dziękuję']);
    await speak(rm('dziękuję', 'obrigada'), C.nat);
    await speak('thank you', 'en-US');
    await playSound('bip');
    let verdict = rm('tryb słuchania', 'modo só ouvir');
    if (withMic) {
      const r = await listen(C.tgt, { timeoutMs: 4000 });
      const s = bestScore([r.text, ...r.alternatives], answers);
      const ok = s.score >= 0.7;
      await playSound(ok ? 'ok' : 'err');
      verdict = r.text ? rm('usłyszałem', 'ouvi') + ` „${r.text}” → ${Math.round(s.score * 100)}% ${ok ? '✓' : '✗'}` : rm('cisza/błąd: ', 'silêncio/erro: ') + (sttErrorText(r.error) || rm('brak wyniku', 'sem resultado'));
      const st = judgeStt(r); if (st !== 'unknown') setSttStatus(st);
    } else {
      await sleep(4000);
    }
    await speak(answers[0], C.tgt);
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
    setStatus('llog', rm(`${listenLog().length} ostatnich (najnowsze na górze); „audio@ms” = po ilu ms mikrofon ruszył`, `${listenLog().length} últimas (mais novas em cima); „audio@ms” = em quantos ms o microfone ligou`));
  }

  function report(): string {
    return [rm('Papo Potiguar', 'Cebula Talk') + ' — wyniki testu', `Adres: ${location.href}`, `UA: ${navigator.userAgent}`, '',
      ...Object.entries(results).map(([k, v]) => `${k}: ${v}`), '', 'Ostatnie nasłuchy:', ...listenLogLines()].join('\n');
  }

  async function copyReport() {
    const text = report();
    try { await navigator.clipboard.writeText(text); setStatus('copy', rm('skopiowano — wklej Claude’owi', 'copiado — mande para o Radek'), true); }
    catch { setStatus('copy', rm('nie udało się skopiować — zrób zrzut ekranu', 'não deu para copiar — tire um print'), false); }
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
      h('header', { class: 'topbar' }, h('a', { href: '#/', class: 'back', 'aria-label': rm('Wróć', 'Voltar') }, '←'), h('h1', null, rm('Test dźwięku i mikrofonu', 'Teste de som e microfone'))),
      h('section', { class: 'card-box' },
        h('h2', null, rm('Środowisko', 'Ambiente')),
        h('dl', { class: 'env' }, ...env.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
        h('p', { class: 'hint' }, rm('Rozpoznawanie mowy na iPhonie wymaga włączonego Siri i Dyktowania: Ustawienia → Ogólne → Klawiatura → „Włącz dyktowanie” oraz Ustawienia → Siri. Pierwszy nasłuch zapyta o zgodę na mikrofon i rozpoznawanie mowy — zezwól.', 'No iPhone o reconhecimento de fala precisa da Siri e do Ditado ligados: Ajustes → Geral → Teclado → „Ativar Ditado” e Ajustes → Siri. Na primeira vez o iPhone pede permissão para o microfone e o reconhecimento de fala — permita.')),
      ),
      h('section', { class: 'card-box' },
        h('h2', null, rm('1. Dźwięk', '1. Som')),
        row(rm('Odtwórz plik MP3', 'Tocar um MP3'), 'mp3', btn('▶︎ MP3', testMp3)),
        row(rm('Bip / dobrze / źle', 'Bip / certo / errado'), 'snd', btn('bip', () => playSound('bip')), btn('✓', () => playSound('ok')), btn('✗', () => playSound('err'))),
        row(rm('Głos PL (iOS)', 'Voz PL (iOS)'), 'pl', btn('PL', () => testVoice('pl-PL', 'Dzień dobry, Radek. Zaczynamy naukę.', 'pl'))),
        row(rm('Głos EN (iOS)', 'Voz EN (iOS)'), 'en', btn('EN', () => testVoice('en-US', 'Good morning. Let us start.', 'en'))),
        row(rm('Głos PT (tymczasowy lektor)', 'Voz PT (iOS)'), 'pt', btn('PT', () => testVoice('pt-BR', 'Oxe, tudo bom? Bora pra praia!', 'pt'))),
        row(rm('Lista głosów', 'Lista de vozes'), 'voices', btn(rm('pokaż', 'mostrar'), voicesList)),
      ),
      h('section', { class: 'card-box' },
        h('h2', null, rm('2. Mikrofon i rozpoznawanie', '2. Microfone e reconhecimento')),
        row(rm('Mikrofon (poziom 3 s)', 'Microfone (nível 3 s)'), 'mic', btn('test', testMic)),
        row(rm('Nasłuch pt-BR — powiedz „obrigado”', 'Escuta pt-BR — diga „obrigada”'), 'ptbr', btn('PT', () => testListen('pt-BR', 'ptbr', 'obrigado'))),
        row(rm('Nasłuch pl-PL — powiedz „dziękuję”', 'Escuta pl-PL — diga „dziękuję”'), 'plpl', btn('PL', () => testListen('pl-PL', 'plpl', 'dziękuję'))),
        row(rm('Nasłuch en-US — powiedz „thank you”', 'Escuta en-US — diga „thank you”'), 'enus', btn('EN', () => testListen('en-US', 'enus', 'thank you'))),
        row(rm('Ostatnie nasłuchy w apce (fiszki, lekcje, Auto) — co usłyszał i kiedy ruszył mikrofon', 'Últimas escutas no app (cartões, lições, Auto) — o que ouviu e quando o microfone ligou'), 'llog', btn(rm('pokaż', 'mostrar'), showListenLog)),
        llogEl,
      ),
      h('section', { class: 'card-box' },
        h('h2', null, rm('3. Tryb Auto — próba', '3. Modo Auto — teste')),
        row(rm('Pętla z oceną: PL → bip → powiedz „obrigado” → ocena → PT', 'Ciclo com avaliação: PT → bip → diga „dziękuję” → avaliação → PL'), 'loop', btn(rm('▶︎ z mikrofonem', '▶︎ com microfone'), () => testLoop(true), 'primary')),
        row(rm('Plan awaryjny — tryb słuchania (bez mikrofonu)', 'Plano B — modo só ouvir (sem microfone)'), 'loop2', btn(rm('▶︎ słuchanie', '▶︎ só ouvir'), () => testLoop(false))),
        row(rm('Wake Lock (ekran nie gaśnie)', 'Wake Lock (a tela não apaga)'), 'wake', btn(rm('włącz / wyłącz', 'ligar / desligar'), testWake)),
        standalone
          ? h('div', { class: 'hint' },
              rm('Jeśli rozpoznawanie nie działa tutaj (ekran główny), otwórz to samo w Safari: ', 'Se o reconhecimento não funcionar aqui (tela inicial), abra no Safari: '),
              h('a', { href: safariUrl('#/test'), class: 'btn small' }, rm('Otwórz w Safari', 'Abrir no Safari')),
              h('br'), rm('Gdyby przycisk nie zadziałał: skopiuj adres ', 'Se o botão não funcionar: copie o endereço '), h('code', null, appUrl() + '#/test'), rm(' i wklej w Safari.', ' e cole no Safari.'))
          : h('p', { class: 'hint' }, rm('Teraz dodaj apkę do ekranu głównego (Udostępnij → Do ekranu początk.) i powtórz testy stamtąd.', 'Agora adicione o app à tela inicial (Compartilhar → Adicionar à Tela de Início) e repita os testes de lá.')),
      ),
      h('section', { class: 'card-box' },
        h('h2', null, rm('Wyniki', 'Resultados')),
        row(rm('Kopiuj raport do schowka', 'Copiar o relatório'), 'copy', btn(rm('kopiuj', 'copiar'), copyReport, 'primary')),
        logEl,
        h('p', { class: 'hint' }, rm(`Wyniki rozpoznawania zapisują się osobno dla trybu „${modeKey()}” i Tryb Auto użyje ich do wyboru planu awaryjnego.`, `Os resultados ficam salvos separados para o modo „${modeKey()}” e o Modo Auto usa isso para escolher o plano B.`)),
      ),
    ),
  );
  return () => { stopSpeaking(); releaseAwake(); };
};
export default test;
