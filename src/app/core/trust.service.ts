import { Injectable } from '@angular/core';
import { Call, Language, TranscriptLine, Trust } from './models';
import { VERIFIED_BUSINESSES, VerifiedBusiness, businessByNumber, digits } from '../data/verified-businesses';
import { LANG_TAGS, SpeechSegment } from './tts.service';

/**
 * Crowd-sourced spam reports (demo data). In production: your spam-reporting backend,
 * fed by user reports, DND complaints and operator data.
 */
export const SPAM_REPORTS: Record<string, number> = {
  '911402233445': 1284,
  '911404567890': 2310,
  '919988776655': 412,
};

export interface TrustLookup {
  trust: Exclude<Trust, 'scam'>;
  reason: string;
  business?: VerifiedBusiness;
  reports?: number;
}

export interface ScamScan {
  scam: boolean;
  /** Human-readable signals, strongest first */
  signals: string[];
}

interface Rule {
  label: string;
  strong: boolean;
  /** Matched against the caller's line and its English translation */
  re: RegExp[];
}

/**
 * Scam signals. Matched on the caller's words in the original language and in the English
 * translation, so the same rule works for English and Bahasa. In production the LLM also
 * scores the call; these rules give an instant, explainable alert during the call.
 */
const RULES: Rule[] = [
  {
    label: 'Asked for an OTP / PIN / CVV',
    strong: true,
    re: [
      // "pin" only as a secret, not a map / location pin
      /\b(share|tell|give|read|send|say|confirm|provide|forward)\b[^.?!]{0,40}(\b(otp|one[- ]time password|verification code|cvv|password)\b|(?<!(location|map|drop)\s)\bpin\b)/i,
      /(\b(otp|cvv|verification code)\b|(?<!(location|map|drop)\s)\bpin\b)[^.?!]{0,30}\b(share|tell me|send|read out|give)\b/i,
      /\b(sebutkan|berikan|kirim|kirimkan|bacakan|beritahu|bagikan)\b[^.?!]{0,30}\b(kode|otp|pin|cvv)\b/i,
    ],
  },
  {
    label: 'Threatened to block an account / card / SIM',
    strong: true,
    re: [
      /\b(account|card|sim|kyc|number)\b[^.?!]{0,40}\b(will be |gets? |be )?(blocked|suspended|deactivated|frozen|closed|disconnected)\b/i,
      /\b(rekening|kartu|akun|sim)\b[^.?!]{0,40}\b(diblokir|ditutup|dinonaktifkan|dibekukan)\b/i,
    ],
  },
  {
    label: 'Asked to install a remote-access app',
    strong: true,
    re: [/\b(anydesk|teamviewer|quick ?support|rustdesk|screen ?shar\w*|remote access)\b/i],
  },
  {
    label: 'Asked for money to release, unlock or avoid something',
    strong: true,
    re: [
      /\b(pay|transfer|deposit|send)\b[^.?!]{0,50}\b(release|unlock|customs|clearance|avoid|penalty|fine|reactivate)\b/i,
      /\b(transfer|bayar|kirim uang)\b[^.?!]{0,50}\b(bea cukai|melepas|membuka|denda)\b/i,
    ],
  },
  {
    label: 'Police / arrest / "digital arrest" threat',
    strong: true,
    re: [
      /\b(digital arrest|arrest warrant|police case|cyber ?crime cell|narcotics|money laundering case)\b/i,
      /\b(ditangkap|surat penangkapan|kasus polisi|pencucian uang|narkoba)\b/i,
    ],
  },
  {
    label: 'Prize, lottery or lucky-draw claim',
    strong: true,
    re: [
      /\b(lottery|lucky draw|you (have )?won|jackpot|gift voucher worth)\b/i,
      /\b(undian berhadiah|menang undian|anda (telah )?memenangkan|hadiah (uang|mobil|motor))\b/i,
    ],
  },
];

/** Spoken announcements, by language. {name} = business name. */
const ANNOUNCE: Record<'verified' | 'spam' | 'scam', Record<Language, string>> = {
  verified: {
    English: 'Verified call from {name}.',
    Bahasa: 'Panggilan terverifikasi dari {name}.',
  },
  spam: {
    English: 'Warning: likely spam call.',
    Bahasa: 'Peringatan: kemungkinan panggilan spam.',
  },
  scam: {
    English: 'Warning: this caller may be a scammer. Do not share your OTP, PIN or card details.',
    Bahasa: 'Peringatan: penelepon ini mungkin penipu. Jangan bagikan OTP, PIN, atau data kartu Anda.',
  },
};

export { trustOf } from './models';

@Injectable({ providedIn: 'root' })
export class TrustService {
  /** Before the call is answered: registry, contacts and spam reports. */
  lookup(phone: string, contactName?: string): TrustLookup {
    const business = businessByNumber(phone);
    if (business) return { trust: 'verified', business, reason: `Verified business · ${business.verificationId}` };
    if (contactName) return { trust: 'verified', reason: 'Saved contact' };

    const d = digits(phone);
    const national = d.startsWith('91') && d.length === 12 ? d.slice(2) : d;
    const reports = SPAM_REPORTS[d] ?? 0;
    if (national.startsWith('140')) {
      return { trust: 'spam', reports, reason: `Promotional number series 140${reports ? ` · ${reports.toLocaleString('en-IN')} spam reports` : ''}` };
    }
    if (reports >= 50) return { trust: 'spam', reports, reason: `${reports.toLocaleString('en-IN')} spam reports` };
    return { trust: 'unverified', reports, reason: reports ? `${reports} spam reports (below threshold)` : 'Not in contacts or business registry · no spam reports' };
  }

  /** During / after the call: scam signals in what the caller said. */
  scan(lines: Pick<TranscriptLine, 'speaker' | 'text' | 'translation'>[], phone: string): ScamScan {
    const caller = lines.filter((l) => l.speaker === 'caller');
    const found = new Map<string, boolean>();
    for (const l of caller) {
      const texts = [l.text, l.translation ?? ''];
      for (const r of RULES) {
        if (!found.has(r.label) && r.re.some((re) => texts.some((t) => re.test(t)))) found.set(r.label, r.strong);
      }
    }
    // Claims to be a verified business, but calls from a number that business never registered.
    const registered = businessByNumber(phone);
    for (const b of VERIFIED_BUSINESSES) {
      if (b === registered) continue;
      const claims = (t: string) => b.brandTerms.some((term) => t.toLowerCase().includes(term.toLowerCase()));
      if (caller.some((l) => claims(l.text) || claims(l.translation ?? ''))) {
        found.set(`Claims to be ${b.name}, but this number is not registered to ${b.name}`, false);
      }
    }
    const signals = [...found.entries()].sort((a, b) => Number(b[1]) - Number(a[1])).map(([label]) => label);
    return { scam: [...found.values()].some(Boolean), signals };
  }

  /** Final trust for a finished call. */
  classify(phone: string, lines: TranscriptLine[], contactName?: string): { trust: Trust; reason: string; signals: string[]; business?: VerifiedBusiness } {
    const pre = this.lookup(phone, contactName);
    const s = this.scan(lines, phone);
    if (s.scam) {
      const extra = pre.business ? ` (${pre.business.name} never asks for this: possible number spoofing)` : '';
      return { trust: 'scam', reason: `Scam signals: ${s.signals[0]}${extra}`, signals: s.signals, business: pre.business };
    }
    return { ...pre, signals: s.signals };
  }

  /** What text-to-speech says when a call rings, or when a scam is detected. */
  announcement(kind: 'verified' | 'spam' | 'scam', lang: Language, business?: VerifiedBusiness): SpeechSegment {
    const text =
      (kind === 'verified' && business?.greeting[lang]) || ANNOUNCE[kind][lang].replace('{name}', business?.name ?? '');
    const english = (kind === 'verified' && business?.greeting.English) || ANNOUNCE[kind].English.replace('{name}', business?.name ?? '');
    return { text, lang: LANG_TAGS[lang], fallback: english, speaker: business?.voice.sarvamSpeaker };
  }
}
