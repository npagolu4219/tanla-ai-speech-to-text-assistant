import { Language } from '../core/models';

/**
 * Verified business registry, with the instructions each business preloads.
 *
 * A business is verified once (KYC, brand and number ownership checks). It then preloads:
 *  - the numbers it calls from
 *  - why it calls (allowed purposes) and what it never asks for
 *  - a spoken greeting per language, played by text-to-speech when its call rings
 *  - LLM instructions, added to the system prompt when a call from it is summarised
 *
 * In production this list comes from your backend (e.g. GET /api/businesses?since=…) and is
 * cached on the device, so lookups work before the call is answered and while offline.
 * All businesses below are fictional demo data.
 */
export interface VerifiedBusiness {
  id: string;
  name: string;
  /** Words a caller would use to claim to be this business (used to spot impersonation). */
  brandTerms: string[];
  /** Registry / verification certificate id */
  verificationId: string;
  verifiedOn: string;
  category: 'Bank / Finance' | 'Delivery' | 'Business';
  /** Numbers the business is registered to call from (as displayed, compared digits-only). */
  numbers: string[];
  purposes: string[];
  /** Things this business never asks for on a call; asking for them is treated as a scam signal. */
  neverAsks: string[];
  languages: Language[];
  /** Spoken greeting by language, played when the call rings. Falls back to a generic line. */
  greeting: Partial<Record<Language, string>>;
  /** Text-to-speech voice for the greeting. Sarvam Bulbul voices English only here (it has no Bahasa voice). */
  voice: { sarvamSpeaker?: string };
  /** Preloaded LLM instructions (added to the system prompt for this business's calls). */
  instructions: string;
}

export const VERIFIED_BUSINESSES: VerifiedBusiness[] = [
  {
    id: 'citybank',
    name: 'City Bank',
    brandTerms: ['City Bank'],
    verificationId: 'TVB-IN-000142',
    verifiedOn: '2026-03-14',
    category: 'Bank / Finance',
    numbers: ['+91 80950 33221', '+91 80 4718 2000'],
    purposes: ['Home-loan status and documents', 'EMI reminders', 'Credit-card service'],
    neverAsks: ['OTP', 'PIN', 'CVV', 'full card number', 'net-banking password', 'remote-access apps (AnyDesk, TeamViewer)'],
    languages: ['English'],
    greeting: {
      English: 'Verified call from City Bank. The bank will never ask for your OTP or PIN.',
      Bahasa: 'Panggilan terverifikasi dari City Bank. Bank tidak pernah meminta OTP atau PIN Anda.',
    },
    voice: { sarvamSpeaker: 'ritu' },
    instructions: [
      'The caller is City Bank (verified business TVB-IN-000142).',
      'Allowed call purposes: home-loan status and documents, EMI reminders, credit-card service.',
      'City Bank never asks for OTP, PIN, CVV, full card number, net-banking password or remote-access apps. If the caller asks for any of these, set "policyViolation" to true and say so in the summary.',
      'Always extract: loan or card reference numbers, amounts in ₹, due dates, and documents requested.',
      'Write the summary for the customer, in plain English, at most 4 sentences.',
    ].join('\n'),
  },
  {
    id: 'quickship',
    name: 'QuickShip Logistics',
    brandTerms: ['QuickShip'],
    verificationId: 'TVB-IN-000377',
    verifiedOn: '2026-05-02',
    category: 'Delivery',
    numbers: ['+91 70123 45678'],
    purposes: ['Delivery scheduling', 'Address confirmation'],
    neverAsks: ['payment to release a parcel', 'card details', 'remote-access apps'],
    languages: ['English'],
    greeting: {
      English: 'Verified call from QuickShip Logistics, about a delivery.',
    },
    voice: { sarvamSpeaker: 'aditya' },
    instructions: [
      'The caller is QuickShip Logistics (verified business TVB-IN-000377).',
      'Allowed call purposes: delivery scheduling and address confirmation. A delivery OTP is only shown to the agent at the door, never read out on a call.',
      'Extract: delivery time window, fallback instructions, tracking id if mentioned.',
    ].join('\n'),
  },
  {
    id: 'kilat',
    name: 'Kilat Express',
    brandTerms: ['Kilat Express', 'Kilat'],
    verificationId: 'TVB-ID-000058',
    verifiedOn: '2026-08-21',
    category: 'Delivery',
    numbers: ['+62 21 5099 1234'],
    purposes: ['Pengiriman paket (parcel delivery)', 'Konfirmasi alamat (address confirmation)'],
    neverAsks: ['kode OTP', 'PIN', 'transfer uang untuk melepas paket (payment to release a parcel)'],
    languages: ['Bahasa', 'English'],
    greeting: {
      Bahasa: 'Panggilan terverifikasi dari Kilat Express, tentang pengiriman paket Anda.',
      English: 'Verified call from Kilat Express, about your parcel delivery.',
    },
    // Sarvam Bulbul has no Bahasa voice: Bahasa is spoken by the browser / Google / Azure voice instead.
    voice: {},
    instructions: [
      'The caller is Kilat Express, an Indonesian courier (verified business TVB-ID-000058).',
      'The conversation is in Bahasa Indonesia. Write the summary and action items in English, and keep Indonesian names and addresses as spoken.',
      'Kilat Express never asks for OTP codes, PINs or money transfers to release a parcel.',
    ].join('\n'),
  },
];

/** Digits only, so "+91 80950 33221" and "918095033221" match. */
export const digits = (phone: string) => phone.replace(/\D/g, '');

export function businessByNumber(phone: string): VerifiedBusiness | undefined {
  const d = digits(phone);
  return VERIFIED_BUSINESSES.find((b) => b.numbers.some((n) => digits(n) === d));
}

export function businessById(id?: string): VerifiedBusiness | undefined {
  return id ? VERIFIED_BUSINESSES.find((b) => b.id === id) : undefined;
}
