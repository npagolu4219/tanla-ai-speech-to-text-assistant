import { Component, computed, inject, input, signal, effect } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CallStore } from '../../core/call-store.service';
import { SearchService } from '../../core/search.service';
import { Icon } from '../../shared/icon';
import { WhenPipe, InitialsPipe } from '../../shared/pipes';
import { avatarClass } from '../../shared/call-row';

@Component({
  selector: 'app-search',
  imports: [Icon, RouterLink, WhenPipe, InitialsPipe],
  templateUrl: './search.html',
  styleUrl: './search.scss',
})
export class Search {
  /** bound from ?q= */
  readonly q = input<string>();

  private store = inject(CallStore);
  private svc = inject(SearchService);
  private router = inject(Router);

  protected query = signal('');
  protected mode = signal<'natural' | 'keyword'>('natural');
  protected avatarClass = avatarClass;

  protected examples = [
    'What did I promise this week?',
    'unknown callers who asked for documents',
    'calls in Telugu about medicines',
    'negative calls with pending actions',
    'home loan interest rate',
    'spam',
    'meetings scheduled yesterday',
  ];

  protected result = computed(() => {
    const q = this.query();
    if (this.mode() === 'keyword') {
      // plain keyword mode: exact substring, no interpretation
      const lower = q.toLowerCase().trim();
      if (!lower) return { interpretation: [], keywords: [], hits: [] };
      const hits = this.store
        .calls()
        .filter((c) => JSON.stringify([c.callerName, c.phone, c.summary, c.transcript, c.actionItems.map((a) => a.text)]).toLowerCase().includes(lower))
        .map((call) => {
          const line = call.transcript.find((l) => `${l.text} ${l.translation ?? ''}`.toLowerCase().includes(lower));
          const text = line ? (line.text.toLowerCase().includes(lower) ? line.text : line.translation!) : call.summary;
          return { call, score: 1, snippets: [{ source: line ? 'Transcript' : 'Summary', segments: this.svc.highlight(text, [lower]) }] };
        });
      return { interpretation: [`Exact match: “${q}”`], keywords: [lower], hits };
    }
    return this.svc.search(q, this.store.calls());
  });

  constructor() {
    effect(() => {
      const q = this.q();
      if (q !== undefined) this.query.set(q);
    });
  }

  protected submit(v: string) {
    this.query.set(v);
    this.router.navigate([], { queryParams: { q: v || null }, replaceUrl: true });
  }
}
