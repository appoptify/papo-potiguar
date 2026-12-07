/** Screen Wake Lock z automatycznym ponowieniem po powrocie do apki. */
interface Sentinel { released: boolean; release(): Promise<void>; addEventListener(t: 'release', f: () => void): void }
let sentinel: Sentinel | null = null;
let wanted = false;

async function acquire(): Promise<boolean> {
  try {
    const wl = (navigator as unknown as { wakeLock?: { request(t: 'screen'): Promise<Sentinel> } }).wakeLock;
    if (!wl) return false;
    sentinel = await wl.request('screen');
    return true;
  } catch { return false; }
}

const onVisible = () => { if (wanted && document.visibilityState === 'visible' && (!sentinel || sentinel.released)) acquire(); };

// Zapas: niewidoczne, wyciszone wideo w pętli (starsze iOS / gdy API zawiedzie).
let video: HTMLVideoElement | null = null;
async function videoFallback(): Promise<boolean> {
  try {
    if (!video) {
      video = document.createElement('video');
      video.setAttribute('playsinline', ''); video.setAttribute('muted', ''); video.muted = true; video.loop = true;
      video.src = import.meta.env.BASE_URL + 'sounds/keepawake.mp4';
      Object.assign(video.style, { position: 'fixed', width: '1px', height: '1px', opacity: '0.01', pointerEvents: 'none', bottom: '0', left: '0' });
      document.body.appendChild(video);
    }
    await video.play();
    return true;
  } catch { return false; }
}

/** Wywołuj w obsłudze stuknięcia. Zwraca true, gdy ekran powinien nie gasnąć. */
export async function keepAwake(): Promise<boolean> {
  wanted = true;
  document.addEventListener('visibilitychange', onVisible);
  if (await acquire()) return true;
  return videoFallback();
}

export async function releaseAwake() {
  wanted = false;
  document.removeEventListener('visibilitychange', onVisible);
  try { await sentinel?.release(); } catch { /* */ }
  sentinel = null;
  if (video) { video.pause(); video.remove(); video = null; }
}

export const isAwake = () => (!!sentinel && !sentinel.released) || (!!video && !video.paused);
