/** Lekkie, własne ilustracje SVG (słońce, wydma, fale, Morro do Careca). */
export function sunWaves(): SVGSVGElement {
  const wrap = document.createElement('div');
  wrap.innerHTML = `<svg class="art" viewBox="0 0 400 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <circle cx="320" cy="48" r="30" fill="#FFDF00"/>
    <path d="M150 112 Q 200 40 250 70 Q 275 85 300 112 Z" fill="#E8D3A2"/>
    <path d="M168 82 Q 200 52 232 70" stroke="#2E8B57" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M0 105 Q 60 80 130 100 T 260 98 T 400 95 V140 H0Z" fill="#F4E4C1"/>
    <path d="M0 118 Q 50 108 100 118 T 200 118 T 300 118 T 400 118 V140 H0Z" fill="#00A6A6"/>
    <path d="M0 128 Q 50 120 100 128 T 200 128 T 300 128 T 400 128 V140 H0Z" fill="#002776"/>
  </svg>`;
  return wrap.firstElementChild as SVGSVGElement;
}

/** Logo kursu Mariny „Cebula Talk”: cebula w tym samym drzeworytowym stylu co słońce. */
export function cordelOnion(): HTMLElement {
  const wrap = document.createElement('span');
  wrap.className = 'cordel-sun';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `<svg viewBox="0 0 80 80" width="72" height="72"><g fill="currentColor"><path d="M40 15C45 25 63 31 63 49C63 62 53 70 40 70C27 70 17 62 17 49C17 31 35 25 40 15Z"/><path d="M39 17C37 10 33 6 27 3C31 9 34 13 36 18ZM41 17C43 9 48 5 54 3C49 8 46 13 44 18Z"/><path d="M34 69l-4 7M40 70v8M46 69l4 7" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/></g><path class="onion-line" d="M40 22C36 32 27 38 27 50C27 59 32 65 38 67M40 22C44 32 53 38 53 50C53 59 48 65 42 67M40 26V66" fill="none" stroke-width="2.6" stroke-linecap="round"/></svg>`;
  return wrap;
}

/** Słońce w stylu drzeworytu (Cordel) — trójkątne promienie. */
export function cordelSun(): HTMLElement {
  const wrap = document.createElement('span');
  wrap.className = 'cordel-sun';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `<svg viewBox="0 0 80 80" width="72" height="72"><g fill="currentColor"><circle cx="40" cy="40" r="16"/><path d="M40 4l5 16h-10zM40 76l-5-16h10zM4 40l16-5v10zM76 40l-16 5v-10zM14.5 14.5l14.8 7.9-7 7zM65.5 65.5l-14.8-7.9 7-7zM14.5 65.5l7.9-14.8 7 7zM65.5 14.5l-7.9 14.8-7-7z"/></g><circle cx="40" cy="40" r="9" class="sun-hole"/></svg>`;
  return wrap;
}
