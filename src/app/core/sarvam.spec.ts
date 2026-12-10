import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AiProvider, AiService, MockAiProvider, buildAnalysisPrompt, extractJson } from './ai.service';
import { SettingsStore } from './settings.service';
import { NotificationService } from './notification.service';
import { SmartTtsProvider, TtsProvider, TtsService } from './tts.service';
import { sttRoute, ttsRoute } from './sarvam';
import { LIVE_SCENARIOS } from '../data/live-scenarios';

const reply = (content: string) =>
  new Response(JSON.stringify({ object: 'chat.completion', choices: [{ message: { role: 'assistant', content } }] }), { status: 200 });

describe('Sarvam LLM provider', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [{ provide: AiProvider, useClass: MockAiProvider }] });
    TestBed.inject(SettingsStore).patch({ llmProvider: 'sarvam' });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('adds the verified business\'s preloaded instructions to the prompt', () => {
    const [system, user] = buildAnalysisPrompt(LIVE_SCENARIOS.find((s) => s.trust === 'verified')!);
    expect(system.content).toContain('Preloaded instructions from the verified business');
    expect(system.content).toContain('City Bank never asks for OTP');
    expect(user.content).toContain('CALLER: Good afternoon, this is Karthik from City Bank');

    const [unverified] = buildAnalysisPrompt(LIVE_SCENARIOS.find((s) => s.trust === 'unverified')!);
    expect(unverified.content).toContain('NOT a verified business');
  });

  it('parses JSON replies, ignoring <think> blocks and code fences', () => {
    expect(extractJson<{ a: number }>('<think>{"no": 1}</think>\n```json\n{"a": 2}\n```')).toEqual({ a: 2 });
  });

  it('analyses a call through /api/chat and keeps the scenario values for missing fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      reply('<think>hmm</think>{"summary":"EMI of ₹48,250 due on the 5th.","sentiment":"neutral","sentimentScore":0.1,"keyPoints":["EMI due"],"policyViolation":false}'),
    );
    vi.stubGlobal('fetch', fetchMock);
    const ai = TestBed.inject(AiService);
    expect(ai.providerName).toContain('Sarvam');
    const s = LIVE_SCENARIOS[0];
    const r = await ai.analyze(s);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/chat');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).messages[0].role).toBe('system');
    expect(r.summary).toBe('EMI of ₹48,250 due on the 5th.');
    expect(r.insights.keyPoints).toEqual(['EMI due']);
    expect(r.insights.topics).toEqual(s.insights.topics);
  });

  it('falls back to the demo model with a warning when the proxy is down', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const toast = vi.spyOn(TestBed.inject(NotificationService), 'show');
    const p = TestBed.inject(AiService).analyze(LIVE_SCENARIOS[0]);
    await vi.advanceTimersByTimeAsync(1000);
    const r = await p;
    vi.useRealTimers();
    expect(r.summary).toBe(LIVE_SCENARIOS[0].summary);
    expect(toast.mock.calls[0][0].title).toMatch(/Sarvam LLM unavailable/);
  });

  it('answers assistant questions with call ids checked against the history', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply('{"intro":"Two calls:","bullets":[{"text":"Scam","callId":"c1011"},{"text":"Made up","callId":"nope"}]}')));
    const r = await TestBed.inject(AiService).ask('Any scams?');
    expect(r.intro).toBe('Two calls:');
    expect(r.bullets.map((b) => b.callId)).toEqual(['c1011', undefined]);
  });
});

describe('Speech routing (Sarvam has no Bahasa)', () => {
  it('routes speech-to-text and text-to-speech per language', () => {
    expect(sttRoute('English', 'sarvam')).toContain('Sarvam Saaras');
    expect(sttRoute('Bahasa', 'sarvam')).toContain('Google');
    expect(ttsRoute('English', 'sarvam')).toBe('Sarvam Bulbul');
    expect(ttsRoute('Bahasa', 'sarvam')).toBe('Browser voice');
    expect(ttsRoute('English', 'browser')).toBe('Browser voice');
  });
});

describe('SmartTtsProvider', () => {
  let spoken: { text: string; lang: string; onend?: () => void }[];
  let played: string[];
  let createUrl: typeof URL.createObjectURL;
  let revokeUrl: typeof URL.revokeObjectURL;

  beforeEach(() => {
    localStorage.clear();
    spoken = [];
    played = [];
    const voices = [
      { voiceURI: 'en', name: 'English', lang: 'en-IN', localService: true },
      { voiceURI: 'id', name: 'Bahasa Indonesia', lang: 'id-ID', localService: true },
    ];
    vi.stubGlobal('speechSynthesis', {
      getVoices: () => voices,
      speak: (u: { text: string; lang: string; onend?: () => void }) => {
        spoken.push(u);
        queueMicrotask(() => u.onend?.());
      },
      cancel: vi.fn(),
      addEventListener: vi.fn(),
    });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        lang = '';
        rate = 1;
        voice = null;
        onend?: () => void;
        constructor(public text: string) {}
      },
    );
    vi.stubGlobal(
      'Audio',
      class {
        onended?: () => void;
        onpause?: () => void;
        onerror?: () => void;
        constructor(public src: string) {}
        play() {
          played.push(this.src);
          queueMicrotask(() => this.onended?.());
          return Promise.resolve();
        }
        pause() {}
      },
    );
    createUrl = URL.createObjectURL;
    revokeUrl = URL.revokeObjectURL;
    URL.createObjectURL = () => 'blob:audio';
    URL.revokeObjectURL = () => {};
    TestBed.configureTestingModule({ providers: [{ provide: TtsProvider, useClass: SmartTtsProvider }] });
    TestBed.inject(SettingsStore).patch({ ttsProvider: 'sarvam' });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    URL.createObjectURL = createUrl;
    URL.revokeObjectURL = revokeUrl;
  });

  it('uses Sarvam Bulbul for English (with the business speaker) and the browser voice for Bahasa', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(new Blob(['mp3']), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const tts = TestBed.inject(TtsService);
    await tts.speak('a', [
      { text: 'Verified call from City Bank.', lang: 'en-IN', speaker: 'ritu' },
      { text: 'Halo', lang: 'id-ID' },
    ]);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ text: 'Verified call from City Bank.', lang: 'en-IN', speaker: 'ritu' });
    expect(fetchMock).toHaveBeenCalledTimes(1); // Bahasa never goes to Sarvam
    expect(played).toEqual(['blob:audio']);
    expect(spoken.map((u) => [u.text, u.lang])).toEqual([['Halo', 'id-ID']]);
  });

  it('falls back to the browser voice when the proxy fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('down', { status: 502 })));
    const toast = vi.spyOn(TestBed.inject(NotificationService), 'show');
    await TestBed.inject(TtsService).speak('a', [{ text: 'Hello', lang: 'en-IN' }]);
    expect(spoken.map((u) => u.text)).toEqual(['Hello']);
    expect(toast.mock.calls[0][0].title).toBe('Sarvam voice unavailable');
  });
});
