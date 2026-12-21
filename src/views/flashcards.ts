/** Fiszki w stylu „Tinder”: tap = obrót, swipe → wiem / ← nie wiem, przyciski, klawiatura, 🎤. */
import { h, clear, sleep } from '../lib/dom';
import { icon } from '../lib/icons';
import { loadWords, wordById } from '../lib/data';
import * as store from '../lib/store';
import { Queue, type QItem } from '../lib/session';
import { sayT, sayTSlow, sayN, sayEn } from '../lib/voice';
import { course, rm } from '../lib/course';
import { stopSpeaking } from '../lib/tts';
import { stopAudio, playSound, unlockAudio } from '../lib/audio';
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
}

export async function mountFlashcards(host: HTMLElement, opts: FlashOpts): Promise<() => void> {
  await store.load();
  const words = await loadWords();
  const s = store.getSettings();
  const dir = opts.dir ?? s.cardDir;
  const maxNew = opts.mode === 'review' ? 0 : Math.min(opts.maxNew ?? Infinity, store.newLeftToday());
  const reviews = opts.items ?? (opts.mode === 'new' ? [] : [...store.dueCards(dir), ...store.unpracticedCards(dir)].slice(0, opts.maxReviews ?? store.maxReviews()));
  const newIds = opts.items ? [] : store.nextNewWords(words, maxNew).map((w) => w.id);
  const q = new Queue(reviews.map((c) => ({ wordId: c.wordId, dir: c.dir })), newIds, dir);

  let showExamples = s.showExamples;
  let current: { item: QItem; word: Word } | null = null;
  let flipped = false;
  let busy = false;
  let alive = true;
  let learned = 0, reviewed = 0;
  const startedAt = Date.now();
  const C = course();

  const counter = h('div', { class: 'fc-counter', 'aria-live': 'polite' });
  const stage = h('div', { class: 'fc-stage' });
  const heard = h('div', { class: 'fc-heard', 'aria-live': 'polite' });
  const btnNo = h('button', { class: 'btn coral fc-btn', 'aria-label': rm('Nie wiedziałem', 'Não sabia'), onclick: () => answer(false) }, rm('✗ Não sabia', '✗ Nie wiem'));
  const btnYes = h('button', { class: 'btn primary fc-btn', 'aria-label': rm('Wiedziałem', 'Sabia'), onclick: () => answer(true) }, rm('✓ Sabia!', '✓ Wiem!'));
  const btnMic = h('button', { class: 'btn fc-mic', 'aria-label': rm('Powiedz po portugalsku', 'Fale em polonês'), onclick: () => sayIt() }, icon('mic'), rm(' Powiedz', ' Falar'));
  const btnNext = h('button', { class: 'btn primary fc-btn wide', onclick: () => introDone() }, rm('Dalej →', 'Próximo →'));
  const exToggle = h('button', { class: 'chip', 'aria-pressed': String(showExamples), onclick: () => { showExamples = !showExamples; exToggle.setAttribute('aria-pressed', String(showExamples)); exToggle.textContent = exLabel(); store.saveSettings({ showExamples }); if (current) renderCard(); } }, exLabel());
  function exLabel() { return showExamples ? rm('Zdania: wł.', 'Frases: sim') : rm('Zdania: wył.', 'Frases: não'); }
  const controls = h('div', { class: 'fc-controls' });

  host.append(h('div', { class: 'fc-wrap' }, h('div', { class: 'fc-top' }, counter, exToggle), stage, heard, controls,
    h('p', { class: 'hint fc-keys' }, rm('Mac: spacja = obróć · → wiedziałem · ← nie wiedziałem · R = odtwórz · W = wolniej', 'Mac: espaço = virar · → sabia · ← não sabia · R = ouvir · W = mais devagar'))));

  const updateCounter = () => {
    counter.textContent = rm(`Powtórki: ${q.reviewRemaining} · Nowe: ${q.newRemaining}`, `Revisões: ${q.reviewRemaining} · Novas: ${q.newRemaining}`);
  };

  const ptSide = (w: Word) => h('div', { class: 'fc-pt' },
    h('div', { class: 'fc-pt-word', lang: C.tgt }, w.t, ' ', h('button', { class: 'icon-btn', 'aria-label': rm('Odtwórz', 'Ouvir'), onclick: (e: Event) => { e.stopPropagation(); sayT(w.t, w.audio); } }, icon('speaker')),
      h('button', { class: 'icon-btn', 'aria-label': rm('Odtwórz wolniej', 'Ouvir mais devagar'), title: rm('Wolniej', 'Mais devagar'), onclick: (e: Event) => { e.stopPropagation(); sayTSlow(w.t, w.slow_audio); } }, icon('slow'))),
    s.showPron ? h('div', { class: 'fc-pron' }, '„' + w.pron + '”') : null,
    regionLabel(w.region) ? h('span', { class: 'tag ' + w.region }, regionLabel(w.region)) : null,
  );
  const plSide = (w: Word) => h('div', { class: 'fc-pl' }, h('span', { class: 'fc-pl-word', lang: C.nat }, w.n), h('span', { class: 'fc-dot' }, ' · '), h('span', { class: 'fc-en', lang: 'en' }, w.en));
  const extras = (w: Word) => h('div', { class: 'fc-extra' },
    showExamples ? h('div', { class: 'fc-ex' },
      h('div', { class: 'fc-ex-pt', lang: C.tgt }, w.ex_t, ' ', h('button', { class: 'icon-btn small', 'aria-label': rm('Odtwórz zdanie', 'Ouvir a frase'), onclick: (e: Event) => { e.stopPropagation(); sayT(w.ex_t, w.ex_audio); } }, icon('speaker')),
        h('button', { class: 'icon-btn small', 'aria-label': rm('Odtwórz zdanie wolniej', 'Ouvir a frase mais devagar'), title: rm('Wolniej', 'Mais devagar'), onclick: (e: Event) => { e.stopPropagation(); sayTSlow(w.ex_t, w.ex_slow_audio); } }, icon('slow'))),
      s.showPron ? h('div', { class: 'fc-ex-pron' }, w.ex_pron) : null,
      h('div', { class: 'fc-ex-pl', lang: C.nat }, w.ex_n)) : null,
    w.note ? h('div', { class: 'fc-note' }, rm('Wskazówka: ', 'Dica: ') + w.note) : null,
  );

  function renderCard() {
    if (!current) return;
    const { item, word: w } = current;
    clear(stage); heard.textContent = '';
    const isPl = item.dir === 'pl2pt';
    let card: HTMLElement;
    if (item.intro) {
      card = h('div', { class: 'flashcard intro', tabindex: '0' },
        h('div', { class: 'fc-face' }, h('div', { class: 'fc-label' }, rm('Nowe słówko', 'Palavra nova')), plSide(w), ptSide(w), extras(w)));
    } else {
      const front = h('div', { class: 'fc-face front' }, h('div', { class: 'fc-label' }, isPl ? rm('Jak to powiedzieć po portugalsku?', 'Como se diz em polonês?') : rm('Co to znaczy?', 'O que significa?')), isPl ? plSide(w) : ptSide(w), h('div', { class: 'fc-tap' }, rm('stuknij, żeby obrócić', 'toque para virar')));
      const back = h('div', { class: 'fc-face back' }, isPl ? ptSide(w) : plSide(w), h('div', { class: 'fc-small' }, isPl ? plSide(w) : ptSide(w)), extras(w));
      card = h('div', { class: 'flashcard' + (flipped ? ' flipped' : ''), tabindex: '0', role: 'button', 'aria-label': rm('Karta — stuknij, aby obrócić', 'Cartão — toque para virar') }, h('div', { class: 'fc-inner' }, front, back));
    }
    stage.append(card);
    attachSwipe(card);
    clear(controls);
    if (item.intro) controls.append(btnNext);
    else controls.append(btnNo, sttSupported() ? btnMic : h('span'), btnYes);
    updateCounter();
  }

  async function show() {
    if (!alive) return;
    const item = q.next();
    if (!item) return finish();
    const word = await wordById(item.wordId);
    if (!word) { show(); return; }
    current = { item, word }; flipped = false;
    renderCard();
    if (item.intro) { await store.introduce(word.id); learned++; await playWord(word, true); }
    else if (item.dir === 'pt2pl') sayT(word.t, word.audio);
  }

  async function playWord(w: Word, withEx: boolean) {
    const my = turn;
    stopSpeaking();
    if (!(await sayT(w.t, w.audio)) || !withEx || !showExamples) return;
    await sleep(400);
    if (alive && my === turn) await sayT(w.ex_t, w.ex_audio);
  }

  function flip() {
    if (!current || current.item.intro || flipped) return;
    flipped = true;
    stage.querySelector('.flashcard')?.classList.add('flipped');
    if (current.item.dir === 'pl2pt') playWord(current.word, true);
    else { const w = current.word, my = turn; stopAudio(); sayN(w.n).then(() => { if (alive && my === turn) sayEn(w.en); }); }
  }

  async function introDone() {
    if (!current || busy) return;
    q.introduced(current.item);
    next();
  }

  async function answer(ok: boolean) {
    if (!current || busy) return;
    if (current.item.intro) return introDone();
    busy = true;
    const { item, word } = current;
    const card = stage.querySelector('.flashcard') as HTMLElement | null;
    if (!ok && !flipped) {
      // Nie wiedziałem przed obróceniem: pokaż odpowiedź, a ocena już zapisana.
      const c = await store.grade(word.id, item.dir, false);
      q.rated(item, c.due); reviewed++;
      flipped = true; card?.classList.add('flipped');
      playSound('err');
      if (item.dir === 'pl2pt') await playWord(word, false);
      busy = false;
      current = { item: { ...item, intro: false }, word };
      pendingNext = true;
      clear(controls); controls.append(h('button', { class: 'btn primary fc-btn wide', onclick: () => next() }, rm('Dalej →', 'Próximo →')));
      return;
    }
    const c = await store.grade(word.id, item.dir, ok);
    q.rated(item, c.due); reviewed++;
    card?.classList.add(ok ? 'out-right' : 'out-left');
    playSound(ok ? 'ok' : 'err');
    await sleep(260);
    busy = false;
    next();
  }

  let pendingNext = false;
  let turn = 0; // numer karty: spóźniony dźwięk poprzedniej karty nie może się odezwać na następnej
  function next() { turn++; pendingNext = false; stopSpeaking(); stopAudio(); show(); }

  async function sayIt() {
    if (!current || busy) return;
    const w = current.word;
    const target = current.item.dir === 'pl2pt' ? C.tgt : C.nat;
    const accepted = current.item.dir === 'pl2pt' ? w.accept_t : [...w.accept_n, ...w.accept_en];
    btnMic.replaceChildren(icon('mic'), rm(' Chwila…', ' Espera…')); btnMic.classList.add('listening');
    stopSpeaking();
    const onReady = () => btnMic.replaceChildren(icon('mic'), rm(' Mów teraz', ' Fale agora'));
    let r = await listen(target, { timeoutMs: s.autoAnswerSec * 1000, onReady });
    if (current.item.dir === 'pt2pl' && !r.text && !r.error) r = await listen('en-US', { timeoutMs: s.autoAnswerSec * 1000, onReady });
    btnMic.replaceChildren(icon('mic'), rm(' Powiedz', ' Falar')); btnMic.classList.remove('listening');
    if (!r.text) { heard.textContent = sttErrorText(r.error) || rm('Nic nie usłyszałem — spróbuj jeszcze raz.', 'Não ouvi nada — tente de novo.'); return; }
    const b = bestScore([r.text, ...r.alternatives], accepted);
    const ok = b.score >= s.threshold;
    heard.innerHTML = '';
    heard.append(h('span', { class: ok ? 'ok' : 'bad' }, `${ok ? rm('✓ Dobrze!', '✓ Isso!') : rm('✗ Usłyszałem:', '✗ Ouvi:')} „${r.text}” (${Math.round(b.score * 100)}%)`));
    if (!flipped) flip();
    if (ok) { await sleep(900); if (current?.word === w) answer(true); }
  }

  function attachSwipe(card: HTMLElement) {
    let x0 = 0, y0 = 0, dx = 0, dragging = false, moved = false, t0 = 0;
    card.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      unlockAudio();
      dragging = true; moved = false; x0 = e.clientX; y0 = e.clientY; dx = 0; t0 = Date.now();
      card.setPointerCapture(e.pointerId); card.style.transition = 'none';
    });
    card.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      dx = e.clientX - x0;
      const dy = e.clientY - y0;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) moved = true;
      card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      card.style.setProperty('--swipe', String(Math.max(-1, Math.min(1, dx / 120))));
      card.classList.toggle('to-right', dx > 30); card.classList.toggle('to-left', dx < -30);
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      card.style.transition = '';
      const v = Math.abs(dx) / Math.max(1, Date.now() - t0);
      if (moved && (Math.abs(dx) > 100 || (Math.abs(dx) > 40 && v > 0.6))) {
        if (pendingNext) { next(); return; }
        if (current?.item.intro) { card.classList.add(dx > 0 ? 'out-right' : 'out-left'); setTimeout(introDone, 200); return; }
        answer(dx > 0);
        return;
      }
      card.style.transform = ''; card.classList.remove('to-right', 'to-left');
      if (!moved) { if (pendingNext) return; flip(); }
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter') flip(); });
  }

  function onKey(e: KeyboardEvent) {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.key === ' ') { e.preventDefault(); if (current?.item.intro) introDone(); else if (pendingNext) next(); else flip(); }
    else if (e.key === 'ArrowRight') { if (pendingNext) next(); else answer(true); }
    else if (e.key === 'ArrowLeft') { if (pendingNext) next(); else answer(false); }
    else if (e.key.toLowerCase() === 'r' && current) sayT(current.word.t, current.word.audio);
    else if (e.key.toLowerCase() === 'w' && current) sayTSlow(current.word.t, current.word.slow_audio);
  }
  window.addEventListener('keydown', onKey);

  async function finish() {
    current = null;
    await store.logDay({ seconds: (Date.now() - startedAt) / 1000 });
    clear(stage); clear(controls); counter.textContent = '';
    if (opts.onDone) opts.onDone({ reviewed, learned });
    if (!opts.embedded) {
      const left = store.dueCards(dir).length + store.unpracticedCards(dir).length;
      stage.append(h('div', { class: 'card-box done-box' },
        h('h2', null, reviewed + learned ? rm('Pronto! Tá massa!', 'Gotowe! Super!') : rm('Nada por agora', 'Na razie nic')),
        h('p', null, reviewed + learned ? rm(`Przećwiczone karty: ${reviewed}. Nowe słówka: ${learned}.`, `Cartões praticados: ${reviewed}. Palavras novas: ${learned}.`) : rm('Na teraz nie ma powtórek ani nowych słówek. Wróć później albo włącz Tryb Auto.', 'Agora não há revisões nem palavras novas. Volte mais tarde ou use o Modo Auto.')),
        reviews.length >= store.maxReviews() && left ? h('p', { class: 'hint' }, rm(`Limit powtórek na sesję osiągnięty. Czeka jeszcze: ${left} — spokojnie mogą poczekać do jutra.`, `Limite de revisões da sessão atingido. Ainda faltam: ${left} — podem esperar até amanhã.`)) : null,
        h('a', { class: 'btn primary big', href: '#/' }, rm('Na start', 'Início'))));
    }
  }

  show();
  return () => { alive = false; window.removeEventListener('keydown', onKey); stopSpeaking(); stopAudio(); if (!current) return; store.logDay({ seconds: (Date.now() - startedAt) / 1000 }); };
}
