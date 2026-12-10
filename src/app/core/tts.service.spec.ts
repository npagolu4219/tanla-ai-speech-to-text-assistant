import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { BrowserTtsProvider, TtsProvider, TtsService, chunkText } from './tts.service';
import { NotificationService } from './notification.service';
import { SettingsStore } from './settings.service';

class FakeUtterance {
  lang = '';
  rate = 1;
  voice: unknown = null;
  onend?: () => void;
  onerror?: (e: { error: string }) => void;
  constructor(public text: string) {}
}

const EN = { voiceURI: 'en-in', name: 'English (India)', lang: 'en-IN', localService: true };
const ID = { voiceURI: 'id-id', name: 'Bahasa Indonesia', lang: 'id-ID', localService: true };
let voices = [EN, ID];

describe('TtsService (browser voices)', () => {
  let spoken: FakeUtterance[];
  let synth: { getVoices: () => typeof voices; speak: (u: FakeUtterance) => void; cancel: ReturnType<typeof vi.fn>; addEventListener: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    localStorage.clear();
    voices = [EN, ID];
    spoken = [];
    synth = {
      getVoices: () => voices,
      speak: (u) => {
        spoken.push(u);
        queueMicrotask(() => u.onend?.());
      },
      cancel: vi.fn(),
      addEventListener: vi.fn(),
    };
    vi.stubGlobal('speechSynthesis', synth);
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    TestBed.configureTestingModule({ providers: [{ provide: TtsProvider, useClass: BrowserTtsProvider }] });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('speaks in the requested language with the matching voice and rate', async () => {
    TestBed.inject(SettingsStore).patch({ ttsRate: 1.25 });
    const tts = TestBed.inject(TtsService);
    expect(tts.voicesFor('id-ID').map((v) => v.id)).toEqual(['id-id']);

    const ok = await tts.speak('x', [{ text: 'Selamat pagi, apa kabar?', lang: 'id-ID' }]);
    expect(ok).toBe(true);
    expect(spoken).toHaveLength(1);
    expect(spoken[0].lang).toBe('id-ID');
    expect(spoken[0].rate).toBe(1.25);
    expect((spoken[0].voice as { voiceURI: string }).voiceURI).toBe('id-id');
    expect(tts.speakingId()).toBeNull();
  });

  it('reads the English translation when no Bahasa voice is installed', async () => {
    voices = [EN];
    const tts = TestBed.inject(TtsService);
    const toast = vi.spyOn(TestBed.inject(NotificationService), 'show');
    await tts.speak('x', [{ text: 'Selamat pagi', lang: 'id-ID', fallback: 'Good morning' }]);
    expect(spoken.map((u) => [u.text, u.lang])).toEqual([['Good morning', 'en-IN']]);
    expect(toast.mock.calls[0][0].title).toContain('Bahasa');
  });

  it('skips text it cannot speak and reports it', async () => {
    voices = [EN];
    const tts = TestBed.inject(TtsService);
    const ok = await tts.speak('x', [{ text: 'Selamat pagi', lang: 'id-ID' }]);
    expect(ok).toBe(false);
    expect(spoken).toHaveLength(0);
  });

  it('strips emoji and arrows before speaking', async () => {
    const tts = TestBed.inject(TtsService);
    await tts.speak('x', [{ text: 'All done 🎉 +91 98 → Nimbus Realty', lang: 'en-IN' }]);
    expect(spoken[0].text).toBe('All done +91 98, identified as Nimbus Realty');
  });

  it('toggle starts and stops playback', () => {
    synth.speak = (u) => spoken.push(u); // never finishes on its own
    const tts = TestBed.inject(TtsService);
    tts.toggle('summary', [{ text: 'Hello there.', lang: 'en-IN' }]);
    expect(tts.isSpeaking('summary')).toBe(true);
    tts.toggle('summary', []);
    expect(tts.isSpeaking('summary')).toBe(false);
    expect(synth.cancel).toHaveBeenCalled();
  });

  it('does nothing when read-aloud is turned off', async () => {
    TestBed.inject(SettingsStore).patch({ ttsEnabled: false });
    const tts = TestBed.inject(TtsService);
    expect(tts.enabled()).toBe(false);
    expect(await tts.speak('x', [{ text: 'Hi', lang: 'en-IN' }], { quiet: true })).toBe(false);
    expect(spoken).toHaveLength(0);
  });
});

describe('TtsService without speech support', () => {
  it('reports unavailable instead of throwing', async () => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [{ provide: TtsProvider, useClass: BrowserTtsProvider }] });
    const tts = TestBed.inject(TtsService);
    expect(tts.available).toBe(false);
    expect(tts.enabled()).toBe(false);
    expect(await tts.speak('x', [{ text: 'Hi', lang: 'en-IN' }], { quiet: true })).toBe(false);
  });
});

describe('chunkText', () => {
  it('splits long text at sentence boundaries', () => {
    const s = 'First sentence here. '.repeat(12) + 'Selamat pagi. Paket Anda sudah tiba!';
    const parts = chunkText(s, 100);
    expect(parts.length).toBeGreaterThan(2);
    expect(parts.every((p) => p.length <= 100)).toBe(true);
    expect(parts.at(-1)).toContain('Paket Anda sudah tiba!');
  });
});
