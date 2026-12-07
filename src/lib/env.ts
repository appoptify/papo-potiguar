/** Informacje o środowisku (iOS, tryb ekranu głównego, wsparcie API). */
export const isStandalone = (): boolean =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true ||
  matchMedia('(display-mode: standalone)').matches;

export const isIOS = (): boolean =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function iosVersion(): string | null {
  const m = navigator.userAgent.match(/OS (\d+)_(\d+)(?:_(\d+))?/);
  return m ? `${m[1]}.${m[2]}${m[3] ? '.' + m[3] : ''}` : null;
}

export const hasRecognition = (): boolean => 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
export const hasSynthesis = (): boolean => 'speechSynthesis' in window;
export const hasWakeLock = (): boolean => 'wakeLock' in navigator;

/** Tryb pracy jako klucz do zapamiętywania wyników testów rozpoznawania. */
export const modeKey = (): 'standalone' | 'browser' => (isStandalone() ? 'standalone' : 'browser');

export const appUrl = (): string => location.origin + import.meta.env.BASE_URL;

/** Link otwierający adres w Safari z aplikacji ekranu głównego (iOS 17+). */
export const safariUrl = (hash = ''): string => 'x-safari-' + appUrl() + hash;
