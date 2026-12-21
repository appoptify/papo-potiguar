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
  const C = course();
  const box = h('div', { class: 'drill' });
  host.append(h('div', { class: 'card-box drill-head' },
    h('div', { class: 'muted' }, rm('Wzorzec', 'Modelo')),
    h('div', { class: 'pattern', lang: C.tgt }, lesson.pattern, ' ', h('button', { class: 'icon-btn small', 'aria-label': rm('Odtwórz wzorzec', 'Ouvir o modelo'), onclick: () => sayT(lesson.pattern) }, icon('speaker'))),
    lesson.pattern_n ? h('div', { class: 'hint' }, lesson.pattern_n) : null), box);

  async function render() {
    clear(box);
    if (!alive) return;
    if (i >= items.length) {
      box.append(h('div', { class: 'card-box center' }, h('h2', null, rm('Dryl zrobiony! Arretado!', 'Treino feito! Brawo!')), h('button', { class: 'btn primary big', onclick: onDone }, rm('Dalej →', 'Próximo →'))));
      return;
    }
    const d = items[i];
    const result = h('div', { class: 'drill-result', 'aria-live': 'polite' });
    const answer = h('div', { class: 'drill-answer hidden', lang: C.tgt },
      h('div', { class: 'drill-pt' }, d.t, ' ', h('button', { class: 'icon-btn small', 'aria-label': rm('Odtwórz', 'Ouvir'), onclick: () => sayT(d.t, d.audio) }, icon('speaker'))));
    const reveal = async (ok: boolean | null) => {
      answer.classList.remove('hidden');
      if (ok !== null) playSound(ok ? 'ok' : 'err');
      await sayT(d.t, d.audio);
    };
    const micBtn = h('button', { class: 'btn primary', onclick: async () => {
      micBtn.replaceChildren(icon('mic'), rm(' Chwila…', ' Espera…')); micBtn.classList.add('listening');
      const r = await sayAndCheck(C.tgt, [d.t, ...(d.accept_t || [])], { onReady: () => micBtn.replaceChildren(icon('mic'), rm(' Mów teraz', ' Fale agora')) });
      micBtn.replaceChildren(icon('mic'), rm(' Powiedz', ' Falar')); micBtn.classList.remove('listening');
      result.textContent = r.message; result.className = 'drill-result ' + (r.ok ? 'ok' : 'bad');
      if (r.heard || r.ok) await reveal(r.ok);
    } }, icon('mic'), rm(' Powiedz', ' Falar'));
    box.append(h('div', { class: 'card-box drill-card' },
      h('div', { class: 'muted' }, `${i + 1} / ${items.length} — ` + rm('powiedz po portugalsku:', 'fale em polonês:')),
      h('div', { class: 'drill-pl', lang: C.nat }, d.n, d.en ? h('span', { class: 'fc-en' }, ' · ' + d.en) : null),
      answer, result,
      h('div', { class: 'row-btns' },
        sttSupported() ? micBtn : null,
        h('button', { class: 'btn', onclick: () => reveal(null) }, icon('eye'), rm(' Pokaż', ' Mostrar')),
        h('button', { class: 'btn teal', onclick: () => { stopSpeaking(); stopAudio(); i++; render(); } }, rm('Dalej →', 'Próximo →')))));
    await sayN(d.n);
  }
  render();
  return () => { alive = false; stopSpeaking(); stopAudio(); };
}

export async function playLines(lines: { t: string; audio: string; speaker: string }[], onLine: (i: number) => void, alive: () => boolean, gapMs = 500) {
  for (let i = 0; i < lines.length && alive(); i++) {
    onLine(i);
    if (!(await sayT(lines[i].t, lines[i].audio, { pitch: lines[i].speaker === 'A' ? 1 : 1.12 }))) break; // stuknięto inny głośnik
    await sleep(gapMs);
  }
  onLine(-1);
}
