import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CallStore } from '../../core/call-store.service';
import { Icon } from '../../shared/icon';
import { CallRow } from '../../shared/call-row';
import { DuePipe, DurationPipe } from '../../shared/pipes';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Icon, CallRow, DuePipe, DurationPipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  protected store = inject(CallStore);
  protected stats = this.store.stats;
  protected recent = computed(() => this.store.calls().slice(0, 6));
  protected upcoming = computed(() => this.store.openActions().slice(0, 6));
  protected unknownCalls = computed(() => this.store.calls().filter((c) => !c.known).slice(0, 4));

  protected greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  })();

  protected topics = computed(() => {
    const m = new Map<string, number>();
    this.store.calls().forEach((c) => c.insights.topics.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  });

  protected sentimentMix = computed(() => {
    const rec = this.store.calls().filter((c) => c.recorded);
    const n = rec.length || 1;
    const count = (s: string) => rec.filter((c) => c.insights.sentiment === s).length;
    return [
      { key: 'positive', label: 'Positive', pct: Math.round((count('positive') / n) * 100) },
      { key: 'neutral', label: 'Neutral', pct: Math.round((count('neutral') / n) * 100) },
      { key: 'negative', label: 'Negative', pct: Math.round((count('negative') / n) * 100) },
    ];
  });

  protected langMax = computed(() => Math.max(1, ...this.stats().languages.map(([, n]) => n)));
}
