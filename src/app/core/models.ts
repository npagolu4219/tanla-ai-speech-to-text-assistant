export type Direction = 'incoming' | 'outgoing' | 'missed';
export type Sentiment = 'positive' | 'neutral' | 'negative';
/**
 * The app supports two languages: English and Bahasa Indonesia ('Bahasa', id-ID).
 * See README → Bahasa for switching to Malay (ms-MY).
 */
export type Language = 'English' | 'Bahasa';
export const LANGUAGES: Language[] = ['English', 'Bahasa'];

/**
 * Caller trust, the four call types shown in the simulator and on the dashboard.
 * - verified:   number belongs to a verified business in the registry, or to a saved contact
 * - unverified: not in the registry or contacts, no spam reports, no scam signals
 * - spam:       unsolicited marketing (promotional number series or crowd reports)
 * - scam:       fraud signals heard in the conversation (OTP / PIN request, KYC threat, impersonation …)
 */
export type Trust = 'verified' | 'unverified' | 'spam' | 'scam';
export const TRUST_LEVELS: Trust[] = ['verified', 'unverified', 'spam', 'scam'];
export type CallerCategory =
  | 'Contact'
  | 'Business'
  | 'Delivery'
  | 'Bank / Finance'
  | 'Healthcare'
  | 'Telemarketing'
  | 'Suspected Spam'
  | 'Unknown';

export type ActionType = 'task' | 'follow-up' | 'commitment' | 'deadline';
export type Priority = 'high' | 'medium' | 'low';

export interface TranscriptLine {
  speaker: 'me' | 'caller';
  /** Offset in seconds from call start */
  at: number;
  text: string;
  /** English translation for regional-language lines */
  translation?: string;
}

export interface ActionItem {
  id: string;
  callId: string;
  text: string;
  type: ActionType;
  owner: 'me' | 'caller';
  priority: Priority;
  /** ISO date-time */
  due?: string;
  done: boolean;
  reminder: boolean;
}

export interface CallInsights {
  topics: string[];
  sentiment: Sentiment;
  /** -1 … 1 */
  sentimentScore: number;
  intent: string;
  keyPoints: string[];
  entities: { label: string; value: string }[];
}

export interface Call {
  id: string;
  phone: string;
  callerName: string;
  known: boolean;
  category: CallerCategory;
  /** How the caller was identified, e.g. "Saved contact" or "Inferred from conversation" */
  identifiedBy: string;
  confidence: number;
  direction: Direction;
  startedAt: string;
  durationSec: number;
  language: Language;
  recorded: boolean;
  consent: boolean;
  transcript: TranscriptLine[];
  summary: string;
  insights: CallInsights;
  actionItems: ActionItem[];
  starred?: boolean;
  trust: Trust;
  /** Why the call got its trust level, e.g. "Verified business · TVB-IN-000142" */
  trustReason: string;
  /** Registry id when the caller is a verified business */
  businessId?: string;
  /** Scam signals detected in the conversation */
  trustSignals?: string[];
}

export interface AppSettings {
  autoRecord: boolean;
  recordUnknownOnly: boolean;
  announceRecording: boolean;
  defaultLanguage: Language;
  autoDetectLanguage: boolean;
  showTranslations: boolean;
  sttProvider: string;
  llmProvider: string;
  reminderLeadMinutes: number;
  browserNotifications: boolean;
  retentionDays: number;
  /** Text-to-speech ("Read aloud") */
  ttsEnabled: boolean;
  ttsProvider: string;
  /** 0.5 – 2, 1 = normal */
  ttsRate: number;
  /** Preferred voice id per BCP-47 tag, e.g. { 'id-ID': 'Google Bahasa Indonesia' } */
  ttsVoices: Record<string, string>;
  /** Read AI assistant replies out loud as they arrive */
  ttsAutoSpeak: boolean;
  /** Speak who is calling (verified business / spam warning) when a call rings, and scam warnings during a call */
  ttsAnnounceCaller: boolean;
}

/** Trust for any stored call, including calls saved before trust existed. */
export function trustOf(c: Pick<Call, 'trust' | 'category'>): Trust {
  if (c.trust) return c.trust;
  return c.category === 'Telemarketing' || c.category === 'Suspected Spam' ? 'spam' : 'unverified';
}
