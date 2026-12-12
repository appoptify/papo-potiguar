/** Pobranie wszystkich nagrań do pamięci offline (cache service workera). */
import { loadWords, loadLessons, loadPhrases } from './data';
import { assetUrl } from './audio';

const AUDIO_CACHE = 'papo-audio-v1';

export async function allAudioPaths(): Promise<string[]> {
  const [w, l, p] = await Promise.all([loadWords(), loadLessons(), loadPhrases()]);
  return [
    ...w.flatMap((x) => [x.audio, x.ex_audio, x.slow_audio, x.ex_slow_audio].filter((a): a is string => !!a)),
    ...l.flatMap((x) => [...x.lines.map((y) => y.audio), ...x.drill.map((y) => y.audio)]),
    ...p.map((x) => x.audio),
  ];
}

/** Pobiera brakujące pliki (max 4 naraz, każdy plik max 2 próby). */
export async function downloadAll(onProgress: (done: number, total: number, failed: number) => void, signal?: AbortSignal): Promise<{ done: number; failed: number }> {
  const cache = await caches.open(AUDIO_CACHE);
  const paths = await allAudioPaths();
  let i = 0, done = 0, failed = 0;
  const worker = async () => {
    while (i < paths.length && !signal?.aborted) {
      const url = assetUrl(paths[i++]);
      if (await cache.match(url)) { done++; onProgress(done, paths.length, failed); continue; }
      let ok = false;
      for (let attempt = 0; attempt < 2 && !ok; attempt++) {
        try { const r = await fetch(url); if (r.ok) { await cache.put(url, r); ok = true; } else break; } catch { /* ponów raz */ }
      }
      if (ok) done++; else failed++;
      onProgress(done, paths.length, failed);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return { done, failed };
}
