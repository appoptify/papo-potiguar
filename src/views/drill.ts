/** Dryl wzorca (FSI/DLI): podpowiedź w języku ucznia → powiedz zdanie w języku nauki → poprawna wersja. */
import { h, clear, sleep } from '../lib/dom';
import { icon } from '../lib/icons';
import type { DrillItem, Lesson } from '../lib/types';
import { sayT, sayN } from '../lib/voice';
import { course, rm } from '../lib/course';
import { sayAndCheck } from '../lib/speech-check';
import { sttSupported } from '../lib/stt';
import { stopSpeaking } from '../lib/tts';
import { playSound, stopAudio } from '../lib/audio';

export function mountDrill(host: HTMLElement, lesson: Lesson, onDone: () => void): () => void {
  const items: DrillItem[] = lesson.drill;
  let i = 0;
  let alive = true;
  let turn = 0; // numer zdania — spóźniony nasłuch czy dźwięk nie rusza następnego
  let listening: AbortController | null = null;
  const C = course();
  const box = h('div', { class: 'drill' });
  const stop = () => { listening?.abort(); listening = null; stopSpeaking(); stopAudio(); };
  host.append(h('div', { class: 'card-box drill-head' },
    h('div', { class: 'muted' }, rm('Wzorzec', 'Modelo')),
    h('div', { class: 'pattern', lang: C.tgt }, lesson.pattern, ' ', h('button', { class: 'icon-btn small', 'aria-label': rm('Odtwórz wzorzec', 'Ouvir o modelo'), onclick: () => sayT(lesson.pattern) }, icon('speaker'))),
    lesson.pattern_n ? h('div', { class: 'hint' }, lesson.pattern_n) : null), box);

  async function render() {
    const my = ++turn;
    stop();
    clear(box);
    if (!alive) return;
    const live = () => alive && my === turn;
    if (i >= items.length) {
      box.append(h('div', { class: 'card-box center' }, h('h2', null, rm('Dryl zrobiony! Arretado!', 'Treino feito! Brawo!')),
        h('div', { class: 'row-btns center-row' },
          h('button', { class: 'btn', onclick: () => { i = 0; render(); } }, rm('Jeszcze raz', 'De novo')),
          h('button', { class: 'btn primary big', onclick: onDone }, rm('Gotowe ✓', 'Pronto ✓')))));
      return;
    }
    const d = items[i];
    const shownAt = Date.now();
    const result = h('div', { class: 'drill-result', 'aria-live': 'polite' });
    const answer = h('div', { class: 'drill-answer hidden', lang: C.tgt },
      h('div', { class: 'drill-pt' }, d.t, ' ', h('button', { class: 'icon-btn small', 'aria-label': rm('Odtwórz', 'Ouvir'), onclick: () => sayT(d.t, d.audio) }, icon('speaker'))));
    const reveal = async (ok: boolean | null) => {
      if (!live()) return;
      answer.classList.remove('hidden');
      nextB.classList.add('primary'); nextB.classList.remove('teal');
      if (ok !== null) { await playSound(ok ? 'ok' : 'err'); if (!live()) return; }
      await sayT(d.t, d.audio);
    };
    let micBusy = false;
    const micIdle = () => { micBtn.replaceChildren(icon('mic'), rm(' Powiedz', ' Falar')); micBtn.classList.remove('listening'); };
    const micBtn = h('button', { class: 'btn primary', onclick: async () => {
      // Drugi dotyk w trakcie słuchania = przerwij (wcześniej odpalał drugi nasłuch obok pierwszego).
      if (micBusy) { listening?.abort(); return; }
      micBusy = true; stopSpeaking(); stopAudio();
      micBtn.replaceChildren(icon('mic'), rm(' Chwila…', ' Espera…')); micBtn.classList.add('listening');
      const ctl = (listening = new AbortController());
      try {
        const r = await sayAndCheck(C.tgt, [d.t, ...(d.accept_t || [])], { signal: ctl.signal, onReady: () => { if (live()) micBtn.replaceChildren(icon('mic'), rm(' Mów teraz', ' Fale agora')); } });
        if (!live() || ctl.signal.aborted) return;
        result.textContent = r.message; result.className = 'drill-result ' + (r.ok ? 'ok' : 'bad');
        if (r.heard || r.ok) await reveal(r.ok);
      } finally { micBusy = false; if (listening === ctl) listening = null; if (live()) micIdle(); }
    } }, icon('mic'), rm(' Powiedz', ' Falar'));
    const nextB = h('button', { class: 'btn teal', onclick: () => { if (Date.now() - shownAt < 400) return; i++; render(); } }, rm('Dalej →', 'Próximo →'));
    box.append(h('div', { class: 'bar fc-bar g-bar', role: 'progressbar' }, h('div', { class: 'bar-fill', style: `width:${Math.round((i / items.length) * 100)}%` })),
      h('div', { class: 'card-box drill-card' },
      h('div', { class: 'muted' }, `${i + 1} / ${items.length} — ` + rm('powiedz po portugalsku:', 'fale em polonês:')),
      h('div', { class: 'drill-pl', lang: C.nat }, d.n, d.en ? h('span', { class: 'fc-en' }, ' · ' + d.en) : null),
      answer, result,
      h('div', { class: 'row-btns' },
        sttSupported() ? micBtn : null,
        h('button', { class: 'btn', onclick: () => reveal(null) }, icon('eye'), rm(' Pokaż', ' Mostrar')),
        nextB)));
    await sayN(d.n);
  }
  render();
  return () => { alive = false; turn++; stop(); };
}

export async function playLines(lines: { t: string; audio: string; speaker: string }[], onLine: (i: number) => void, alive: () => boolean, gapMs = 500) {
  for (let i = 0; i < lines.length && alive(); i++) {
    onLine(i);
    if (!(await sayT(lines[i].t, lines[i].audio, { pitch: lines[i].speaker === 'A' ? 1 : 1.12 }))) break; // stuknięto inny głośnik
    await sleep(gapMs);
  }
  onLine(-1);
}
