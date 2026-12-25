/**
 * Fiszki: stuknięcie = obrót, przesunięcie → wiem / ← nie wiem, przyciski, klawiatura, 🎤.
 *
 * Przebieg karty-pytania: przód → „Pokaż” (albo stuknięcie / 🎤) → tył → „Wiedziałem” / „Nie wiedziałem”.
 * Odporność (poprawki po zgłoszeniu „fiszki się wieszają”):
 *  - każda karta ma swój numer (`turn`); spóźniony dźwięk, nasłuch czy ocena starej karty nie ruszają nowej,
 *  - nasłuch 🎤 jest przerywany przy zmianie karty i przy wyjściu z fiszek (AbortController),
 *  - błąd zapisu oceny nie blokuje przycisków (`busy` zawsze wraca w `finally`).
 */
import { h, clear, sleep } from '../lib/dom';
import { icon } from '../lib/icons';
import { loadWords, wordById } from '../lib/data';
import * as store from '../lib/store';
import { Queue, type QItem } from '../lib/session';
import { sayT, sayTSlow, sayN, sayEn } from '../lib/voice';
import { course, rm } from '../lib/course';
import { stopSpeaking } from '../lib/tts';
import { stopAudio, playSound } from '../lib/audio';
import { listen, sttSupported, sttErrorText } from '../lib/stt';
import { bestScore } from '../lib/grade';
import type { Dir, DirSetting, Word } from '../lib/types';

const REGION: Record<string, string> = { natal: 'Natal', nordeste: 'Nordeste', wroclaw: 'Wrocław', potoczny: 'gíria' };
/** Etykieta regionu słówka (pusta dla ogólnych). */
export const regionLabel = (region: string): string => REGION[region] ?? '';

export interface FlashOpts {
  /** 'all' = powtórki + nowe; 'review' = tylko powtórki; 'new' = tylko nowe. */
  mode: 'all' | 'review' | 'new';
  dir?: DirSetting;
  maxNew?: number;
  maxReviews?: number;
  /** Konkretne karty (np. „trudne”). */
  items?: { wordId: string; dir: Dir }[];
  onDone?: (stats: { reviewed: number; learned: number }) => void;
  /** Bez ekranu końcowego (gdy osadzone w planie dnia). */
  embedded?: boolean;
  /** Przycisk „Jeszcze jedna runda” na ekranie końcowym. */
  onAgain?: () => void;
}

type Phase = 'intro' | 'front' | 'back' | 'shown';   // shown = odpowiedź pokazana po „Nie wiem”, czeka na „Dalej”

export async function mountFlashcards(host: HTMLElement, opts: FlashOpts): Promise<() => void> {
  await store.load();
  const words = await loadWords();
  const s = store.getSettings();
  const dir = opts.dir ?? s.cardDir;
  const maxNew = opts.mode === 'review' ? 0 : Math.min(opts.maxNew ?? Infinity, store.newLeftToday());
  const reviews = opts.items ?? (opts.mode === 'new' ? [] : [...store.dueCards(dir), ...store.unpracticedCards(dir)].slice(0, opts.maxReviews ?? store.maxReviews()));
  const newIds = opts.items ? [] : store.nextNewWords(words, maxNew).map((w) => w.id);
  const q = new Queue(reviews.map((c) => ({ wordId: c.wordId, dir: c.dir })), newIds, dir);

  const C = course();
  let showExamples = s.showExamples;
  let current: { item: QItem; word: Word } | null = null;
  let phase: Phase = 'front';
  let busy = false;
  let alive = true;
  let turn = 0;                       // numer karty
  let listening: AbortController | null = null;
  let learned = 0, reviewed = 0, steps = 0;
  const startedAt = Date.now();
  const touch = matchMedia('(hover: none)').matches;

  // --- elementy stałe ---
  const counter = h('div', { class: 'fc-counter', 'aria-live': 'polite' });
  const barFill = h('div', { class: 'bar-fill' });
  const bar = h('div', { class: 'bar fc-bar', role: 'progressbar', 'aria-label': rm('Postęp sesji', 'Progresso da sessão') }, barFill);
  const stage = h('div', { class: 'fc-stage' });
  const heard = h('div', { class: 'fc-heard', 'aria-live': 'polite' });
  const hint = h('p', { class: 'hint fc-hint' });
  const controls = h('div', { class: 'fc-controls' });
  const exToggle = h('button', { class: 'chip', 'aria-pressed': String(showExamples), onclick: () => {
    showExamples = !showExamples;
    exToggle.setAttribute('aria-pressed', String(showExamples)); exToggle.textContent = exLabel();
    store.saveSettings({ showExamples });
    if (current) renderCard();
  } }, '');
  function exLabel() { return showExamples ? rm('Zdania: wł.', 'Frases: sim') : rm('Zdania: wył.', 'Frases: não'); }
  exToggle.textContent = exLabel();

  const btn = (cls: string, label: string, fn: () => void, ...content: (Node | string)[]) =>
    h('button', { class: 'btn fc-btn ' + cls, 'aria-label': label, onclick: fn }, ...content);
  const micBtn = h('button', { class: 'btn fc-mic', 'aria-label': rm('Powiedz na głos', 'Falar em voz alta'), onclick: () => sayIt() }, icon('mic'), h('span', { class: 'fc-mic-txt' }, rm('Powiedz', 'Falar')));
  const setMic = (txt: string, on: boolean) => { micBtn.querySelector('.fc-mic-txt')!.textContent = txt; micBtn.classList.toggle('listening', on); };

  host.append(h('div', { class: 'fc-wrap' },
    h('div', { class: 'fc-top' }, counter, exToggle), bar, stage, heard, controls, hint,
    touch ? null : h('p', { class: 'hint fc-keys' }, rm('Klawisze: spacja = obróć / dalej · → wiedziałem · ← nie wiedziałem · R = odtwórz · W = wolniej · M = mikrofon', 'Teclas: espaço = virar / próximo · → sabia · ← não sabia · R = ouvir · W = devagar · M = microfone'))));

  const updateTop = () => {
    counter.textContent = rm(`Powtórki: ${q.reviewRemaining} · Nowe: ${q.newRemaining}`, `Revisões: ${q.reviewRemaining} · Novas: ${q.newRemaining}`);
    const total = steps + q.remaining + (current ? 1 : 0);
    barFill.style.width = total ? `${Math.round((steps / total) * 100)}%` : '100%';
  };

  // --- strony karty ---
  const speak = (label: string, fn: () => unknown, cls = '', ic = 'speaker') =>
    h('button', { class: 'icon-btn ' + cls, 'aria-label': label, title: label, onclick: (e: Event) => { e.stopPropagation(); fn(); } }, icon(ic));
  const tgtSide = (w: Word) => h('div', { class: 'fc-pt' },
    h('div', { class: 'fc-pt-word', lang: C.tgt }, w.t),
    h('div', { class: 'fc-audio' },
      speak(rm('Odtwórz', 'Ouvir'), () => sayT(w.t, w.audio)),
      speak(rm('Odtwórz wolniej', 'Ouvir mais devagar'), () => sayTSlow(w.t, w.slow_audio), '', 'slow')),
    s.showPron ? h('div', { class: 'fc-pron' }, '„' + w.pron + '”') : null,
    regionLabel(w.region) ? h('span', { class: 'tag ' + w.region }, regionLabel(w.region)) : null,
  );
  const natSide = (w: Word) => h('div', { class: 'fc-pl' }, h('span', { class: 'fc-pl-word', lang: C.nat }, w.n), h('span', { class: 'fc-en', lang: 'en' }, w.en));
  const extras = (w: Word) => h('div', { class: 'fc-extra' },
    showExamples ? h('div', { class: 'fc-ex' },
      h('div', { class: 'fc-ex-pt', lang: C.tgt }, w.ex_t, ' ',
        speak(rm('Odtwórz zdanie', 'Ouvir a frase'), () => sayT(w.ex_t, w.ex_audio), 'small'),
        speak(rm('Odtwórz zdanie wolniej', 'Ouvir a frase mais devagar'), () => sayTSlow(w.ex_t, w.ex_slow_audio), 'small', 'slow')),
      s.showPron ? h('div', { class: 'fc-ex-pron' }, w.ex_pron) : null,
      h('div', { class: 'fc-ex-pl', lang: C.nat }, w.ex_n)) : null,
    w.note ? h('div', { class: 'fc-note' }, rm('Wskazówka: ', 'Dica: ') + w.note) : null,
  );

  function renderCard() {
    if (!current) return;
    const { item, word: w } = current;
    clear(stage);
    const askTgt = item.dir === 'pl2pt';   // pytanie: jak to powiedzieć w języku nauki?
    let card: HTMLElement;
    if (phase === 'intro') {
      card = h('div', { class: 'flashcard intro', tabindex: '0' },
        h('div', { class: 'fc-face' }, h('div', { class: 'fc-label' }, rm('Nowe słówko', 'Palavra nova')), natSide(w), tgtSide(w), extras(w)));
    } else {
      const front = h('div', { class: 'fc-face front' },
        h('div', { class: 'fc-label' }, askTgt ? rm('Jak to powiedzieć po portugalsku?', 'Como se diz em polonês?') : rm('Co to znaczy?', 'O que significa?')),
        askTgt ? natSide(w) : tgtSide(w),
        h('div', { class: 'fc-tap' }, rm('stuknij, żeby zobaczyć odpowiedź', 'toque para ver a resposta')));
      const back = h('div', { class: 'fc-face back' }, askTgt ? tgtSide(w) : natSide(w), h('div', { class: 'fc-small' }, askTgt ? natSide(w) : tgtSide(w)), extras(w));
      card = h('div', { class: 'flashcard' + (phase === 'front' ? '' : ' flipped'), tabindex: '0', role: 'button',
        'data-yes': rm('Wiem!', 'Sei!'), 'data-no': rm('Nie wiem', 'Não sei'),
        'aria-label': rm('Karta — stuknij, aby obrócić', 'Cartão — toque para virar') }, h('div', { class: 'fc-inner' }, front, back));
    }
    stage.append(card);
    attachSwipe(card);
    renderControls();
    updateTop();
  }

  function renderControls() {
    clear(controls);
    const mic = sttSupported() ? micBtn : h('span');
    if (phase === 'intro') {
      controls.append(btn('primary wide', rm('Dalej', 'Próximo'), () => introDone(), rm('Dalej →', 'Próximo →')));
      hint.textContent = rm('Posłuchaj i powtórz na głos. Za chwilę to słówko wróci jako pytanie.', 'Ouça e repita em voz alta. Daqui a pouco essa palavra volta como pergunta.');
    } else if (phase === 'front') {
      controls.append(
        btn('coral', rm('Nie wiem', 'Não sei'), () => answer(false), '✗ ', rm('Nie wiem', 'Não sei')),
        mic,
        btn('primary', rm('Pokaż odpowiedź', 'Mostrar resposta'), () => flip(), rm('Pokaż', 'Mostrar'), ' ↻'));
      hint.textContent = touch
        ? rm('Odpowiedz w myślach albo na głos (🎤), potem „Pokaż”. Przesunięcie: → wiem · ← nie wiem.', 'Responda na cabeça ou em voz alta (🎤) e toque em „Mostrar”. Deslize: → sei · ← não sei.')
        : '';
    } else if (phase === 'back') {
      controls.append(
        btn('coral', rm('Nie wiedziałem', 'Não sabia'), () => answer(false), '✗ ', rm('Nie wiedziałem', 'Não sabia')),
        mic,
        btn('primary', rm('Wiedziałem', 'Eu sabia'), () => answer(true), '✓ ', rm('Wiedziałem', 'Sabia')));
      hint.textContent = rm('Oceń uczciwie — „Nie wiedziałem” sprawi, że karta wróci szybciej.', 'Seja sincera — „Não sabia” faz o cartão voltar mais cedo.');
    } else {
      controls.append(btn('primary wide', rm('Dalej', 'Próximo'), () => next(), rm('Dalej →', 'Próximo →')));
      hint.textContent = rm('Zapamiętaj odpowiedź — ta karta wróci jeszcze w tej sesji.', 'Guarde a resposta — esse cartão volta ainda nesta sessão.');
    }
  }

  // --- przebieg ---
  async function show() {
    if (!alive) return;
    const item = q.next();
    if (!item) return finish();
    const my = turn;
    const word = await wordById(item.wordId);
    if (!alive || my !== turn) return;
    if (!word) { show(); return; }
    current = { item, word };
    phase = item.intro ? 'intro' : 'front';
    heard.textContent = '';
    renderCard();
    if (item.intro) { learned++; store.introduce(word.id).catch(() => { /* zapis spróbuje przy ocenie */ }); await playWord(word, true, my); }
    else if (item.dir === 'pt2pl') sayT(word.t, word.audio);
  }

  async function playWord(w: Word, withEx: boolean, my = turn) {
    stopSpeaking();
    if (!(await sayT(w.t, w.audio)) || !withEx || !showExamples) return;
    await sleep(400);
    if (alive && my === turn) await sayT(w.ex_t, w.ex_audio);
  }

  function flip() {
    if (!current || phase !== 'front') return;
    phase = 'back';
    stage.querySelector('.flashcard')?.classList.add('flipped');
    renderControls();
    const w = current.word, my = turn;
    if (current.item.dir === 'pl2pt') playWord(w, true, my);
    else { stopAudio(); sayN(w.n).then(() => { if (alive && my === turn) sayEn(w.en); }); }
  }

  function introDone() {
    if (!current || phase !== 'intro' || busy) return;
    q.introduced(current.item);
    steps++;
    next();
  }

  async function answer(ok: boolean) {
    if (!current || busy) return;
    if (phase === 'intro') return introDone();
    if (phase === 'shown') return next();
    busy = true;
    const { item, word } = current;
    const my = turn;
    const card = stage.querySelector('.flashcard') as HTMLElement | null;
    try {
      const c = await store.grade(word.id, item.dir, ok).catch(() => null);
      q.rated(item, c ? c.due : Date.now());
      reviewed++; steps++;
      if (my !== turn) return;
      if (!ok && phase === 'front') {
        // „Nie wiem” przed obróceniem: pokaż odpowiedź i poczekaj na „Dalej”.
        phase = 'shown';
        card?.classList.add('flipped');
        renderControls(); updateTop();
        playSound('err');
        if (item.dir === 'pl2pt') await playWord(word, false, my);
        return;
      }
      card?.classList.add(ok ? 'out-right' : 'out-left');
      playSound(ok ? 'ok' : 'err');
      await sleep(240);
      if (my === turn) next();
    } finally {
      busy = false;
    }
  }

  function next() {
    turn++;
    listening?.abort(); listening = null;
    setMic(rm('Powiedz', 'Falar'), false);
    stopSpeaking(); stopAudio();
    show();
  }

  async function sayIt() {
    if (!current || busy || phase === 'intro' || listening) return;
    const my = turn;
    const w = current.word, itemDir = current.item.dir;
    const target = itemDir === 'pl2pt' ? C.tgt : C.nat;
    const accepted = itemDir === 'pl2pt' ? w.accept_t : [...w.accept_n, ...w.accept_en];
    const ctl = new AbortController(); listening = ctl;
    setMic(rm('Chwila…', 'Espera…'), true);
    stopSpeaking(); stopAudio();
    const onReady = () => { if (my === turn) setMic(rm('Mów teraz', 'Fale agora'), true); };
    let r = await listen(target, { timeoutMs: s.autoAnswerSec * 1000, onReady, signal: ctl.signal });
    if (itemDir === 'pt2pl' && !r.text && !r.error && !ctl.signal.aborted) r = await listen('en-US', { timeoutMs: s.autoAnswerSec * 1000, onReady, signal: ctl.signal });
    if (listening === ctl) listening = null;
    if (!alive || my !== turn || ctl.signal.aborted) return;   // karta już inna — wynik niczego nie zmienia
    setMic(rm('Powiedz', 'Falar'), false);
    if (!r.text) { heard.textContent = sttErrorText(r.error) || rm('Nic nie usłyszałem — spróbuj jeszcze raz.', 'Não ouvi nada — tente de novo.'); return; }
    const b = bestScore([r.text, ...r.alternatives], accepted);
    const ok = b.score >= s.threshold;
    clear(heard);
    heard.append(h('span', { class: ok ? 'ok' : 'bad' }, `${ok ? rm('✓ Dobrze!', '✓ Isso!') : rm('✗ Usłyszałem:', '✗ Ouvi:')} „${r.text}” (${Math.round(b.score * 100)}%)`));
    if (phase === 'front') flip();
    if (ok) { await sleep(1200); if (alive && my === turn && phase === 'back') answer(true); }
  }

  function attachSwipe(card: HTMLElement) {
    let x0 = 0, y0 = 0, dx = 0, dragging = false, moved = false, t0 = 0;
    card.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      dragging = true; moved = false; x0 = e.clientX; y0 = e.clientY; dx = 0; t0 = Date.now();
      try { card.setPointerCapture(e.pointerId); } catch { /* */ }
      card.style.transition = 'none';
    });
    card.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      dx = e.clientX - x0;
      const dy = e.clientY - y0;
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) moved = true;
      if (Math.abs(dy) > Math.abs(dx) * 1.5) return;   // przewijanie w pionie — nie ruszaj karty
      card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      card.classList.toggle('to-right', dx > 30 && phase !== 'shown');
      card.classList.toggle('to-left', dx < -30 && phase !== 'shown');
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      card.style.transition = '';
      const v = Math.abs(dx) / Math.max(1, Date.now() - t0);
      if (moved && (Math.abs(dx) > 100 || (Math.abs(dx) > 40 && v > 0.6))) {
        if (phase === 'shown') { next(); return; }
        if (phase === 'intro') { card.classList.add(dx > 0 ? 'out-right' : 'out-left'); setTimeout(introDone, 200); return; }
        answer(dx > 0);
        return;
      }
      card.style.transform = ''; card.classList.remove('to-right', 'to-left');
      if (!moved && phase === 'front') flip();
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', () => { dragging = false; card.style.transition = ''; card.style.transform = ''; card.classList.remove('to-right', 'to-left'); });
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (phase === 'front') flip(); } });
  }

  function onKey(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || !current) return;
    const k = e.key.toLowerCase();
    if (e.key === ' ') {
      e.preventDefault();
      if (phase === 'intro') introDone(); else if (phase === 'shown') next(); else if (phase === 'front') flip();
    }
    else if (e.key === 'ArrowRight') { if (phase === 'intro') introDone(); else answer(true); }
    else if (e.key === 'ArrowLeft') { if (phase === 'intro') introDone(); else answer(false); }
    else if (k === 'r') sayT(current.word.t, current.word.audio);
    else if (k === 'w') sayTSlow(current.word.t, current.word.slow_audio);
    else if (k === 'm') sayIt();
  }
  window.addEventListener('keydown', onKey);

  async function finish() {
    current = null;
    clear(stage); clear(controls); counter.textContent = ''; hint.textContent = ''; heard.textContent = '';
    barFill.style.width = '100%';
    await store.logDay({ seconds: (Date.now() - startedAt) / 1000 }).catch(() => { /* */ });
    if (opts.onDone) opts.onDone({ reviewed, learned });
    if (!opts.embedded) {
      const left = store.dueCards(dir).length + store.unpracticedCards(dir).length;
      const newLeft = store.newLeftToday();
      stage.append(h('div', { class: 'card-box done-box' },
        h('h2', null, reviewed + learned ? rm('Pronto! Tá massa!', 'Gotowe! Super!') : rm('Na razie nic do zrobienia', 'Nada por agora')),
        h('p', null, reviewed + learned
          ? rm(`Przećwiczone karty: ${reviewed}. Nowe słówka: ${learned}.`, `Cartões praticados: ${reviewed}. Palavras novas: ${learned}.`)
          : rm('Nie ma teraz powtórek ani nowych słówek. Wróć później albo włącz Tryb Auto.', 'Agora não há revisões nem palavras novas. Volte mais tarde ou use o Modo Auto.')),
        left ? h('p', { class: 'hint' }, rm(`Czeka jeszcze ${left} kart do powtórki — mogą spokojnie poczekać do jutra.`, `Ainda há ${left} cartões para revisar — podem esperar até amanhã.`)) : null,
        h('div', { class: 'done-actions' },
          opts.onAgain && (left || newLeft) ? h('button', { class: 'btn big', onclick: () => opts.onAgain!() }, rm('Jeszcze jedna runda', 'Mais uma rodada')) : null,
          h('a', { class: 'btn primary big', href: '#/' }, rm('Na start', 'Início')))));
    }
  }

  show();
  return () => {
    alive = false; turn++;
    listening?.abort(); listening = null;
    window.removeEventListener('keydown', onKey);
    stopSpeaking(); stopAudio();
    if (current) store.logDay({ seconds: (Date.now() - startedAt) / 1000 }).catch(() => { /* */ });
  };
}
