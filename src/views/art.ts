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
