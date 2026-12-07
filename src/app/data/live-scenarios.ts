import { CallerCategory, CallInsights, Language, TranscriptLine, ActionItem } from '../core/models';

/**
 * Scripted calls used by the "Live Call" simulator.
 * In production, lines arrive from the streaming speech-to-text service
 * and the analysis is produced by the LLM.
 */
export interface LiveScenario {
  key: string;
  label: string;
  phone: string;
  language: Language;
  /** What the AI resolves the unknown caller to once enough context is heard */
  identified: { name: string; category: CallerCategory; confidence: number; afterLine: number };
  lines: TranscriptLine[];
  summary: string;
  insights: CallInsights;
  actions: (Pick<ActionItem, 'text' | 'type' | 'owner' | 'priority'> & { dueInDays?: number; dueHour?: number })[];
}

export const LIVE_SCENARIOS: LiveScenario[] = [
  {
    key: 'recruiter',
    label: 'Recruiter (English)',
    phone: '+91 91234 56780',
    language: 'English',
    identified: { name: 'Anjali Mehta · Nimbus Technologies HR', category: 'Business', confidence: 0.88, afterLine: 1 },
    lines: [
      { speaker: 'caller', at: 0, text: 'Hi, is this Nagarjuna? I am Anjali from the HR team at Nimbus Technologies.' },
      { speaker: 'caller', at: 6, text: 'We came across your profile for the Senior Frontend Engineer role. Is this a good time?' },
      { speaker: 'me', at: 12, text: 'Yes, go ahead. Is it a remote role?' },
      { speaker: 'caller', at: 16, text: 'It is hybrid — three days a week at our Hyderabad office in HITEC City.' },
      { speaker: 'me', at: 23, text: 'Okay. What does the interview process look like?' },
      { speaker: 'caller', at: 27, text: 'Two technical rounds on Angular and system design, then a managerial round. Can we do the first one on Tuesday at 11 AM?' },
      { speaker: 'me', at: 37, text: 'Tuesday 11 works. I will send my updated resume today.' },
      { speaker: 'caller', at: 43, text: 'Great, please also share your expected CTC and notice period in the email.' },
      { speaker: 'me', at: 49, text: 'Sure, will do. Thanks Anjali.' },
    ],
    summary:
      'Anjali Mehta from Nimbus Technologies HR called about a Senior Frontend Engineer role (hybrid, 3 days/week at HITEC City). The process has two technical rounds (Angular, system design) and a managerial round. The first interview is set for Tuesday 11 AM. You agreed to email your updated resume today, with expected CTC and notice period.',
    insights: {
      topics: ['Job opportunity', 'Interview', 'Angular'],
      sentiment: 'positive',
      sentimentScore: 0.57,
      intent: 'Recruitment outreach',
      keyPoints: ['Role: Senior Frontend Engineer (hybrid)', 'Interview: Tuesday 11:00 AM', 'Send resume + expected CTC + notice period today'],
      entities: [
        { label: 'Organization', value: 'Nimbus Technologies' },
        { label: 'Location', value: 'HITEC City, Hyderabad' },
        { label: 'Date', value: 'Tuesday 11:00 AM' },
      ],
    },
    actions: [
      { text: 'Email updated resume to Anjali (with expected CTC & notice period)', type: 'commitment', owner: 'me', priority: 'high', dueInDays: 0, dueHour: 21 },
      { text: 'Technical interview round 1 — Nimbus Technologies', type: 'deadline', owner: 'me', priority: 'high', dueInDays: 1, dueHour: 11 },
      { text: 'Prepare Angular & system design topics', type: 'task', owner: 'me', priority: 'medium', dueInDays: 1, dueHour: 9 },
    ],
  },
  {
    key: 'association',
    label: 'Apartment association (Telugu)',
    phone: '+91 99631 24680',
    language: 'Telugu',
    identified: { name: 'Suresh · Green Meadows Apartment Association', category: 'Business', confidence: 0.84, afterLine: 0 },
    lines: [
      { speaker: 'caller', at: 0, text: 'నమస్కారం సార్, నేను సురేష్, Green Meadows అసోసియేషన్ సెక్రటరీ ని.', translation: 'Hello sir, I am Suresh, secretary of the Green Meadows association.' },
      { speaker: 'me', at: 6, text: 'నమస్కారం సురేష్ గారు, చెప్పండి.', translation: 'Hello Suresh garu, please go ahead.' },
      { speaker: 'caller', at: 10, text: 'ఈ ఆదివారం ఉదయం 10 గంటలకి general body meeting ఉంది. Lift replacement గురించి నిర్ణయం తీసుకుంటాం.', translation: 'There is a general body meeting this Sunday at 10 AM. We will decide on the lift replacement.' },
      { speaker: 'me', at: 20, text: 'సరే, నేను వస్తాను. ఖర్చు ఎంత అవుతుంది?', translation: 'Okay, I will come. How much will it cost?' },
      { speaker: 'caller', at: 25, text: 'ఒక్కో flat కి సుమారు 18,000 రూపాయలు. అలాగే maintenance 3,500 ఈ నెల 10 లోపు కట్టండి.', translation: 'About ₹18,000 per flat. Also please pay the ₹3,500 maintenance before the 10th of this month.' },
      { speaker: 'me', at: 36, text: 'సరే, ఈరోజే UPI లో కడతాను.', translation: 'Okay, I will pay via UPI today itself.' },
    ],
    summary:
      'Suresh, secretary of the Green Meadows Apartment Association, invited you to the general body meeting this Sunday at 10 AM to decide on lift replacement (≈₹18,000 per flat). He also reminded you to pay ₹3,500 maintenance before the 10th — you committed to pay via UPI today.',
    insights: {
      topics: ['Apartment association', 'Maintenance', 'Lift replacement'],
      sentiment: 'neutral',
      sentimentScore: 0.25,
      intent: 'Community notice',
      keyPoints: ['GBM: Sunday 10 AM', 'Lift replacement ≈ ₹18,000 per flat', 'Pay ₹3,500 maintenance before the 10th'],
      entities: [
        { label: 'Organization', value: 'Green Meadows Association' },
        { label: 'Amount', value: '₹3,500' },
        { label: 'Date', value: 'Sunday 10:00 AM' },
      ],
    },
    actions: [
      { text: 'Pay ₹3,500 maintenance via UPI', type: 'commitment', owner: 'me', priority: 'high', dueInDays: 0, dueHour: 20 },
      { text: 'Attend association general body meeting', type: 'commitment', owner: 'me', priority: 'medium', dueInDays: 6, dueHour: 10 },
    ],
  },
  {
    key: 'service',
    label: 'Car service centre (Hindi)',
    phone: '+91 88860 13579',
    language: 'Hindi',
    identified: { name: 'Rohit · AutoCare Service Centre', category: 'Business', confidence: 0.9, afterLine: 0 },
    lines: [
      { speaker: 'caller', at: 0, text: 'नमस्ते सर, मैं रोहित, AutoCare सर्विस सेंटर से।', translation: 'Hello sir, I am Rohit from AutoCare Service Centre.' },
      { speaker: 'caller', at: 5, text: 'आपकी गाड़ी की सर्विस हो गई है, लेकिन ब्रेक पैड बदलने पड़ेंगे।', translation: 'Your car\'s service is done, but the brake pads need to be replaced.' },
      { speaker: 'me', at: 12, text: 'कितना खर्चा आएगा?', translation: 'How much will it cost?' },
      { speaker: 'caller', at: 15, text: 'ब्रेक पैड के साथ कुल बिल 7,800 रुपये होगा। शाम 6 बजे तक गाड़ी तैयार हो जाएगी।', translation: 'Including brake pads the total bill will be ₹7,800. The car will be ready by 6 PM.' },
      { speaker: 'me', at: 25, text: 'ठीक है, बदल दीजिए। मैं 6:30 बजे तक आ जाऊँगा।', translation: 'Okay, go ahead and replace them. I will come by 6:30.' },
    ],
    summary:
      'Rohit from AutoCare Service Centre reported that your car\'s service is complete but the brake pads need replacing. The total bill is ₹7,800 and the car will be ready by 6 PM. You approved the replacement and will pick up the car by 6:30 PM.',
    insights: {
      topics: ['Car service', 'Brake pads', 'Pickup'],
      sentiment: 'neutral',
      sentimentScore: 0.18,
      intent: 'Service approval',
      keyPoints: ['Brake pads replacement approved', 'Total bill ₹7,800', 'Pickup by 6:30 PM today'],
      entities: [
        { label: 'Organization', value: 'AutoCare Service Centre' },
        { label: 'Amount', value: '₹7,800' },
        { label: 'Time', value: '6:30 PM' },
      ],
    },
    actions: [
      { text: 'Pick up car from AutoCare (bill ₹7,800)', type: 'commitment', owner: 'me', priority: 'high', dueInDays: 0, dueHour: 18 },
    ],
  },
];
