import { CallerCategory, CallInsights, Language, TranscriptLine, ActionItem, Trust } from '../core/models';

/**
 * Scripted calls used by the "Live Call" simulator: one per call type
 * (verified, unverified, scam, spam).
 *
 * The trust level is NOT read from here at runtime: the simulator works it out the same way
 * production would, from the business registry and spam reports (before answering) and from
 * scam signals in the transcript (during the call). `trust` here is the expected result,
 * used for labels and tests.
 *
 * In production, lines arrive from the streaming speech-to-text service
 * and the analysis is produced by the LLM.
 */
export interface LiveScenario {
  key: string;
  label: string;
  trust: Trust;
  phone: string;
  language: Language;
  /** What the AI resolves the caller to once enough context is heard */
  identified: { name: string; category: CallerCategory; confidence: number; afterLine: number };
  lines: TranscriptLine[];
  summary: string;
  insights: CallInsights;
  actions: (Pick<ActionItem, 'text' | 'type' | 'owner' | 'priority'> & { dueInDays?: number; dueHour?: number })[];
}

export const LIVE_SCENARIOS: LiveScenario[] = [
  {
    key: 'verified',
    label: 'Verified business',
    trust: 'verified',
    phone: '+91 80 4718 2000',
    language: 'English',
    identified: { name: 'Karthik · City Bank', category: 'Bank / Finance', confidence: 1, afterLine: 0 },
    lines: [
      { speaker: 'caller', at: 0, text: 'Good afternoon, this is Karthik from City Bank. Am I speaking with Nagarjuna?' },
      { speaker: 'me', at: 5, text: 'Yes, speaking.' },
      { speaker: 'caller', at: 8, text: 'This is a reminder that your home-loan EMI of ₹48,250 is due on the 5th. Your account balance is a little short right now.' },
      { speaker: 'me', at: 17, text: 'Okay, I will transfer the money by tomorrow evening.' },
      { speaker: 'caller', at: 22, text: 'Thank you. You can also enable auto-debit in the City Bank app under Loans. We will never ask you for an OTP on a call.' },
      { speaker: 'me', at: 31, text: 'Got it. I will set up auto-debit as well.' },
      { speaker: 'caller', at: 35, text: 'Great. Have a good day.' },
    ],
    summary:
      'Karthik from City Bank (verified business) reminded you that your home-loan EMI of ₹48,250 is due on the 5th and your account balance is short. You committed to transfer the money by tomorrow evening and to enable auto-debit in the City Bank app.',
    insights: {
      topics: ['Home loan', 'EMI reminder', 'Auto-debit'],
      sentiment: 'neutral',
      sentimentScore: 0.22,
      intent: 'EMI reminder',
      keyPoints: ['EMI ₹48,250 due on the 5th', 'Balance currently short', 'Enable auto-debit in the app'],
      entities: [
        { label: 'Organization', value: 'City Bank' },
        { label: 'Amount', value: '₹48,250' },
        { label: 'Due', value: '5th of the month' },
      ],
    },
    actions: [
      { text: 'Transfer ₹48,250 for the home-loan EMI', type: 'commitment', owner: 'me', priority: 'high', dueInDays: 1, dueHour: 20 },
      { text: 'Enable EMI auto-debit in the City Bank app', type: 'task', owner: 'me', priority: 'medium', dueInDays: 2, dueHour: 12 },
    ],
  },
  {
    key: 'unverified',
    label: 'Unverified caller',
    trust: 'unverified',
    phone: '+62 812 3456 7890',
    language: 'Bahasa',
    identified: { name: 'Budi Santoso · property agent', category: 'Business', confidence: 0.81, afterLine: 0 },
    lines: [
      { speaker: 'caller', at: 0, text: 'Halo, selamat siang. Saya Budi, agen properti. Anda kemarin menanyakan apartemen di Kemang, ya?', translation: 'Hello, good afternoon. I am Budi, a property agent. You asked about the apartment in Kemang yesterday, right?' },
      { speaker: 'me', at: 7, text: 'Iya, betul. Apakah masih tersedia?', translation: 'Yes, that\'s right. Is it still available?' },
      { speaker: 'caller', at: 11, text: 'Masih. Harga sewanya delapan juta per bulan, termasuk biaya pengelolaan.', translation: 'It is. The rent is eight million rupiah per month, including the service charge.' },
      { speaker: 'me', at: 18, text: 'Bisa saya lihat unitnya hari Sabtu?', translation: 'Can I view the unit on Saturday?' },
      { speaker: 'caller', at: 22, text: 'Bisa, hari Sabtu jam sepuluh pagi. Saya kirim lokasinya lewat WhatsApp.', translation: 'Yes, Saturday at ten in the morning. I will send the location on WhatsApp.' },
      { speaker: 'me', at: 29, text: 'Baik, terima kasih Pak Budi.', translation: 'Okay, thank you Mr Budi.' },
    ],
    summary:
      'Budi Santoso, a property agent calling from an unverified number, confirmed the Kemang apartment is still available at Rp 8 million per month including the service charge. A viewing is set for Saturday at 10 AM, and he will send the location on WhatsApp.',
    insights: {
      topics: ['Apartment rental', 'Viewing', 'Kemang'],
      sentiment: 'positive',
      sentimentScore: 0.41,
      intent: 'Rental enquiry follow-up',
      keyPoints: ['Rent Rp 8 juta / month incl. service charge', 'Viewing: Saturday 10 AM', 'Location to come on WhatsApp'],
      entities: [
        { label: 'Person', value: 'Budi Santoso' },
        { label: 'Location', value: 'Kemang, Jakarta' },
        { label: 'Amount', value: 'Rp 8,000,000 / month' },
      ],
    },
    actions: [
      { text: 'Apartment viewing in Kemang with Budi (Saturday 10 AM)', type: 'commitment', owner: 'me', priority: 'medium', dueInDays: 3, dueHour: 10 },
      { text: 'Budi to send the location on WhatsApp', type: 'follow-up', owner: 'caller', priority: 'low' },
    ],
  },
  {
    key: 'scam',
    label: 'Scam call',
    trust: 'scam',
    phone: '+62 813 9876 5432',
    language: 'Bahasa',
    identified: { name: 'Fraud caller posing as Kilat Express', category: 'Suspected Spam', confidence: 0.96, afterLine: 3 },
    lines: [
      { speaker: 'caller', at: 0, text: 'Selamat sore, saya dari Kilat Express. Paket Anda tertahan di gudang kami.', translation: 'Good afternoon, I am from Kilat Express. Your parcel is being held at our warehouse.' },
      { speaker: 'caller', at: 6, text: 'Paket Anda berisi barang berharga, jadi ada biaya yang harus diselesaikan.', translation: 'Your parcel contains valuables, so there is a fee to settle.' },
      { speaker: 'me', at: 12, text: 'Saya tidak memesan barang berharga. Biayanya berapa?', translation: 'I did not order anything valuable. How much is the fee?' },
      { speaker: 'caller', at: 17, text: 'Satu setengah juta. Saya kirim kode ke HP Anda, tolong sebutkan kode OTP-nya untuk verifikasi.', translation: 'One and a half million. I am sending a code to your phone; please read out the OTP code for verification.' },
      { speaker: 'me', at: 25, text: 'Kilat Express tidak pernah meminta OTP. Saya akan cek di aplikasi resmi.', translation: 'Kilat Express never asks for an OTP. I will check in the official app.' },
      { speaker: 'caller', at: 31, text: 'Kalau tidak dibayar hari ini, paketnya dikembalikan dan rekening Anda diblokir.', translation: 'If it is not paid today, the parcel will be returned and your account will be blocked.' },
      { speaker: 'me', at: 38, text: 'Saya tutup teleponnya.', translation: 'I am hanging up.' },
    ],
    summary:
      'A caller claiming to be from Kilat Express, from a number not registered to Kilat Express, said your parcel was held over a Rp 1.5 million fee, asked you to read out an OTP, then threatened that your account would be blocked. You refused and hung up. This is a scam: report the number and check your parcel in the official Kilat Express app.',
    insights: {
      topics: ['Parcel', 'OTP request', 'Fraud'],
      sentiment: 'negative',
      sentimentScore: -0.85,
      intent: 'Impersonation / OTP fraud',
      keyPoints: ['Claimed to be Kilat Express from an unregistered number', 'Asked you to read out an OTP: refused', 'Threatened to block your account'],
      entities: [
        { label: 'Claimed organisation', value: 'Kilat Express' },
        { label: 'Amount', value: 'Rp 1,500,000' },
        { label: 'Risk', value: 'OTP request, account-block threat' },
      ],
    },
    actions: [
      { text: 'Report and block +62 813 9876 5432 with your mobile operator', type: 'task', owner: 'me', priority: 'high', dueInDays: 0, dueHour: 22 },
      { text: 'Check the parcel status in the official Kilat Express app', type: 'task', owner: 'me', priority: 'medium', dueInDays: 0, dueHour: 21 },
    ],
  },
  {
    key: 'spam',
    label: 'Spam call',
    trust: 'spam',
    phone: '+91 14022 33445',
    language: 'English',
    identified: { name: 'Loan telemarketer', category: 'Telemarketing', confidence: 0.95, afterLine: 0 },
    lines: [
      { speaker: 'caller', at: 0, text: 'Hello sir, there is a special offer for you: a pre-approved personal loan of up to five lakh rupees.' },
      { speaker: 'me', at: 8, text: 'I do not need a loan.' },
      { speaker: 'caller', at: 11, text: 'Sir, the interest is very low and there is no processing fee. Just listen for one minute.' },
      { speaker: 'me', at: 18, text: 'No. Please remove my number from your list.' },
      { speaker: 'caller', at: 24, text: 'Okay sir, thank you.' },
    ],
    summary:
      'Unsolicited personal-loan telemarketing call from a promotional (140-series) number with 1,284 spam reports. The caller pitched a "pre-approved" loan of up to ₹5 lakh; you declined and asked to be removed from their list.',
    insights: {
      topics: ['Personal loan', 'Telemarketing'],
      sentiment: 'negative',
      sentimentScore: -0.48,
      intent: 'Unsolicited sales',
      keyPoints: ['Pre-approved loan pitch, up to ₹5 lakh', 'You declined', 'Asked to be removed from the list'],
      entities: [
        { label: 'Number series', value: '140 (promotional)' },
        { label: 'Spam reports', value: '1,284' },
      ],
    },
    actions: [
      { text: 'Block the number and set DND preferences (SMS 1909 / TRAI DND app)', type: 'task', owner: 'me', priority: 'low' },
    ],
  },
];
