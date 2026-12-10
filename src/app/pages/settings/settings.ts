import { Component, inject } from '@angular/core';
import { SettingsStore } from '../../core/settings.service';
import { CallStore } from '../../core/call-store.service';
import { NotificationService } from '../../core/notification.service';
import { AppSettings, LANGUAGES, Language } from '../../core/models';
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

  protected languages = LANGUAGES;
  protected stt = [
    { v: 'mock', l: 'Mock (scripted transcripts)' },
    { v: 'sarvam', l: 'Sarvam Saaras (Google for Bahasa)' },
    { v: 'google', l: 'Google Cloud Speech-to-Text' },
  ];
  protected llm = [
    { v: 'mock', l: 'Mock (rule-based, local)' },
    { v: 'sarvam', l: 'Sarvam LLM (cloud or self-hosted)' },
  ];

  protected ttsEngines = [
    { v: 'browser', l: 'Browser voices (free, on-device)' },
    { v: 'sarvam', l: 'Sarvam Bulbul (browser voice for Bahasa)' },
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
      if (v === 'sarvam' && k !== 'sttProvider') {
        this.notify.show({ title: 'Sarvam selected', body: 'Calls go through the local proxy: run "npm run server" with SARVAM_API_KEY set (see README). The app falls back to the demo if the proxy is not running.', kind: 'info' }, 7000);
      } else if (k === 'sttProvider' && v !== 'mock') {
        this.notify.show({ title: 'Preference saved', body: 'The simulator plays scripted transcripts; this choice shows the speech-to-text routing (Sarvam has no Bahasa, so Bahasa goes to Google).', kind: 'info' }, 7000);
      }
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
