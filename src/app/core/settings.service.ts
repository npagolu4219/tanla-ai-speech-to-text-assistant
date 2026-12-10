import { Injectable, effect, signal } from '@angular/core';
import { AppSettings, LANGUAGES } from './models';
import { load, save } from './storage';

const KEY = 'tca.settings.v1';

export const DEFAULT_SETTINGS: AppSettings = {
  autoRecord: true,
  recordUnknownOnly: false,
  announceRecording: true,
  defaultLanguage: 'English',
  autoDetectLanguage: true,
  showTranslations: true,
  sttProvider: 'mock',
  llmProvider: 'mock',
  reminderLeadMinutes: 60,
  browserNotifications: false,
  retentionDays: 90,
  ttsEnabled: true,
  ttsProvider: 'browser',
  ttsRate: 1,
  ttsVoices: {},
  ttsAutoSpeak: false,
  ttsAnnounceCaller: true,
};

/** Settings saved by older builds may name languages or providers this build no longer has. */
function sanitize(s: AppSettings): AppSettings {
  return {
    ...s,
    defaultLanguage: LANGUAGES.includes(s.defaultLanguage) ? s.defaultLanguage : 'English',
    sttProvider: ['mock', 'sarvam', 'google'].includes(s.sttProvider) ? s.sttProvider : 'mock',
    llmProvider: ['mock', 'sarvam'].includes(s.llmProvider) ? s.llmProvider : 'mock',
    ttsProvider: ['browser', 'sarvam'].includes(s.ttsProvider) ? s.ttsProvider : 'browser',
  };
}

@Injectable({ providedIn: 'root' })
export class SettingsStore {
  readonly settings = signal<AppSettings>(sanitize({ ...DEFAULT_SETTINGS, ...load<Partial<AppSettings>>(KEY, {}) }));

  constructor() {
    effect(() => save(KEY, this.settings()));
  }

  patch(p: Partial<AppSettings>): void {
    this.settings.update((s) => ({ ...s, ...p }));
  }

  reset(): void {
    this.settings.set({ ...DEFAULT_SETTINGS });
  }
}
