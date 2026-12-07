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

export async function keepAwake(): Promise<boolean> {
  wanted = true;
  document.addEventListener('visibilitychange', onVisible);
  return acquire();
}

export async function releaseAwake() {
  wanted = false;
  document.removeEventListener('visibilitychange', onVisible);
  try { await sentinel?.release(); } catch { /* */ }
  sentinel = null;
}

export const isAwake = () => !!sentinel && !sentinel.released;
