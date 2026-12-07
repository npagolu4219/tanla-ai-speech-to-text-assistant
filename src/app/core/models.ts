export type Direction = 'incoming' | 'outgoing' | 'missed';
export type Sentiment = 'positive' | 'neutral' | 'negative';
export type Language = 'English' | 'Telugu' | 'Hindi' | 'Tamil' | 'Kannada';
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
  /** Preferred voice id per BCP-47 tag, e.g. { 'hi-IN': 'Google हिन्दी' } */
  ttsVoices: Record<string, string>;
  /** Read AI assistant replies out loud as they arrive */
  ttsAutoSpeak: boolean;
}
