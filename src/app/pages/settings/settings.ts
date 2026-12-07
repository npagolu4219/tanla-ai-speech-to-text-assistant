import { Component, inject } from '@angular/core';
import { SettingsStore } from '../../core/settings.service';
import { CallStore } from '../../core/call-store.service';
import { NotificationService } from '../../core/notification.service';
import { AppSettings, Language } from '../../core/models';
import { Icon } from '../../shared/icon';
import { LANG_TAGS, SAMPLE_TEXT, TtsService } from '../../core/tts.service';

@Component({
  selector: 'app-settings',
  imports: [Icon],
  templateUrl: './settings.html',
  styles: `
    .grid2 { display:grid; grid-template-columns: 1fr 1fr; gap:16px; align-items:start; }
    .opt { display:flex; gap:14px; align-items:center; padding:12px 0; border-top:1px solid var(--line); }
    .opt:first-of-type { border-top:0; padding-top:0; }
    .opt strong { display:block; font-weight:500; }
    .opt small { color:var(--muted); font-size:12.5px; }
    .opt select { width:auto; min-width:180px; }
    .langs { display:flex; flex-wrap:wrap; gap:8px; }
    .voice { display:grid; grid-template-columns: 90px 1fr auto; gap:10px; align-items:center; padding:6px 0; }
    .voice select { width:100%; min-width:0; }
    .voice .none { color:var(--muted); font-size:12.5px; }
    .note { background:var(--info-soft); color:var(--brand-ink); border-radius:10px; padding:12px 14px; font-size:13px; }
    @media (max-width: 1000px) { .grid2 { grid-template-columns:1fr; } }
  `,
})
export class Settings {
  protected s = inject(SettingsStore);
  private calls = inject(CallStore);
  private notify = inject(NotificationService);
  protected tts = inject(TtsService);
  protected tags = LANG_TAGS;

  protected languages: Language[] = ['English', 'Telugu', 'Hindi', 'Tamil', 'Kannada'];
  protected stt = [
    { v: 'mock', l: 'Mock (local dummy data)' },
    { v: 'azure', l: 'Azure AI Speech' },
    { v: 'google', l: 'Google Cloud Speech-to-Text' },
    { v: 'whisper', l: 'OpenAI Whisper' },
    { v: 'bhashini', l: 'Bhashini (Indic languages)' },
  ];
  protected llm = [
    { v: 'mock', l: 'Mock (rule-based, local)' },
    { v: 'gpt', l: 'OpenAI GPT' },
    { v: 'azure-openai', l: 'Azure OpenAI (enterprise)' },
    { v: 'enterprise', l: 'Enterprise LLM (self-hosted)' },
  ];

  protected ttsEngines = [
    { v: 'browser', l: 'Browser voices (free, on-device)' },
    { v: 'azure', l: 'Azure AI Speech (Neural TTS)' },
    { v: 'google', l: 'Google Cloud Text-to-Speech' },
    { v: 'bhashini', l: 'Bhashini (Indic languages)' },
    { v: 'elevenlabs', l: 'ElevenLabs' },
  ];
  protected rates = [0.75, 1, 1.25, 1.5];

  protected setVoice(lang: Language, id: string) {
    const tag = LANG_TAGS[lang];
    const voices = { ...this.s.settings().ttsVoices };
    if (id) voices[tag] = id;
    else delete voices[tag];
    this.s.patch({ ttsVoices: voices });
  }

  protected testVoice(lang: Language) {
    this.tts.toggle(`test-${lang}`, [{ text: SAMPLE_TEXT[lang], lang: LANG_TAGS[lang], fallback: SAMPLE_TEXT.English }]);
  }

  protected toggle(k: keyof AppSettings) {
    this.s.patch({ [k]: !this.s.settings()[k] } as Partial<AppSettings>);
  }

  protected set<K extends keyof AppSettings>(k: K, v: AppSettings[K]) {
    this.s.patch({ [k]: v } as Partial<AppSettings>);
    if (k === 'sttProvider' || k === 'llmProvider' || k === 'ttsProvider') {
      if (v !== 'mock') this.notify.show({ title: 'Preference saved', body: 'Real providers need backend API keys. The demo keeps using local mock data.', kind: 'info' }, 5000);
    }
  }

  protected async toggleBrowser() {
    const on = !this.s.settings().browserNotifications;
    if (on && !(await this.notify.requestBrowserPermission())) {
      this.notify.show({ title: 'Browser notifications blocked', body: 'Allow notifications for this site in your browser settings.', kind: 'warning' });
      return;
    }
    this.s.patch({ browserNotifications: on });
  }

  protected resetData() {
    if (!confirm('Restore the original dummy calls? Calls added in Live Call and changes to action items will be lost.')) return;
    this.calls.reset();
    localStorage.removeItem('tca.notified.v1');
    this.notify.show({ title: 'Demo data restored', kind: 'success' }, 2500);
  }
}
