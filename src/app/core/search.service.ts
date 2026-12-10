import { Injectable } from '@angular/core';
import { Call, Direction, LANGUAGES, Language, Sentiment } from './models';

export interface Segment {
  t: string;
  m: boolean;
}

export interface SearchHit {
  call: Call;
  score: number;
  snippets: { source: string; segments: Segment[] }[];
}

export interface SearchResult {
  /** Human-readable chips describing how the query was understood */
  interpretation: string[];
  keywords: string[];
  hits: SearchHit[];
}

interface Filters {
  direction?: Direction;
  known?: boolean;
  language?: Language;
  sentiment?: Sentiment;
  from?: Date;
  to?: Date;
  pendingActions?: boolean;
  starred?: boolean;
}

const STOP = new Set(
  'a an the of to in on at for from with about and or is are was were be been i me my we our you your he she they it this that these those what which who whom when where why how did do does show find list give get all any calls call conversation conversations talk talked said say tell please where there someone anyone mentioned mention regarding related some has have had can could would should will last past'.split(
    ' ',
  ),
);

/** Lightweight semantic expansion — a stand-in for embedding-based retrieval. */
const SYNONYMS: Record<string, string[]> = {
  promise: ['commit', 'i will', 'will send', 'will do', 'definitely'],
  money: ['₹', 'rupees', 'amount', 'price', 'cost', 'bill', 'fee', 'payment', 'pay', 'lakh', 'crore'],
  price: ['₹', 'cost', 'crore', 'lakh', 'priced'],
  payment: ['pay', 'upi', 'fee', 'bill', '₹'],
  meeting: ['visit', 'appointment', 'call with', 'schedule', 'interview', 'meeting'],
  appointment: ['clinic', 'doctor', 'reschedule', 'slot'],
  doctor: ['clinic', 'appointment', 'blood', 'health'],
  health: ['clinic', 'medicine', 'bp', 'doctor'],
  medicine: ['bp', 'medicines'],
  loan: ['bank', 'emi', 'interest', 'home loan'],
  bank: ['loan', 'city bank'],
  house: ['apartment', '3bhk', 'flat', 'site visit', 'realty'],
  apartment: ['3bhk', 'flat', 'realty', 'association'],
  property: ['apartment', 'realty', 'flat', '3bhk'],
  job: ['interview', 'role', 'hr', 'resume'],
  delivery: ['parcel', 'courier', 'otp', 'quickship'],
  parcel: ['delivery', 'courier', 'paket', 'kilat'],
  paket: ['parcel', 'delivery', 'kilat'],
  spam: ['telemarketing', 'insurance', 'guaranteed', 'not interested'],
  scam: ['guaranteed', 'pan', 'pre-approved', 'telemarketing'],
  fraud: ['guaranteed', 'pan', 'telemarketing'],
  complaint: ['escalat', 'complaints', 'delay', 'issue'],
  issue: ['delay', 'bug', 'latency', 'complaint'],
  deadline: ['by wednesday', 'by friday', 'by monday', 'before', 'deadline', 'due'],
  documents: ['pan', 'aadhaar', 'itr', 'salary slip', 'statement', 'reports'],
  release: ['code freeze', 'pr', 'bug', 'deploy'],
  family: ['amma', 'mother', 'father', 'uncle'],
  mom: ['amma'],
  mother: ['amma'],
  otp: ['latency', 'delay', 'otp'],
  car: ['autocare', 'brake', 'service centre'],
};

/** Words that select a language filter. Bahasa also answers to "indonesian". */
const LANG_WORDS: Partial<Record<Language, string>> = { Bahasa: 'bahasa|indonesian|indonesia' };

@Injectable({ providedIn: 'root' })
export class SearchService {
  search(query: string, calls: Call[]): SearchResult {
    const q = query.toLowerCase().trim();
    if (!q) return { interpretation: [], keywords: [], hits: [] };

    const { filters, consumed, chips } = this.parseFilters(q);
    let rest = q;
    consumed.forEach((c) => (rest = rest.replace(c, ' ')));

    const keywords = [...new Set(rest.split(/[^\p{L}\p{N}₹]+/u).filter((w) => w.length > 1 && !STOP.has(w)))];
    if (keywords.length) chips.push(`Keywords: ${keywords.join(', ')}`);

    const filtered = calls.filter((c) => this.matchesFilters(c, filters));

    if (!keywords.length) {
      return {
        interpretation: chips,
        keywords,
        hits: filtered.map((call) => ({ call, score: 1, snippets: [{ source: 'Summary', segments: [{ t: call.summary, m: false }] }] })),
      };
    }

    const hits: SearchHit[] = [];
    for (const call of filtered) {
      const terms = new Set<string>();
      let score = 0;
      for (const kw of keywords) {
        const variants = this.variants(kw);
        const fieldScore = this.scoreFields(call, variants, terms);
        score += fieldScore;
      }
      if (score > 0) {
        hits.push({ call, score, snippets: this.snippets(call, [...terms]) });
      }
    }
    hits.sort((a, b) => b.score - a.score);
    return { interpretation: chips, keywords, hits };
  }

  /** Split text into highlighted / plain segments for safe rendering. */
  highlight(text: string, terms: string[]): Segment[] {
    const clean = terms.filter((t) => t.length > 1);
    if (!clean.length) return [{ t: text, m: false }];
    const re = new RegExp(`(${clean.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    return text
      .split(re)
      .filter((p) => p !== '')
      .map((p) => ({ t: p, m: clean.some((t) => t.toLowerCase() === p.toLowerCase()) }));
  }

  private variants(kw: string): string[] {
    const stem = kw.replace(/(ing|ed|es|s)$/u, '');
    const v = new Set([kw, stem.length > 2 ? stem : kw, ...(SYNONYMS[kw] ?? []), ...(SYNONYMS[stem] ?? [])]);
    return [...v];
  }

  private scoreFields(call: Call, variants: string[], terms: Set<string>): number {
    const fields: [string, number][] = [
      [call.callerName, 5],
      [call.category, 3],
      [call.insights.topics.join(' '), 4],
      [call.insights.intent, 2],
      [call.summary, 3],
      [call.insights.keyPoints.join(' '), 3],
      [call.actionItems.map((a) => a.text).join(' '), 3],
      [call.transcript.map((l) => `${l.text} ${l.translation ?? ''}`).join(' '), 1],
    ];
    let best = 0;
    for (const [text, weight] of fields) {
      const lower = text.toLowerCase();
      for (const v of variants) {
        if (lower.includes(v.toLowerCase())) {
          terms.add(v);
          best += weight;
          break;
        }
      }
    }
    return best;
  }

  private snippets(call: Call, terms: string[]): SearchHit['snippets'] {
    const out: SearchHit['snippets'] = [];
    const has = (s: string) => terms.some((t) => s.toLowerCase().includes(t.toLowerCase()));
    if (has(call.summary)) out.push({ source: 'Summary', segments: this.highlight(call.summary, terms) });
    for (const l of call.transcript) {
      if (out.length >= 3) break;
      const text = l.translation && has(l.translation) && !has(l.text) ? l.translation : l.text;
      if (has(text)) out.push({ source: `Transcript · ${l.speaker === 'me' ? 'You' : 'Caller'}`, segments: this.highlight(text, terms) });
    }
    for (const a of call.actionItems) {
      if (out.length >= 4) break;
      if (has(a.text)) out.push({ source: 'Action item', segments: this.highlight(a.text, terms) });
    }
    if (!out.length) out.push({ source: 'Summary', segments: [{ t: call.summary, m: false }] });
    return out;
  }

  private parseFilters(q: string): { filters: Filters; consumed: RegExp[]; chips: string[] } {
    const filters: Filters = {};
    const consumed: RegExp[] = [];
    const chips: string[] = [];
    const take = (re: RegExp, fn: () => void, chip: string) => {
      if (re.test(q)) {
        fn();
        consumed.push(new RegExp(re.source, 'g'));
        chips.push(chip);
      }
    };

    take(/\b(unknown|unsaved|new numbers?|strangers?|unidentified)\b/, () => (filters.known = false), 'Caller: unknown');
    if (filters.known === undefined)
      take(/\b(known|saved contacts?|my contacts?)\b/, () => (filters.known = true), 'Caller: known contact');

    take(/\b(incoming|received)\b/, () => (filters.direction = 'incoming'), 'Direction: incoming');
    take(/\b(outgoing|i called|dialled|dialed)\b/, () => (filters.direction = 'outgoing'), 'Direction: outgoing');
    take(/\bmissed\b/, () => (filters.direction = 'missed'), 'Direction: missed');

    for (const lang of LANGUAGES) {
      const re = new RegExp(`\\b(${LANG_WORDS[lang] ?? lang.toLowerCase()})\\b`);
      take(re, () => (filters.language = lang), `Language: ${lang}`);
    }

    take(/\b(angry|upset|negative|frustrated|unhappy|escalations?|heated)\b/, () => (filters.sentiment = 'negative'), 'Sentiment: negative');
    take(/\b(positive|happy|good news|pleasant)\b/, () => (filters.sentiment = 'positive'), 'Sentiment: positive');

    const day = (offset: number) => {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      d.setHours(0, 0, 0, 0);
      return d;
    };
    take(/\btoday\b/, () => (filters.from = day(0)), 'Date: today');
    take(/\byesterday\b/, () => ((filters.from = day(1)), (filters.to = day(0))), 'Date: yesterday');
    take(/\b(this week|last 7 days|past week|recent(ly)?)\b/, () => (filters.from = day(7)), 'Date: last 7 days');
    take(/\blast week\b/, () => ((filters.from = day(14)), (filters.to = day(7))), 'Date: last week');

    take(/\b(pending|open|unfinished|outstanding)( action items?| tasks?)?\b/, () => (filters.pendingActions = true), 'Has pending action items');
    take(/\b(starred|important|favou?rites?)\b/, () => (filters.starred = true), 'Starred');

    return { filters, consumed, chips };
  }

  private matchesFilters(c: Call, f: Filters): boolean {
    const t = new Date(c.startedAt);
    if (f.direction && c.direction !== f.direction) return false;
    if (f.known !== undefined && c.known !== f.known) return false;
    if (f.language && c.language !== f.language) return false;
    if (f.sentiment && c.insights.sentiment !== f.sentiment) return false;
    if (f.from && t < f.from) return false;
    if (f.to && t >= f.to) return false;
    if (f.pendingActions && !c.actionItems.some((a) => !a.done)) return false;
    if (f.starred && !c.starred) return false;
    return true;
  }
}
