import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AiService, AssistantReply } from '../../core/ai.service';
import { CallStore } from '../../core/call-store.service';
import { Icon } from '../../shared/icon';
import { SpeakButton } from '../../shared/speak-button';
import { LANG_TAGS, SpeechSegment, TtsService } from '../../core/tts.service';
import { SettingsStore } from '../../core/settings.service';

interface Msg {
  id: number;
  role: 'user' | 'ai';
  text?: string;
  reply?: AssistantReply;
}

@Component({
  selector: 'app-assistant',
  imports: [Icon, RouterLink, SpeakButton],
  templateUrl: './assistant.html',
  styleUrl: './assistant.scss',
})
export class Assistant {
  protected ai = inject(AiService);
  private store = inject(CallStore);
  private scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  protected tts = inject(TtsService);
  protected settings = inject(SettingsStore);
  private seq = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.tts.stop());
  }

  protected msgs = signal<Msg[]>([]);
  protected thinking = signal(false);
  protected draft = signal('');

  protected suggestions = [
    'What did I promise this week?',
    'What do I need to do today?',
    'Who called from unknown numbers?',
    'Any spam or suspicious calls?',
    'Summarize calls about the home loan',
    'Which conversations were negative?',
    'Give me an overview of my calls',
    'Anything overdue?',
  ];

  protected callName(id: string) {
    return this.store.byId(id)?.callerName ?? 'call';
  }

  /** Reply text for read-aloud: intro, numbered bullets, outro. */
  protected speech(r: AssistantReply): SpeechSegment[] {
    const bullets = r.bullets.map((b, i) => `${r.bullets.length > 1 ? `${i + 1}. ` : ''}${b.text.replace(/[.\s]*$/, '.')}`);
    return [{ text: [r.intro, ...bullets, r.outro ?? ''].join(' '), lang: LANG_TAGS.English }];
  }

  protected toggleAutoSpeak() {
    const on = !this.settings.settings().ttsAutoSpeak;
    this.settings.patch({ ttsAutoSpeak: on });
    if (!on) this.tts.stop();
  }

  protected async send(text = this.draft()) {
    const q = text.trim();
    if (!q || this.thinking()) return;
    this.draft.set('');
    this.tts.stop();
    this.msgs.update((m) => [...m, { id: ++this.seq, role: 'user', text: q }]);
    this.thinking.set(true);
    this.scroll();
    const reply = await this.ai.ask(q);
    this.thinking.set(false);
    const id = ++this.seq;
    this.msgs.update((m) => [...m, { id, role: 'ai', reply }]);
    this.scroll();
    if (this.settings.settings().ttsAutoSpeak) void this.tts.speak(`reply-${id}`, this.speech(reply), { quiet: true });
  }

  protected clear() {
    this.tts.stop();
    this.msgs.set([]);
  }

  private scroll() {
    setTimeout(() => this.scroller()?.nativeElement.scrollTo?.({ top: 1e6, behavior: 'smooth' }), 30);
  }
}
