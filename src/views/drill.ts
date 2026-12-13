/** Dryl wzorca (FSI/DLI): podpowiedź PL → powiedz zdanie PT → poprawna wersja. */
import { h, clear, sleep } from '../lib/dom';
import { icon } from '../lib/icons';
import type { DrillItem, Lesson } from '../lib/types';
import { sayPt, sayPl } from '../lib/voice';
import { sayAndCheck } from '../lib/speech-check';
import { sttSupported } from '../lib/stt';
import { stopSpeaking } from '../lib/tts';
import { playSound } from '../lib/audio';

export function mountDrill(host: HTMLElement, lesson: Lesson, onDone: () => void): () => void {
  const items: DrillItem[] = lesson.drill;
  let i = 0;
  let alive = true;
  const box = h('div', { class: 'drill' });
  host.append(h('div', { class: 'card-box drill-head' },
    h('div', { class: 'muted' }, 'Wzorzec'),
    h('div', { class: 'pattern', lang: 'pt-BR' }, lesson.pattern, ' ', h('button', { class: 'icon-btn small', 'aria-label': 'Odtwórz wzorzec', onclick: () => sayPt(lesson.pattern) }, icon('speaker'))),
    lesson.pattern_pl ? h('div', { class: 'hint' }, lesson.pattern_pl) : null), box);

  async function render() {
    clear(box);
    if (!alive) return;
    if (i >= items.length) {
      box.append(h('div', { class: 'card-box center' }, h('h2', null, 'Dryl zrobiony! Arretado!'), h('button', { class: 'btn primary big', onclick: onDone }, 'Dalej →')));
      return;
    }
    const d = items[i];
    const result = h('div', { class: 'drill-result', 'aria-live': 'polite' });
    const answer = h('div', { class: 'drill-answer hidden', lang: 'pt-BR' },
      h('div', { class: 'drill-pt' }, d.pt, ' ', h('button', { class: 'icon-btn small', 'aria-label': 'Odtwórz', onclick: () => sayPt(d.pt, d.audio) }, icon('speaker'))));
    const reveal = async (ok: boolean | null) => {
      answer.classList.remove('hidden');
      if (ok !== null) playSound(ok ? 'ok' : 'err');
      await sayPt(d.pt, d.audio);
    };
    const micBtn = h('button', { class: 'btn primary', onclick: async () => {
      micBtn.replaceChildren(icon('mic'), ' Chwila…'); micBtn.classList.add('listening');
      const r = await sayAndCheck('pt-BR', [d.pt, ...(d.accept_pt || [])], { onReady: () => micBtn.replaceChildren(icon('mic'), ' Mów teraz') });
      micBtn.replaceChildren(icon('mic'), ' Powiedz'); micBtn.classList.remove('listening');
      result.textContent = r.message; result.className = 'drill-result ' + (r.ok ? 'ok' : 'bad');
      if (r.heard || r.ok) await reveal(r.ok);
    } }, icon('mic'), ' Powiedz');
    box.append(h('div', { class: 'card-box drill-card' },
      h('div', { class: 'muted' }, `${i + 1} / ${items.length} — powiedz po portugalsku:`),
      h('div', { class: 'drill-pl' }, d.pl, d.en ? h('span', { class: 'fc-en' }, ' · ' + d.en) : null),
      answer, result,
      h('div', { class: 'row-btns' },
        sttSupported() ? micBtn : null,
        h('button', { class: 'btn', onclick: () => reveal(null) }, icon('eye'), ' Pokaż'),
        h('button', { class: 'btn teal', onclick: () => { stopSpeaking(); i++; render(); } }, 'Dalej →'))));
    await sayPl(d.pl);
  }
  render();
  return () => { alive = false; stopSpeaking(); };
}

export async function playLines(lines: { pt: string; audio: string; speaker: string }[], onLine: (i: number) => void, alive: () => boolean, gapMs = 500) {
  for (let i = 0; i < lines.length && alive(); i++) {
    onLine(i);
    await sayPt(lines[i].pt, lines[i].audio, { pitch: lines[i].speaker === 'A' ? 1 : 1.12 });
    await sleep(gapMs);
  }
  onLine(-1);
}
