import { Injectable, effect, signal } from '@angular/core';
import { AppSettings } from './models';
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
};

@Injectable({ providedIn: 'root' })
export class SettingsStore {
  readonly settings = signal<AppSettings>({ ...DEFAULT_SETTINGS, ...load<Partial<AppSettings>>(KEY, {}) });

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
