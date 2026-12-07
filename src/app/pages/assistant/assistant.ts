import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AiService, AssistantReply } from '../../core/ai.service';
import { CallStore } from '../../core/call-store.service';
import { Icon } from '../../shared/icon';

interface Msg {
  role: 'user' | 'ai';
  text?: string;
  reply?: AssistantReply;
}

@Component({
  selector: 'app-assistant',
  imports: [Icon, RouterLink],
  templateUrl: './assistant.html',
  styleUrl: './assistant.scss',
})
export class Assistant {
  protected ai = inject(AiService);
  private store = inject(CallStore);
  private scroller = viewChild<ElementRef<HTMLElement>>('scroller');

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

  protected async send(text = this.draft()) {
    const q = text.trim();
    if (!q || this.thinking()) return;
    this.draft.set('');
    this.msgs.update((m) => [...m, { role: 'user', text: q }]);
    this.thinking.set(true);
    this.scroll();
    const reply = await this.ai.ask(q);
    this.thinking.set(false);
    this.msgs.update((m) => [...m, { role: 'ai', reply }]);
    this.scroll();
  }

  protected clear() {
    this.msgs.set([]);
  }

  private scroll() {
    setTimeout(() => this.scroller()?.nativeElement.scrollTo?.({ top: 1e6, behavior: 'smooth' }), 30);
  }
}
