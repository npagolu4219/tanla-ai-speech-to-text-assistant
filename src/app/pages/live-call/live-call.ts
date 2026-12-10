import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LIVE_SCENARIOS, LiveScenario } from '../../data/live-scenarios';
import { CallStore } from '../../core/call-store.service';
import { SettingsStore } from '../../core/settings.service';
import { NotificationService } from '../../core/notification.service';
import { AiService } from '../../core/ai.service';
import { Call, TranscriptLine, Trust } from '../../core/models';
import { TrustService } from '../../core/trust.service';
import { sttRoute, ttsRoute } from '../../core/sarvam';
import { dueIn, items } from '../../data/mock-calls';
import { Icon } from '../../shared/icon';
import { SpeakButton } from '../../shared/speak-button';
import { DISCLOSURE, LANG_TAGS, SpeechSegment, TtsService } from '../../core/tts.service';
import { DuePipe, DurationPipe } from '../../shared/pipes';

type Phase = 'idle' | 'ringing' | 'consent' | 'live' | 'processing' | 'done' | 'declined';

interface Step {
  key: string;
  label: string;
  detail: string;
  state: 'pending' | 'running' | 'done';
}

/** Speed-up factor for the simulation (1 = real time). */
const TIME_SCALE = 0.32;

@Component({
  selector: 'app-live-call',
  imports: [Icon, RouterLink, DurationPipe, DuePipe, SpeakButton],
  templateUrl: './live-call.html',
  styleUrl: './live-call.scss',
})
export class LiveCall {
  private store = inject(CallStore);
  protected settings = inject(SettingsStore);
  private notify = inject(NotificationService);
  protected ai = inject(AiService);
  private router = inject(Router);
  private tts = inject(TtsService);
  private trust = inject(TrustService);

  protected scenarios = LIVE_SCENARIOS;
  protected scenario = signal<LiveScenario>(LIVE_SCENARIOS[0]);
  protected phase = signal<Phase>('idle');

  protected elapsed = signal(0);
  protected shown = signal<{ line: TranscriptLine; chars: number }[]>([]);
  protected identified = signal(false);
  protected steps = signal<Step[]>([]);
  protected savedCall = signal<Call | null>(null);

  protected callerLabel = computed(() =>
    this.identified() ? this.scenario().identified.name : 'Unknown caller',
  );

  // ── Trust (verified / unverified / spam before answering; scam from what the caller says) ──
  protected readonly trustLabel: Record<Trust, string> = { verified: 'Verified', unverified: 'Unverified', spam: 'Spam', scam: 'Scam' };
  /** Registry + spam reports, available while the phone is still ringing. */
  protected lookup = computed(() => this.trust.lookup(this.scenario().phone));
  protected business = computed(() => this.lookup().business);
  /** Scam signals in the lines heard so far. */
  protected scan = computed(() => this.trust.scan(this.shown().map((x) => x.line), this.scenario().phone));
  protected liveTrust = computed<Trust>(() => (this.scan().scam ? 'scam' : this.lookup().trust));
  protected route = computed(() => {
    const st = this.settings.settings();
    const lang = this.scenario().language;
    return { stt: sttRoute(lang, st.sttProvider), tts: ttsRoute(st.defaultLanguage, st.ttsProvider) };
  });
  private scamAnnounced = false;
  /** Recording disclosure in the caller's language (English as fallback). */
  protected disclosure = computed<SpeechSegment[]>(() => {
    const lang = this.scenario().language;
    return [{ text: DISCLOSURE[lang], lang: LANG_TAGS[lang], fallback: DISCLOSURE.English }];
  });

  protected liveKeywords = computed(() => {
    const s = this.scenario();
    const n = this.shown().length;
    // reveal topics progressively as the conversation unfolds
    return s.insights.topics.slice(0, Math.ceil((n / s.lines.length) * s.insights.topics.length));
  });

  private timers: ReturnType<typeof setTimeout>[] = [];
  private ticker?: ReturnType<typeof setInterval>;
  private cancelled = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.clear();
      if (['disclosure', 'announce', 'scam-alert'].some((id) => this.tts.isSpeaking(id))) this.tts.stop();
    });
    // Warn the user out loud the moment scam signals appear in the conversation.
    effect(() => {
      if (this.phase() !== 'live' || !this.scan().scam || this.scamAnnounced) return;
      this.scamAnnounced = true;
      untracked(() => {
        this.notify.show({ title: 'Possible scam', body: this.scan().signals[0], kind: 'warning' }, 8000);
        if (this.settings.settings().ttsAnnounceCaller) {
          void this.tts.speak('scam-alert', [this.trust.announcement('scam', this.settings.settings().defaultLanguage)], { quiet: true });
        }
      });
    });
  }

  protected pick(key: string) {
    const s = this.scenarios.find((x) => x.key === key);
    if (s) this.scenario.set(s);
  }

  protected ring() {
    this.reset();
    this.phase.set('ringing');
    const l = this.lookup();
    // A verified business is identified before the call is answered.
    this.identified.set(l.trust === 'verified');
    if (this.settings.settings().ttsAnnounceCaller && l.trust !== 'unverified') {
      const lang = this.settings.settings().defaultLanguage;
      void this.tts.speak('announce', [this.trust.announcement(l.trust, lang, l.business)], { quiet: true });
    }
  }

  protected decline() {
    this.clear();
    if (this.tts.isSpeaking('announce')) this.tts.stop();
    this.phase.set('declined');
  }

  protected accept() {
    if (this.tts.isSpeaking('announce')) this.tts.stop();
    this.phase.set('consent');
  }

  protected startRecording() {
    this.phase.set('live');
    // Demo: plays on this device. In production the telephony layer injects this audio into the call.
    if (this.settings.settings().announceRecording) void this.tts.speak('disclosure', this.disclosure(), { quiet: true });
    this.cancelled = false;
    const started = Date.now();
    this.ticker = setInterval(() => {
      this.elapsed.set((Date.now() - started) / 1000 / TIME_SCALE);
      // typewriter effect on the newest line
      this.shown.update((l) => {
        const last = l.at(-1);
        if (!last || last.chars >= last.line.text.length) return l;
        return [...l.slice(0, -1), { ...last, chars: Math.min(last.line.text.length, last.chars + 3) }];
      });
    }, 40);

    const s = this.scenario();
    s.lines.forEach((line, i) => {
      this.timers.push(
        setTimeout(() => {
          this.shown.update((l) => [...l.map((x) => ({ ...x, chars: x.line.text.length })), { line, chars: 0 }]);
          if (i === s.identified.afterLine) {
            this.timers.push(setTimeout(() => this.identified.set(true), 1200));
          }
          queueMicrotask(() => document.querySelector('.live-transcript')?.scrollTo?.({ top: 1e6, behavior: 'smooth' }));
        }, line.at * 1000 * TIME_SCALE + 400),
      );
    });
    const end = (s.lines.at(-1)!.at + 6) * 1000 * TIME_SCALE + 400;
    this.timers.push(setTimeout(() => this.hangUp(), end));
  }

  protected async hangUp() {
    if (this.phase() !== 'live') return;
    this.clear();
    this.shown.update((l) => l.map((x) => ({ ...x, chars: x.line.text.length })));
    this.identified.set(true);
    this.phase.set('processing');
    await this.runPipeline();
  }

  private async runPipeline() {
    const s = this.scenario();
    const verdict = this.trust.classify(s.phone, s.lines);
    const business = verdict.business;
    const steps: Step[] = [
      { key: 'rec', label: 'Finalising recording', detail: 'Encrypted audio saved on device', state: 'pending' },
      { key: 'stt', label: 'Speech-to-text', detail: `${this.route().stt} · speaker diarization · ${s.lines.length} utterances`, state: 'pending' },
      { key: 'trust', label: 'Trust check', detail: `${this.trustLabel[verdict.trust]} · ${verdict.reason}`, state: 'pending' },
      { key: 'id', label: 'Caller identification', detail: `${s.identified.name} (${Math.round(s.identified.confidence * 100)}%)`, state: 'pending' },
      { key: 'sum', label: 'AI summary', detail: `${this.ai.providerName}${business ? ` · preloaded instructions from ${business.name}` : ''}`, state: 'pending' },
      { key: 'act', label: 'Action item extraction', detail: `${s.actions.length} commitments / tasks found`, state: 'pending' },
      { key: 'ins', label: 'Insights', detail: `Sentiment ${s.insights.sentiment} · intent "${s.insights.intent}"`, state: 'pending' },
    ];
    this.steps.set(steps);
    const analysisP = this.ai.analyze(s);

    for (let i = 0; i < steps.length; i++) {
      if (this.cancelled) return;
      this.setStep(i, 'running');
      await new Promise((r) => setTimeout(r, 650 + Math.random() * 450));
      this.setStep(i, 'done');
    }
    const analysis = await analysisP;
    if (this.cancelled) return;

    const id = `c${Date.now()}`;
    const last = s.lines.at(-1)!;
    // A verified business that breaks its own preloaded rules (e.g. asks for an OTP) is treated as a scam: likely spoofed.
    const final =
      analysis.policyViolation && verdict.trust !== 'scam'
        ? { ...verdict, trust: 'scam' as const, reason: `Broke ${business?.name ?? 'the business'}'s preloaded rules: possible number spoofing` }
        : verdict;
    const call: Call = {
      id,
      phone: s.phone,
      callerName: s.identified.name,
      known: false,
      category: s.identified.category,
      identifiedBy: final.trust === 'scam' ? 'Scam signals in conversation' : business ? 'Verified business registry' : 'Inferred from conversation',
      confidence: s.identified.confidence,
      trust: final.trust,
      trustReason: final.reason,
      businessId: business?.id,
      trustSignals: final.signals.length ? final.signals : undefined,
      direction: 'incoming',
      startedAt: new Date(Date.now() - (last.at + 6) * 1000).toISOString(),
      durationSec: last.at + 6,
      language: s.language,
      recorded: true,
      consent: true,
      transcript: s.lines,
      summary: analysis.summary,
      insights: analysis.insights,
      actionItems: items(
        id,
        s.actions.map(({ dueInDays, dueHour, ...a }) => ({
          ...a,
          due: dueInDays !== undefined ? dueIn(dueInDays, dueHour ?? 18) : undefined,
        })),
      ),
    };
    this.store.add(call);
    this.savedCall.set(call);
    this.phase.set('done');
    this.notify.show({
      title: 'Call processed',
      body: `${call.actionItems.length} action items extracted from ${call.callerName}`,
      kind: 'success',
      link: `/calls/${id}`,
    }, 7000);
  }

  protected open() {
    const c = this.savedCall();
    if (c) this.router.navigate(['/calls', c.id]);
  }

  protected reset() {
    this.clear();
    this.cancelled = true;
    this.elapsed.set(0);
    this.shown.set([]);
    this.identified.set(false);
    this.steps.set([]);
    this.savedCall.set(null);
    this.scamAnnounced = false;
    this.phase.set('idle');
  }

  private setStep(i: number, state: Step['state']) {
    this.steps.update((l) => l.map((s, j) => (j === i ? { ...s, state } : s)));
  }

  private clear() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    clearInterval(this.ticker);
  }
}
