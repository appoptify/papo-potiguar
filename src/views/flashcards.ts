/** Fiszki w stylu „Tinder”: tap = obrót, swipe → Sabia / ← Não sabia, przyciski, klawiatura, 🎤. */
import { h, clear, sleep } from '../lib/dom';
import { icon } from '../lib/icons';
import { loadWords, wordById } from '../lib/data';
import * as store from '../lib/store';
import { Queue, type QItem } from '../lib/session';
import { sayPt, sayPtSlow, sayPl, sayEn } from '../lib/voice';
import { stopSpeaking } from '../lib/tts';
import { stopAudio, playSound, unlockAudio } from '../lib/audio';
import { listen, sttSupported, sttErrorPl } from '../lib/stt';
import { bestScore } from '../lib/grade';
import type { Dir, DirSetting, Word } from '../lib/types';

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
  const reviews = opts.items ?? (opts.mode === 'new' ? [] : [...store.dueCards(dir), ...store.unpracticedCards(dir)].slice(0, opts.maxReviews ?? 500));
  const newIds = opts.items ? [] : store.nextNewWords(words, maxNew).map((w) => w.id);
  const q = new Queue(reviews.map((c) => ({ wordId: c.wordId, dir: c.dir })), newIds, dir);

  let showExamples = s.showExamples;
  let current: { item: QItem; word: Word } | null = null;
  let flipped = false;
  let busy = false;
  let alive = true;
  let learned = 0, reviewed = 0;
  const startedAt = Date.now();

  const counter = h('div', { class: 'fc-counter', 'aria-live': 'polite' });
  const stage = h('div', { class: 'fc-stage' });
  const heard = h('div', { class: 'fc-heard', 'aria-live': 'polite' });
  const btnNo = h('button', { class: 'btn coral fc-btn', 'aria-label': 'Nie wiedziałem', onclick: () => answer(false) }, '✗ Não sabia');
  const btnYes = h('button', { class: 'btn primary fc-btn', 'aria-label': 'Wiedziałem', onclick: () => answer(true) }, '✓ Sabia!');
  const btnMic = h('button', { class: 'btn fc-mic', 'aria-label': 'Powiedz po portugalsku', onclick: () => sayIt() }, icon('mic'), ' Powiedz');
  const btnNext = h('button', { class: 'btn primary fc-btn wide', onclick: () => introDone() }, 'Dalej →');
  const exToggle = h('button', { class: 'chip', 'aria-pressed': String(showExamples), onclick: () => { showExamples = !showExamples; exToggle.setAttribute('aria-pressed', String(showExamples)); exToggle.textContent = showExamples ? 'Zdania: wł.' : 'Zdania: wył.'; store.saveSettings({ showExamples }); if (current) renderCard(); } }, showExamples ? 'Zdania: wł.' : 'Zdania: wył.');
  const controls = h('div', { class: 'fc-controls' });

  host.append(h('div', { class: 'fc-wrap' }, h('div', { class: 'fc-top' }, counter, exToggle), stage, heard, controls,
    h('p', { class: 'hint fc-keys' }, 'Mac: spacja = obróć · → wiedziałem · ← nie wiedziałem · R = odtwórz · W = wolniej')));

  const updateCounter = () => {
    counter.textContent = `Powtórki: ${q.reviewRemaining} · Nowe: ${q.newRemaining}`;
  };

  const ptSide = (w: Word) => h('div', { class: 'fc-pt' },
    h('div', { class: 'fc-pt-word', lang: 'pt-BR' }, w.pt, ' ', h('button', { class: 'icon-btn', 'aria-label': 'Odtwórz', onclick: (e: Event) => { e.stopPropagation(); sayPt(w.pt, w.audio); } }, icon('speaker')),
      h('button', { class: 'icon-btn', 'aria-label': 'Odtwórz wolniej', title: 'Wolniej', onclick: (e: Event) => { e.stopPropagation(); sayPtSlow(w.pt, w.slow_audio); } }, icon('slow'))),
    s.showPron ? h('div', { class: 'fc-pron' }, '„' + w.pron_pl + '”') : null,
    w.region !== 'geral' ? h('span', { class: 'tag ' + w.region }, w.region === 'natal' ? 'Natal' : 'Nordeste') : null,
  );
  const plSide = (w: Word) => h('div', { class: 'fc-pl' }, h('span', { class: 'fc-pl-word' }, w.pl), h('span', { class: 'fc-dot' }, ' · '), h('span', { class: 'fc-en', lang: 'en' }, w.en));
  const extras = (w: Word) => h('div', { class: 'fc-extra' },
    showExamples ? h('div', { class: 'fc-ex' },
      h('div', { class: 'fc-ex-pt', lang: 'pt-BR' }, w.ex_pt, ' ', h('button', { class: 'icon-btn small', 'aria-label': 'Odtwórz zdanie', onclick: (e: Event) => { e.stopPropagation(); sayPt(w.ex_pt, w.ex_audio); } }, icon('speaker')),
        h('button', { class: 'icon-btn small', 'aria-label': 'Odtwórz zdanie wolniej', title: 'Wolniej', onclick: (e: Event) => { e.stopPropagation(); sayPtSlow(w.ex_pt, w.ex_slow_audio); } }, icon('slow'))),
      s.showPron ? h('div', { class: 'fc-ex-pron' }, w.ex_pron_pl) : null,
      h('div', { class: 'fc-ex-pl' }, w.ex_pl)) : null,
    w.note ? h('div', { class: 'fc-note' }, 'Wskazówka: ' + w.note) : null,
  );

  function renderCard() {
    if (!current) return;
    const { item, word: w } = current;
    clear(stage); heard.textContent = '';
    const isPl = item.dir === 'pl2pt';
    let card: HTMLElement;
    if (item.intro) {
      card = h('div', { class: 'flashcard intro', tabindex: '0' },
        h('div', { class: 'fc-face' }, h('div', { class: 'fc-label' }, 'Nowe słówko'), plSide(w), ptSide(w), extras(w)));
    } else {
      const front = h('div', { class: 'fc-face front' }, h('div', { class: 'fc-label' }, isPl ? 'Jak to powiedzieć po portugalsku?' : 'Co to znaczy?'), isPl ? plSide(w) : ptSide(w), h('div', { class: 'fc-tap' }, 'stuknij, żeby obrócić'));
      const back = h('div', { class: 'fc-face back' }, isPl ? ptSide(w) : plSide(w), h('div', { class: 'fc-small' }, isPl ? plSide(w) : ptSide(w)), extras(w));
      card = h('div', { class: 'flashcard' + (flipped ? ' flipped' : ''), tabindex: '0', role: 'button', 'aria-label': 'Karta — stuknij, aby obrócić' }, h('div', { class: 'fc-inner' }, front, back));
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
    else if (item.dir === 'pt2pl') sayPt(word.pt, word.audio);
  }

  async function playWord(w: Word, withEx: boolean) {
    stopSpeaking();
    await sayPt(w.pt, w.audio);
    if (withEx && showExamples && alive && current?.word === w) { await sleep(400); await sayPt(w.ex_pt, w.ex_audio); }
  }

  function flip() {
    if (!current || current.item.intro || flipped) return;
    flipped = true;
    stage.querySelector('.flashcard')?.classList.add('flipped');
    if (current.item.dir === 'pl2pt') playWord(current.word, true);
    else { sayPl(current.word.pl).then(() => sayEn(current!.word.en)); }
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
      clear(controls); controls.append(h('button', { class: 'btn primary fc-btn wide', onclick: () => next() }, 'Dalej →'));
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
  function next() { pendingNext = false; stopSpeaking(); stopAudio(); show(); }

  async function sayIt() {
    if (!current || busy) return;
    const w = current.word;
    const target = current.item.dir === 'pl2pt' ? 'pt-BR' : 'pl-PL';
    const accepted = current.item.dir === 'pl2pt' ? w.accept_pt : [...w.accept_pl, ...w.accept_en];
    btnMic.replaceChildren(icon('mic'), ' Chwila…'); btnMic.classList.add('listening');
    stopSpeaking();
    const onReady = () => btnMic.replaceChildren(icon('mic'), ' Mów teraz');
    let r = await listen(target, { timeoutMs: s.autoAnswerSec * 1000, onReady });
    if (current.item.dir === 'pt2pl' && !r.text && !r.error) r = await listen('en-US', { timeoutMs: s.autoAnswerSec * 1000, onReady });
    btnMic.replaceChildren(icon('mic'), ' Powiedz'); btnMic.classList.remove('listening');
    if (!r.text) { heard.textContent = sttErrorPl(r.error) || 'Nic nie usłyszałem — spróbuj jeszcze raz.'; return; }
    const b = bestScore([r.text, ...r.alternatives], accepted);
    const ok = b.score >= s.threshold;
    heard.innerHTML = '';
    heard.append(h('span', { class: ok ? 'ok' : 'bad' }, `${ok ? '✓ Dobrze!' : '✗ Usłyszałem:'} „${r.text}” (${Math.round(b.score * 100)}%)`));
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
    else if (e.key.toLowerCase() === 'r' && current) sayPt(current.word.pt, current.word.audio);
    else if (e.key.toLowerCase() === 'w' && current) sayPtSlow(current.word.pt, current.word.slow_audio);
  }
  window.addEventListener('keydown', onKey);

  async function finish() {
    current = null;
    await store.logDay({ seconds: (Date.now() - startedAt) / 1000 });
    clear(stage); clear(controls); counter.textContent = '';
    if (opts.onDone) opts.onDone({ reviewed, learned });
    if (!opts.embedded) {
      stage.append(h('div', { class: 'card-box done-box' },
        h('h2', null, reviewed + learned ? 'Pronto! Tá massa!' : 'Nada por agora'),
        h('p', null, reviewed + learned ? `Przećwiczone karty: ${reviewed}. Nowe słówka: ${learned}.` : 'Na teraz nie ma powtórek ani nowych słówek. Wróć później albo włącz Tryb Auto.'),
        h('a', { class: 'btn primary big', href: '#/' }, 'Na start')));
    }
  }

  show();
  return () => { alive = false; window.removeEventListener('keydown', onKey); stopSpeaking(); stopAudio(); if (!current) return; store.logDay({ seconds: (Date.now() - startedAt) / 1000 }); };
}
