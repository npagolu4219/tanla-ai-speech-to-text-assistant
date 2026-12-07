import { Injectable, inject } from '@angular/core';
import { Call, CallInsights } from './models';
import { CallStore } from './call-store.service';
import { SearchService } from './search.service';
import { LiveScenario } from '../data/live-scenarios';

export interface AssistantReply {
  intro: string;
  bullets: { text: string; callId?: string; meta?: string }[];
  outro?: string;
}

export interface CallAnalysis {
  summary: string;
  insights: CallInsights;
}

/**
 * Contract for the AI back end.
 *
 * Production implementation would:
 *  - stream audio to a speech-to-text service (e.g. Azure Speech / Google STT / Whisper)
 *    with diarization and language auto-detect (en-IN, te-IN, hi-IN …)
 *  - send the transcript to GPT / an enterprise LLM for summary, insights and action items
 *  - answer natural-language questions with retrieval over the call history (RAG)
 */
export abstract class AiProvider {
  abstract readonly name: string;
  abstract analyze(scenario: LiveScenario): Promise<CallAnalysis>;
  abstract ask(question: string): Promise<AssistantReply>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const fmtDue = (iso?: string) => {
  if (!iso) return 'no due date';
  const d = new Date(iso);
  return d.toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

/** Local mock: deterministic answers built from the dummy data. */
@Injectable()
export class MockAiProvider extends AiProvider {
  readonly name = 'Mock LLM (local dummy data)';
  private store = inject(CallStore);
  private searchSvc = inject(SearchService);

  async analyze(scenario: LiveScenario): Promise<CallAnalysis> {
    await sleep(600);
    return { summary: scenario.summary, insights: structuredClone(scenario.insights) };
  }

  async ask(question: string): Promise<AssistantReply> {
    await sleep(700 + Math.random() * 600);
    const q = question.toLowerCase();
    const calls = this.store.calls();
    const open = this.store.openActions();

    if (/(promise|promised|commit|committed|owe|agreed)/.test(q)) {
      const mine = open.filter((a) => a.owner === 'me' && (a.type === 'commitment' || a.type === 'deadline'));
      return {
        intro: mine.length
          ? `You have ${mine.length} open commitment${mine.length > 1 ? 's' : ''} made during calls:`
          : 'You have no open commitments. 🎉',
        bullets: mine.map((a) => ({ text: a.text, callId: a.callId, meta: `${a.call.callerName} · due ${fmtDue(a.due)}` })),
      };
    }

    if (/(overdue|late|missed deadline)/.test(q)) {
      const od = open.filter((a) => a.due && new Date(a.due) < new Date());
      return {
        intro: od.length ? `${od.length} item(s) are overdue:` : 'Nothing is overdue right now.',
        bullets: od.map((a) => ({ text: a.text, callId: a.callId, meta: `was due ${fmtDue(a.due)}` })),
      };
    }

    if (/(today).*(do|task|action|due|pending)|(do|task|action|due|pending).*(today)/.test(q)) {
      const end = new Date();
      end.setHours(23, 59, 59);
      const t = open.filter((a) => a.due && new Date(a.due) <= end);
      return {
        intro: t.length ? `Here is what needs your attention today:` : 'Nothing is due today.',
        bullets: t.map((a) => ({ text: a.text, callId: a.callId, meta: `${a.call.callerName} · ${fmtDue(a.due)}` })),
      };
    }

    if (/(pending|todo|to-do|to do|action items?|tasks?|follow.?ups?|what do i need|deadlines?|due)/.test(q)) {
      const top = open.slice(0, 8);
      return {
        intro: `You have ${open.length} open action items. The most urgent ones:`,
        bullets: top.map((a) => ({ text: a.text, callId: a.callId, meta: `${a.priority} priority · due ${fmtDue(a.due)}` })),
        outro: open.length > top.length ? `…and ${open.length - top.length} more on the Action Items page.` : undefined,
      };
    }

    if (/(unknown|who called|new numbers?|strangers?)/.test(q)) {
      const unk = calls.filter((c) => !c.known);
      return {
        intro: `${unk.length} calls came from unknown numbers. Here is how the assistant identified them:`,
        bullets: unk.map((c) => ({
          text: `${c.phone} → ${c.callerName}`,
          callId: c.id,
          meta: `${c.category} · ${c.identifiedBy} · ${Math.round(c.confidence * 100)}% confidence`,
        })),
      };
    }

    if (/(spam|scam|fraud|telemarket|suspicious)/.test(q)) {
      const s = calls.filter((c) => c.category === 'Telemarketing' || c.category === 'Suspected Spam');
      return {
        intro: s.length ? `I flagged ${s.length} call(s) as telemarketing or possible spam:` : 'No spam calls detected.',
        bullets: s.map((c) => ({ text: `${c.phone} — ${c.insights.intent}`, callId: c.id, meta: c.insights.keyPoints.join(' · ') })),
        outro: 'Tip: never share PAN, Aadhaar, OTP or date of birth with unsolicited callers.',
      };
    }

    if (/(negative|angry|upset|escalat|complain|unhappy)/.test(q)) {
      const n = calls.filter((c) => c.insights.sentiment === 'negative');
      return {
        intro: `${n.length} conversation(s) had negative sentiment:`,
        bullets: n.map((c) => ({ text: `${c.callerName}: ${c.insights.intent}`, callId: c.id, meta: `score ${c.insights.sentimentScore.toFixed(2)}` })),
      };
    }

    if (/(how many|stats|statistics|count|overview)/.test(q)) {
      const s = this.store.stats();
      return {
        intro: 'Here is a quick overview of your call history:',
        bullets: [
          { text: `${s.total} calls in total, ${s.today} today` },
          { text: `${s.unknown} from unknown numbers` },
          { text: `${s.recorded} recorded and transcribed` },
          { text: `${Math.round(s.talkTimeSec / 60)} minutes of talk time` },
          { text: `${s.openActions} open action items (${s.overdue} overdue)` },
          { text: `Languages: ${s.languages.map(([l, n]) => `${l} (${n})`).join(', ')}` },
        ],
      };
    }

    // Fallback: retrieval over call history, then summarise top matches.
    const res = this.searchSvc.search(question, calls);
    if (res.hits.length) {
      const top = res.hits.slice(0, 3);
      return {
        intro: `I found ${res.hits.length} relevant call${res.hits.length > 1 ? 's' : ''}. Summary of the most relevant:`,
        bullets: top.map((h) => ({ text: h.call.summary, callId: h.call.id, meta: `${h.call.callerName} · ${new Date(h.call.startedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` })),
      };
    }

    return {
      intro: "I couldn't find anything for that in your calls. Try asking:",
      bullets: [
        { text: 'What did I promise this week?' },
        { text: 'What do I need to do today?' },
        { text: 'Who called from unknown numbers?' },
        { text: 'Summarize calls about the home loan' },
        { text: 'Any spam calls?' },
      ],
    };
  }
}

/** Thin facade the UI talks to; the provider is chosen in app.config.ts. */
@Injectable({ providedIn: 'root' })
export class AiService {
  private provider = inject(AiProvider);
  get providerName() {
    return this.provider.name;
  }
  analyze(s: LiveScenario) {
    return this.provider.analyze(s);
  }
  ask(q: string) {
    return this.provider.ask(q);
  }
}
