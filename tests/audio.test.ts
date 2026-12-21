import { beforeEach, describe, expect, it, vi } from 'vitest';

class FakeAudio {
  static last: FakeAudio;
  src = ''; preload = ''; volume = 1; paused = true; currentTime = 0;
  onended: (() => void) | null = null; onerror: (() => void) | null = null;
  constructor() { FakeAudio.last = this; }
  setAttribute() { /* */ }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}

describe('playFile', () => {
  beforeEach(() => { vi.resetModules(); vi.stubGlobal('Audio', FakeAudio); });

  it('stopAudio przerywa od razu, bez wyniku „failed” (głos zastępczy by się odezwał)', async () => {
    const { playFile, stopAudio } = await import('../src/lib/audio');
    const p = playFile('a.mp3');
    stopAudio();
    expect(await p).toBe('stopped');
  });

  it('następne nagranie przerywa poprzednie i samo kończy się normalnie', async () => {
    const { playFile } = await import('../src/lib/audio');
    const a = playFile('a.mp3'), b = playFile('b.mp3');
    expect(await a).toBe('stopped');
    FakeAudio.last.onended!();
    expect(await b).toBe('ended');
  });

  it('błąd pliku daje „failed”', async () => {
    const { playFile } = await import('../src/lib/audio');
    const p = playFile('brak.mp3');
    FakeAudio.last.onerror!();
    expect(await p).toBe('failed');
  });
});
