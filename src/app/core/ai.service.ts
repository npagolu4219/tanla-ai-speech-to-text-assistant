import { Injectable, InjectionToken, inject } from '@angular/core';
import { Call, CallInsights, Sentiment } from './models';
import { SettingsStore } from './settings.service';
import { NotificationService } from './notification.service';
import { trustOf } from './models';
import { businessByNumber } from '../data/verified-businesses';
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
  /** True when a verified business broke its own preloaded rules (e.g. asked for an OTP). */
  policyViolation?: boolean;
}

/**
 * Contract for the AI back end.
 *
 * Production implementation would:
 *  - stream audio to a speech-to-text service (e.g. Azure Speech / Google STT / Whisper)
 *    with diarization and language auto-detect (en-IN, id-ID)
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
      const s = calls.filter((c) => trustOf(c) === 'spam' || trustOf(c) === 'scam');
      return {
        intro: s.length ? `I flagged ${s.length} call(s) as spam or scam:` : 'No spam or scam calls detected.',
        bullets: s.map((c) => ({ text: `${trustOf(c) === 'scam' ? 'Scam' : 'Spam'}: ${c.phone} — ${c.insights.intent}`, callId: c.id, meta: c.trustReason ?? c.insights.keyPoints.join(' · ') })),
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

/** Where SarvamAiProvider sends OpenAI-style chat requests (the backend proxy in server/). */
export const LLM_ENDPOINT = new InjectionToken<string>('LLM_ENDPOINT', { factory: () => '/api/chat' });

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

/** Pull the JSON object out of an LLM reply (drops <think> blocks and ``` fences). */
export function extractJson<T>(content: string): T {
  const body = content.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, '');
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The model did not return JSON');
  return JSON.parse(body.slice(start, end + 1)) as T;
}

const SYSTEM_ANALYST = [
  'You are a call assistant for a phone user in India and Indonesia.',
  'You receive a speaker-separated call transcript (original language plus English translation where available).',
  'Reply with ONLY a JSON object, no prose, in this shape:',
  '{"summary": string, "topics": string[], "sentiment": "positive"|"neutral"|"negative", "sentimentScore": number (-1..1),',
  ' "intent": string, "keyPoints": string[], "entities": [{"label": string, "value": string}], "policyViolation": boolean}',
  'Write the summary and key points in English for the phone user ("you"). Keep names, amounts and dates exactly as spoken.',
].join('\n');

/** Prompt for analysing a call. Verified businesses add their preloaded instructions. */
export function buildAnalysisPrompt(s: Pick<LiveScenario, 'phone' | 'language' | 'lines'>): ChatMessage[] {
  const business = businessByNumber(s.phone);
  const system = business
    ? `${SYSTEM_ANALYST}\n\nPreloaded instructions from the verified business:\n${business.instructions}`
    : `${SYSTEM_ANALYST}\n\nThe caller is NOT a verified business. Watch for scam signals (OTP/PIN requests, threats, payment demands) and mention them in keyPoints.`;
  const transcript = s.lines
    .map((l) => `[${l.at}s] ${l.speaker === 'me' ? 'USER' : 'CALLER'}: ${l.text}${l.translation ? `\n      (English: ${l.translation})` : ''}`)
    .join('\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: `Call language: ${s.language}. Caller number: ${s.phone}.\n\nTranscript:\n${transcript}` },
  ];
}

/** Prompt for the assistant: question plus a compact view of the call history (simple RAG). */
export function buildAskPrompt(question: string, calls: Call[]): ChatMessage[] {
  const context = calls
    .slice(0, 40)
    .map((c) => {
      const open = c.actionItems.filter((a) => !a.done).map((a) => `${a.text}${a.due ? ` (due ${a.due.slice(0, 16)})` : ''}`);
      return `- id=${c.id} | ${c.startedAt.slice(0, 16)} | ${c.callerName} | ${c.phone} | trust=${trustOf(c)} | ${c.language}\n  summary: ${c.summary}${open.length ? `\n  open actions: ${open.join('; ')}` : ''}`;
    })
    .join('\n');
  return [
    {
      role: 'system',
      content: [
        'You answer questions about the user\'s phone calls using ONLY the call records below. Today is ' + new Date().toISOString().slice(0, 10) + '.',
        'Reply with ONLY JSON: {"intro": string, "bullets": [{"text": string, "callId": string}], "outro": string}. callId must be an id from the records. Use an empty bullets list when nothing matches.',
        '',
        'Call records:',
        context,
      ].join('\n'),
    },
    { role: 'user', content: question },
  ];
}

/**
 * LLM provider for Sarvam (sarvam-105b via api.sarvam.ai, or self-hosted sarvam-m / sarvam-30b).
 * The browser never sees an API key: it calls the proxy in server/, which adds the key.
 */
@Injectable({ providedIn: 'root' })
export class SarvamAiProvider extends AiProvider {
  readonly name = 'Sarvam LLM (via backend proxy)';
  private endpoint = inject(LLM_ENDPOINT);
  private store = inject(CallStore);

  async chat(messages: ChatMessage[], maxTokens = 1200): Promise<string> {
    const res = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, temperature: 0.2, max_tokens: maxTokens }),
    });
    if (!res.ok) throw new Error(`LLM request failed (${res.status}) ${(await res.text()).slice(0, 200)}`.trim());
    const data = await res.json();
    return data?.choices?.[0]?.message?.content ?? '';
  }

  async analyze(scenario: LiveScenario): Promise<CallAnalysis> {
    type Out = Partial<CallInsights> & { summary?: string; policyViolation?: boolean };
    const o = extractJson<Out>(await this.chat(buildAnalysisPrompt(scenario)));
    const fallback = scenario.insights;
    const sentiment: Sentiment = (['positive', 'neutral', 'negative'] as const).includes(o.sentiment as Sentiment) ? (o.sentiment as Sentiment) : fallback.sentiment;
    return {
      summary: o.summary?.trim() || scenario.summary,
      policyViolation: !!o.policyViolation,
      insights: {
        topics: Array.isArray(o.topics) && o.topics.length ? o.topics.slice(0, 6).map(String) : fallback.topics,
        sentiment,
        sentimentScore: typeof o.sentimentScore === 'number' ? Math.max(-1, Math.min(1, o.sentimentScore)) : fallback.sentimentScore,
        intent: o.intent?.toString() || fallback.intent,
        keyPoints: Array.isArray(o.keyPoints) ? o.keyPoints.slice(0, 6).map(String) : fallback.keyPoints,
        entities: Array.isArray(o.entities) ? o.entities.filter((e) => e?.label && e?.value).slice(0, 8) : fallback.entities,
      },
    };
  }

  async ask(question: string): Promise<AssistantReply> {
    const calls = this.store.calls();
    const content = await this.chat(buildAskPrompt(question, calls), 900);
    try {
      const o = extractJson<AssistantReply>(content);
      const ids = new Set(calls.map((c) => c.id));
      return {
        intro: String(o.intro ?? ''),
        bullets: (Array.isArray(o.bullets) ? o.bullets : []).map((b) => ({ text: String(b.text), callId: b.callId && ids.has(b.callId) ? b.callId : undefined })),
        outro: o.outro ? String(o.outro) : undefined,
      };
    } catch {
      return { intro: content.replace(/<think>[\s\S]*?<\/think>/g, '').trim(), bullets: [] };
    }
  }
}

/**
 * What the UI talks to. Uses Sarvam when Settings → Language model is "Sarvam",
 * and falls back to the local mock (with a warning) if the proxy or the model fails.
 */
@Injectable({ providedIn: 'root' })
export class AiService {
  private mock = inject(AiProvider);
  private sarvam = inject(SarvamAiProvider);
  private settings = inject(SettingsStore);
  private notify = inject(NotificationService);

  private get active(): AiProvider {
    return this.settings.settings().llmProvider === 'sarvam' ? this.sarvam : this.mock;
  }
  get providerName() {
    return this.active.name;
  }
  analyze(s: LiveScenario) {
    return this.withFallback((p) => p.analyze(s));
  }
  ask(q: string) {
    return this.withFallback((p) => p.ask(q));
  }

  private async withFallback<T>(fn: (p: AiProvider) => Promise<T>): Promise<T> {
    const p = this.active;
    try {
      return await fn(p);
    } catch (e) {
      if (p === this.mock) throw e;
      this.notify.show({ title: 'Sarvam LLM unavailable, using the demo model', body: (e as Error)?.message, kind: 'warning' }, 7000);
      return fn(this.mock);
    }
  }
}
