import { Injectable, InjectionToken, Signal, computed, inject, signal } from '@angular/core';
import { Language } from './models';
import { SettingsStore } from './settings.service';
import { NotificationService } from './notification.service';
import { sarvamSpeaks } from './sarvam';

/** BCP-47 tags used for speech in each supported call language. */
export const LANG_TAGS: Record<Language, string> = {
  English: 'en-IN',
  Bahasa: 'id-ID',
};

/** Short line per language, used by the "Test voice" buttons in Settings. */
export const SAMPLE_TEXT: Record<Language, string> = {
  English: 'Hello! This is how your call summaries will sound.',
  Bahasa: 'Halo! Beginilah ringkasan panggilan Anda akan terdengar.',
};

/** Recording disclosure played to the caller when "Announce recording" is on. */
export const DISCLOSURE: Record<Language, string> = {
  English: 'This call may be recorded and transcribed by an AI assistant.',
  Bahasa: 'Panggilan ini dapat direkam dan ditranskripsikan oleh asisten AI.',
};

export interface SpeechSegment {
  text: string;
  /** BCP-47 tag: en-IN or id-ID */
  lang: string;
  /** English text to read instead when no voice exists for `lang` (e.g. the transcript translation). */
  fallback?: string;
  /** Cloud voice name (e.g. a Sarvam Bulbul speaker such as "ritu"); browser voices ignore it. */
  speaker?: string;
}

export interface TtsVoice {
  id: string;
  name: string;
  lang: string;
  local: boolean;
}

export interface SpeakOptions {
  /** 0.5 – 2, 1 = normal */
  rate: number;
  /** Preferred browser voice id for this language; the provider picks one when empty. */
  voice?: string;
  /** Cloud voice name, used by backend providers. */
  speaker?: string;
}

/**
 * Contract for text-to-speech.
 *
 * - `BrowserTtsProvider`: the browser's built-in voices. Free, offline-capable, no keys.
 *   Voice availability depends on the OS / browser (check that an Indonesian voice is installed).
 * - `BackendTtsProvider`: your server calls a cloud TTS (Azure Neural TTS, Google Cloud TTS,
 *   Bhashini, ElevenLabs …) and streams back audio. Keeps API keys off the client.
 */
export abstract class TtsProvider {
  abstract readonly name: string;
  abstract readonly available: boolean;
  abstract readonly voices: Signal<TtsVoice[]>;
  abstract canSpeak(lang: string): boolean;
  /** Resolves when the text has finished playing or was stopped. */
  abstract speak(text: string, lang: string, opts: SpeakOptions): Promise<void>;
  abstract stop(): void;
}

const norm = (l: string) => l.replace('_', '-').toLowerCase();
const base = (l: string) => norm(l).split('-')[0];

/** Split text at sentence ends so long passages don't hit browser utterance limits (~15 s in Chrome). */
export function chunkText(text: string, max = 180): string[] {
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
  const out: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if (cur && (cur + s).length > max) {
      out.push(cur.trim());
      cur = '';
    }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Web Speech API (window.speechSynthesis). */
@Injectable()
export class BrowserTtsProvider extends TtsProvider {
  readonly name = 'Browser voices (Web Speech API)';
  private synth = (globalThis as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
  readonly available = !!this.synth && typeof SpeechSynthesisUtterance !== 'undefined';
  readonly voices = signal<TtsVoice[]>([]);
  private gen = 0;

  constructor() {
    super();
    if (!this.available) return;
    const load = () =>
      this.voices.set(
        this.synth!.getVoices().map((v) => ({ id: v.voiceURI, name: v.name, lang: v.lang.replace('_', '-'), local: v.localService })),
      );
    load();
    // Chrome loads voices asynchronously.
    this.synth!.addEventListener?.('voiceschanged', load);
  }

  canSpeak(lang: string): boolean {
    if (!this.available) return false;
    // No voice list yet (some browsers report none): let the browser use its default for English.
    if (!this.synth!.getVoices().length) return base(lang) === 'en';
    return !!this.pick(lang);
  }

  private pick(lang: string, id?: string): SpeechSynthesisVoice | undefined {
    const all = this.synth?.getVoices() ?? [];
    if (id) {
      const v = all.find((x) => x.voiceURI === id);
      if (v && base(v.lang) === base(lang)) return v;
    }
    return all.find((v) => norm(v.lang) === norm(lang)) ?? all.find((v) => base(v.lang) === base(lang));
  }

  async speak(text: string, lang: string, opts: SpeakOptions): Promise<void> {
    if (!this.available) throw new Error('Speech synthesis is not supported in this browser');
    const gen = this.gen;
    for (const chunk of chunkText(text)) {
      if (gen !== this.gen) return;
      await new Promise<void>((resolve, reject) => {
        const u = new SpeechSynthesisUtterance(chunk);
        u.lang = lang;
        u.rate = opts.rate;
        const v = this.pick(lang, opts.voice);
        if (v) u.voice = v;
        u.onend = () => resolve();
        u.onerror = (e) => (e.error === 'interrupted' || e.error === 'canceled' ? resolve() : reject(new Error(e.error)));
        this.synth!.speak(u);
      });
    }
  }

  stop(): void {
    this.gen++;
    this.synth?.cancel();
  }
}

/** Endpoint for BackendTtsProvider. Override in app.config.ts if your API lives elsewhere. */
export const TTS_ENDPOINT = new InjectionToken<string>('TTS_ENDPOINT', { factory: () => '/api/tts' });

/**
 * Production provider: POST { text, lang, voice, rate } to your backend, which calls
 * Sarvam Bulbul (English), Google Cloud TTS or Azure Neural TTS (Bahasa, e.g. id-ID-GadisNeural)
 * and returns audio (audio/mpeg or audio/wav). Register it in app.config.ts:
 *   { provide: TtsProvider, useClass: BackendTtsProvider }
 */
@Injectable()
export class BackendTtsProvider extends TtsProvider {
  readonly name = 'Cloud TTS (via backend)';
  readonly available = typeof Audio !== 'undefined' && typeof fetch !== 'undefined';
  /** Fill from e.g. GET /api/tts/voices if you want users to pick cloud voices. */
  readonly voices = signal<TtsVoice[]>([]);
  private endpoint = inject(TTS_ENDPOINT);
  private audio?: HTMLAudioElement;
  private ctrl?: AbortController;

  canSpeak(): boolean {
    return this.available; // the backend decides; it answers 415 for languages it has no voice for
  }

  async speak(text: string, lang: string, opts: SpeakOptions): Promise<void> {
    const ctrl = (this.ctrl = new AbortController());
    const res = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang, speaker: opts.speaker, rate: opts.rate }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`TTS request failed (${res.status})`);
    const url = URL.createObjectURL(await res.blob());
    try {
      await new Promise<void>((resolve, reject) => {
        const a = (this.audio = new Audio(url));
        a.onended = () => resolve();
        a.onpause = () => resolve();
        a.onerror = () => reject(new Error('Audio playback failed'));
        a.play().catch(reject);
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  stop(): void {
    this.ctrl?.abort();
    this.audio?.pause();
    this.audio = undefined;
  }
}

/**
 * Default provider: Sarvam Bulbul (through the backend proxy) when "Voice engine" is Sarvam and
 * the language is one Bulbul speaks; the browser's own voice otherwise (e.g. Bahasa) or when
 * the proxy is unreachable.
 */
@Injectable()
export class SmartTtsProvider extends TtsProvider {
  private settings = inject(SettingsStore);
  private notify = inject(NotificationService);
  readonly browser = new BrowserTtsProvider();
  readonly backend = new BackendTtsProvider();
  readonly available = this.browser.available || this.backend.available;
  readonly voices = this.browser.voices;
  /** After a proxy failure, use browser voices for a minute instead of failing every sentence. */
  private backendDownUntil = 0;

  get name() {
    return this.settings.settings().ttsProvider === 'sarvam' ? 'Sarvam Bulbul (browser voice for other languages)' : this.browser.name;
  }

  private useBackend(lang: string): boolean {
    return this.settings.settings().ttsProvider === 'sarvam' && sarvamSpeaks(lang) && Date.now() > this.backendDownUntil;
  }

  canSpeak(lang: string): boolean {
    return this.useBackend(lang) || this.browser.canSpeak(lang);
  }

  async speak(text: string, lang: string, opts: SpeakOptions): Promise<void> {
    if (this.useBackend(lang)) {
      try {
        return await this.backend.speak(text, lang, opts);
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return;
        this.backendDownUntil = Date.now() + 60_000;
        this.notify.show({ title: 'Sarvam voice unavailable', body: `${(e as Error)?.message ?? e}. Using the browser voice. Is the proxy running (npm run server)?`, kind: 'warning' }, 7000);
        if (!this.browser.canSpeak(lang)) throw e;
      }
    }
    return this.browser.speak(text, lang, opts);
  }

  stop(): void {
    this.backend.stop();
    this.browser.stop();
  }
}

/** Strip characters that voices read out literally (emoji, arrows, bullets). */
function clean(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s*→\s*/g, ', identified as ')
    .replace(/[•·|]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** What the UI talks to. Tracks which item is playing so buttons can show play / stop. */
@Injectable({ providedIn: 'root' })
export class TtsService {
  private provider = inject(TtsProvider);
  private settings = inject(SettingsStore);
  private notify = inject(NotificationService);
  private run = 0;

  get providerName() {
    return this.provider.name;
  }
  readonly available = this.provider.available;
  readonly voices = this.provider.voices;
  readonly speakingId = signal<string | null>(null);
  readonly enabled = computed(() => this.available && this.settings.settings().ttsEnabled);

  canSpeak(lang: string): boolean {
    return this.provider.canSpeak(lang);
  }

  voicesFor(lang: string): TtsVoice[] {
    return this.voices().filter((v) => base(v.lang) === base(lang));
  }

  isSpeaking(id: string): boolean {
    return this.speakingId() === id;
  }

  toggle(id: string, segments: SpeechSegment[]): void {
    if (this.isSpeaking(id)) this.stop();
    else void this.speak(id, segments);
  }

  /**
   * Speak segments in order. Returns true when everything was spoken.
   * `quiet` suppresses toasts (used for automatic playback).
   */
  async speak(id: string, segments: SpeechSegment[], { quiet = false } = {}): Promise<boolean> {
    const st = this.settings.settings();
    if (!this.available) {
      if (!quiet) this.notify.show({ title: 'Read-aloud unavailable', body: 'This browser does not support speech synthesis.', kind: 'warning' });
      return false;
    }
    if (!st.ttsEnabled) {
      if (!quiet) this.notify.show({ title: 'Read-aloud is off', body: 'Turn it on in Settings → Read aloud.', kind: 'info' });
      return false;
    }
    this.stop();
    const run = ++this.run;
    this.speakingId.set(id);
    const fellBack = new Set<string>();
    const missing = new Set<string>();
    try {
      for (const seg of segments) {
        if (run !== this.run) return false;
        let { text, lang } = seg;
        if (!this.provider.canSpeak(lang)) {
          if (seg.fallback && this.provider.canSpeak(LANG_TAGS.English)) {
            fellBack.add(lang);
            text = seg.fallback;
            lang = LANG_TAGS.English;
          } else {
            missing.add(lang);
            continue;
          }
        }
        text = clean(text);
        if (text) await this.provider.speak(text, lang, { rate: st.ttsRate, voice: st.ttsVoices[lang], speaker: seg.speaker });
      }
      if (!quiet && run === this.run) {
        if (fellBack.size)
          this.notify.show({ title: `No ${this.langNames(fellBack)} voice installed`, body: 'Read the English translation instead. Install a voice in your OS settings or use a cloud TTS provider.', kind: 'info' }, 6000);
        if (missing.size)
          this.notify.show({ title: `No ${this.langNames(missing)} voice installed`, body: 'Some text was skipped. Install a voice in your OS settings or use a cloud TTS provider.', kind: 'warning' }, 6000);
      }
      return run === this.run && !missing.size;
    } catch (e) {
      if (run === this.run && (e as Error)?.name !== 'AbortError' && !quiet) {
        this.notify.show({ title: "Couldn't read aloud", body: (e as Error)?.message, kind: 'warning' });
      }
      return false;
    } finally {
      if (run === this.run) this.speakingId.set(null);
    }
  }

  stop(): void {
    this.run++;
    this.provider.stop();
    this.speakingId.set(null);
  }

  private langNames(tags: Set<string>): string {
    const byTag = Object.fromEntries(Object.entries(LANG_TAGS).map(([k, v]) => [v, k]));
    return [...tags].map((t) => byTag[t] ?? t).join(' / ');
  }
}
