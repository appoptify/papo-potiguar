/** Ikony kreskowe (SVG) w stylu Cordel — zamiast emoji. Treść stała, bez danych użytkownika. */
const P: Record<string, string> = {
  speaker: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  stop: '<path d="M6 6h12v12H6z"/>',
  lock: '<rect x="5" y="11" width="14" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  slow: '<path d="M2 19h17a3 3 0 0 0 3-3v-2"/><circle cx="10" cy="13" r="6"/><path d="M10 13a2.5 2.5 0 1 1 2.5-2.5"/><path d="M19 14l-1-5M22 14l1-5"/>',
  car: '<path d="M3 13l2-6h14l2 6v4H3z"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
};
export function icon(name: keyof typeof P | string): HTMLSpanElement {
  const s = document.createElement('span');
  s.className = 'ico';
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter">${P[name] ?? ''}</svg>`;
  return s;
}
