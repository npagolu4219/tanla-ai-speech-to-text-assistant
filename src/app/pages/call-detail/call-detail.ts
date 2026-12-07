import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CallStore } from '../../core/call-store.service';
import { SettingsStore } from '../../core/settings.service';
import { NotificationService } from '../../core/notification.service';
import { SearchService } from '../../core/search.service';
import { Icon } from '../../shared/icon';
import { DuePipe, DurationPipe, InitialsPipe, WhenPipe } from '../../shared/pipes';
import { avatarClass } from '../../shared/call-row';
import { SpeakButton } from '../../shared/speak-button';
import { LANG_TAGS, SpeechSegment, TtsService } from '../../core/tts.service';
import { TranscriptLine } from '../../core/models';

@Component({
  selector: 'app-call-detail',
  imports: [RouterLink, Icon, DurationPipe, WhenPipe, InitialsPipe, DuePipe, SpeakButton],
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
  private tts = inject(TtsService);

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

  // ── Read aloud (text-to-speech) ──
  private static readonly EN = LANG_TAGS.English;

  protected summarySpeech = computed<SpeechSegment[]>(() => {
    const c = this.call();
    if (!c) return [];
    const kp = c.insights.keyPoints;
    return [
      { text: `Call with ${c.callerName}. ${c.summary}`, lang: CallDetail.EN },
      ...(kp.length ? [{ text: `Key points. ${kp.map((k) => k.replace(/[.\s]*$/, '.')).join(' ')}`, lang: CallDetail.EN }] : []),
    ];
  });

  protected actionsSpeech = computed<SpeechSegment[]>(() => {
    const open = (this.call()?.actionItems ?? []).filter((a) => !a.done);
    if (!open.length) return [{ text: 'All action items from this call are done.', lang: CallDetail.EN }];
    const fmt = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
    return [
      {
        text: `${open.length} open action item${open.length > 1 ? 's' : ''}. ` +
          open.map((a, i) => `${i + 1}. ${a.text}${a.due ? `, due ${fmt(a.due)}` : ''}.`).join(' '),
        lang: CallDetail.EN,
      },
    ];
  });

  /** A transcript line in the call's language; falls back to the English translation when no voice is installed. */
  protected lineSpeech(l: TranscriptLine): SpeechSegment[] {
    const lang = LANG_TAGS[this.call()?.language ?? 'English'];
    return [{ text: l.text, lang, fallback: l.translation }];
  }

  protected sentimentPct = computed(() => ((this.call()?.insights.sentimentScore ?? 0) + 1) * 50);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearInterval(this.timer);
      this.tts.stop();
    });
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
      untracked(() => this.tts.stop());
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
