import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CallStore } from '../../core/call-store.service';
import { SettingsStore } from '../../core/settings.service';
import { NotificationService } from '../../core/notification.service';
import { SearchService } from '../../core/search.service';
import { Icon } from '../../shared/icon';
import { DuePipe, DurationPipe, InitialsPipe, WhenPipe } from '../../shared/pipes';
import { avatarClass } from '../../shared/call-row';

@Component({
  selector: 'app-call-detail',
  imports: [RouterLink, Icon, DurationPipe, WhenPipe, InitialsPipe, DuePipe],
  templateUrl: './call-detail.html',
  styleUrl: './call-detail.scss',
})
export class CallDetail {
  readonly id = input.required<string>();

  protected store = inject(CallStore);
  private settings = inject(SettingsStore);
  protected notify = inject(NotificationService);
  private searchSvc = inject(SearchService);
  private router = inject(Router);

  protected call = computed(() => this.store.calls().find((c) => c.id === this.id()));
  protected avClass = computed(() => (this.call() ? avatarClass(this.call()!) : ''));

  // ── Playback simulation ──
  protected pos = signal(0);
  protected playing = signal(false);
  protected speed = signal(1);
  private timer?: ReturnType<typeof setInterval>;

  protected activeIdx = computed(() => {
    const t = this.call()?.transcript ?? [];
    let idx = -1;
    for (let i = 0; i < t.length; i++) if (t[i].at <= this.pos()) idx = i;
    return idx;
  });

  protected bars = computed(() => {
    const c = this.call();
    if (!c || !c.recorded) return [];
    const N = 90;
    let seed = [...c.id].reduce((s, ch) => s + ch.charCodeAt(0), 0);
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    return Array.from({ length: N }, (_, i) => {
      const t = (i / N) * c.durationSec;
      let speaker: 'me' | 'caller' = 'caller';
      for (const l of c.transcript) if (l.at <= t) speaker = l.speaker;
      return { h: 18 + rnd() * 82, t, speaker };
    });
  });

  // ── Transcript ──
  protected showTranslation = signal(this.settings.settings().showTranslations);
  protected tq = signal('');
  protected hasTranslations = computed(() => !!this.call()?.transcript.some((l) => l.translation));

  // ── Action items ──
  protected newAction = signal('');
  protected newDue = signal('');

  protected sentimentPct = computed(() => ((this.call()?.insights.sentimentScore ?? 0) + 1) * 50);

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
    // keep the active transcript line in view while playing
    effect(() => {
      const i = this.activeIdx();
      if (this.playing() && i >= 0) {
        document.getElementById(`line-${i}`)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      }
    });
    // reset player when navigating between calls
    effect(() => {
      this.id();
      this.stop();
      this.pos.set(0);
    });
  }

  protected toggle() {
    this.playing() ? this.stop() : this.play();
  }

  private play() {
    const c = this.call();
    if (!c) return;
    if (this.pos() >= c.durationSec) this.pos.set(0);
    this.playing.set(true);
    this.timer = setInterval(() => {
      const next = this.pos() + 0.1 * this.speed() * 4; // demo: 4× real-time so transcripts move visibly
      if (next >= c.durationSec) {
        this.pos.set(c.durationSec);
        this.stop();
      } else this.pos.set(next);
    }, 100);
  }

  private stop() {
    this.playing.set(false);
    clearInterval(this.timer);
  }

  protected seek(t: number) {
    this.pos.set(t);
  }

  protected seekFromBar(ev: MouseEvent) {
    const c = this.call();
    if (!c) return;
    const el = ev.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    this.pos.set(((ev.clientX - r.left) / r.width) * c.durationSec);
  }

  protected cycleSpeed() {
    this.speed.set(this.speed() === 1 ? 1.5 : this.speed() === 1.5 ? 2 : 1);
  }

  protected hl(text: string) {
    return this.searchSvc.highlight(text, this.tq() ? [this.tq()] : []);
  }

  protected matches(text: string, tr?: string) {
    const q = this.tq().toLowerCase();
    return !q || text.toLowerCase().includes(q) || !!tr?.toLowerCase().includes(q);
  }

  protected addAction() {
    const c = this.call();
    const text = this.newAction().trim();
    if (!c || !text) return;
    this.store.addAction(c.id, text, this.newDue() ? new Date(this.newDue()).toISOString() : undefined);
    this.newAction.set('');
    this.newDue.set('');
    this.notify.show({ title: 'Action item added', body: text, kind: 'success' });
  }

  protected toggleReminder(actionId: string, on: boolean) {
    const c = this.call()!;
    this.store.toggleReminder(c.id, actionId);
    this.notify.show({ title: on ? 'Reminder off' : 'Reminder set', kind: on ? 'info' : 'success' }, 2500);
  }

  protected async copySummary() {
    const c = this.call();
    if (!c) return;
    const text = `${c.callerName} (${c.phone})\n\n${c.summary}\n\nKey points:\n${c.insights.keyPoints.map((k) => `• ${k}`).join('\n')}\n\nAction items:\n${c.actionItems.map((a) => `☐ ${a.text}`).join('\n')}`;
    await navigator.clipboard?.writeText(text);
    this.notify.show({ title: 'Summary copied to clipboard', kind: 'success' }, 2500);
  }

  protected remove() {
    const c = this.call();
    if (!c || !confirm('Delete this call, its recording and transcript?')) return;
    this.store.remove(c.id);
    this.notify.show({ title: 'Call deleted', kind: 'info' }, 2500);
    this.router.navigate(['/calls']);
  }

  protected flagReport() {
    this.notify.show({ title: 'Number reported', body: 'Marked as telemarketing and blocked (demo).', kind: 'success' });
  }
}
