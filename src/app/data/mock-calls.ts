import { ActionItem, Call } from '../core/models';

/**
 * Dummy data for local development.
 * Dates are generated relative to "now" so the demo always looks fresh.
 * Replace with an API-backed repository when the backend is ready.
 */

function at(daysAgo: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function dueIn(days: number, hour = 18, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

type ItemSeed = Pick<ActionItem, 'text' | 'type' | 'owner' | 'priority'> & Partial<Pick<ActionItem, 'due' | 'done' | 'reminder'>>;

export function items(callId: string, list: ItemSeed[]): ActionItem[] {
  return list.map((a, i) => ({
    id: `${callId}-a${i + 1}`,
    callId,
    done: false,
    reminder: !!a.due,
    ...a,
  }));
}

export { dueIn };

export const MOCK_CALLS: Call[] = [
  // 1 ─ Unknown caller, identified from context (real estate)
  {
    id: 'c1001',
    phone: '+91 98765 43210',
    callerName: 'Rahul Verma · Sunrise Realty',
    known: false,
    category: 'Business',
    identifiedBy: 'Inferred from conversation',
    confidence: 0.86,
    direction: 'incoming',
    startedAt: at(0, 10, 42),
    durationSec: 214,
    language: 'English',
    recorded: true,
    consent: true,
    transcript: [
      { speaker: 'caller', at: 0, text: 'Hello, am I speaking with Mr. Nagarjuna?' },
      { speaker: 'me', at: 4, text: 'Yes, speaking. Who is this?' },
      { speaker: 'caller', at: 7, text: 'This is Rahul Verma from Sunrise Realty. You had enquired about the 3BHK apartments in Kokapet last week.' },
      { speaker: 'me', at: 18, text: 'Right, I filled a form online. What is the current price for the east-facing units?' },
      { speaker: 'caller', at: 26, text: 'East-facing units on floors 8 to 12 are at 1.42 crore, including car parking. There is a festive discount of 3 lakh until the 20th.' },
      { speaker: 'me', at: 45, text: 'Okay. Can I visit the site this weekend?' },
      { speaker: 'caller', at: 50, text: 'Sure, Saturday at 11 AM works. I will send the location pin and the brochure on WhatsApp right after this call.' },
      { speaker: 'me', at: 62, text: 'Great. I will bring my wife along. Do I need any documents for the booking?' },
      { speaker: 'caller', at: 70, text: 'For blocking a unit you need PAN, Aadhaar and a cheque of 2 lakh. Please carry copies of PAN and Aadhaar.' },
      { speaker: 'me', at: 84, text: 'Fine. I will also check home-loan eligibility with my bank before Saturday.' },
      { speaker: 'caller', at: 92, text: 'Perfect. We have tie-ups with three banks, I can share those details too. See you on Saturday.' },
    ],
    summary:
      'Rahul Verma from Sunrise Realty followed up on your online enquiry for 3BHK apartments in Kokapet. East-facing units (floors 8–12) are priced at ₹1.42 Cr with a ₹3 L festive discount valid until the 20th. A site visit is scheduled for Saturday 11 AM. Booking requires PAN, Aadhaar and a ₹2 L cheque.',
    insights: {
      topics: ['Real estate', 'Site visit', 'Pricing', 'Home loan'],
      sentiment: 'positive',
      sentimentScore: 0.62,
      intent: 'Sales follow-up',
      keyPoints: [
        'Price: ₹1.42 Cr incl. car parking (east-facing, floors 8–12)',
        'Festive discount ₹3 L valid until the 20th',
        'Site visit: Saturday, 11:00 AM',
        'Booking amount ₹2 L + PAN & Aadhaar copies',
      ],
      entities: [
        { label: 'Organization', value: 'Sunrise Realty' },
        { label: 'Location', value: 'Kokapet, Hyderabad' },
        { label: 'Amount', value: '₹1.42 Cr' },
        { label: 'Date', value: 'Saturday 11:00 AM' },
      ],
    },
    actionItems: items('c1001', [
      { text: 'Attend site visit at Sunrise Realty, Kokapet', type: 'commitment', owner: 'me', priority: 'high', due: dueIn(5, 11) },
      { text: 'Carry PAN & Aadhaar copies for booking', type: 'task', owner: 'me', priority: 'medium', due: dueIn(5, 9) },
      { text: 'Check home-loan eligibility with bank', type: 'task', owner: 'me', priority: 'medium', due: dueIn(4, 17) },
      { text: 'Rahul to share location pin, brochure & bank tie-ups on WhatsApp', type: 'follow-up', owner: 'caller', priority: 'low' },
    ]),
  },

  // 2 ─ Known contact, work call (English)
  {
    id: 'c1002',
    phone: '+91 99000 11223',
    callerName: 'Priya Sharma',
    known: true,
    category: 'Contact',
    identifiedBy: 'Saved contact',
    confidence: 1,
    direction: 'outgoing',
    startedAt: at(0, 9, 15),
    durationSec: 486,
    language: 'English',
    recorded: true,
    consent: true,
    starred: true,
    transcript: [
      { speaker: 'me', at: 0, text: 'Hi Priya, calling about the Q4 A2P messaging rollout for the retail client.' },
      { speaker: 'caller', at: 6, text: 'Hi! Yes, leadership wants the proposal deck by Wednesday. Are the throughput numbers ready?' },
      { speaker: 'me', at: 14, text: 'Almost. We tested 4,500 messages per second on the new gateway, with p95 delivery under 3 seconds.' },
      { speaker: 'caller', at: 25, text: 'That is good. Add a slide on DLT template compliance — the client was specifically worried about that.' },
      { speaker: 'me', at: 34, text: 'Sure, I will add a compliance slide and a scrubbing-flow diagram.' },
      { speaker: 'caller', at: 41, text: 'Also, can you set up a call with the operations team on Thursday to discuss failover?' },
      { speaker: 'me', at: 49, text: 'Yes, I will block Thursday 3 PM and invite Vikram as well.' },
      { speaker: 'caller', at: 56, text: 'Perfect. And please share the cost estimate with finance before Friday.' },
      { speaker: 'me', at: 63, text: 'Noted. Deck by Wednesday, ops call Thursday, cost estimate before Friday.' },
    ],
    summary:
      'Discussion with Priya on the Q4 A2P messaging rollout for a retail client. Gateway tests show 4,500 msg/s with p95 delivery under 3 s. Priya asked for a DLT compliance slide, an ops failover call on Thursday, and a cost estimate for finance before Friday. The proposal deck is due Wednesday.',
    insights: {
      topics: ['A2P messaging', 'Proposal', 'DLT compliance', 'Failover'],
      sentiment: 'positive',
      sentimentScore: 0.48,
      intent: 'Project coordination',
      keyPoints: [
        'Gateway throughput: 4,500 msg/s, p95 < 3 s',
        'Add DLT template compliance slide',
        'Ops failover call — Thursday 3 PM',
        'Cost estimate to finance before Friday',
      ],
      entities: [
        { label: 'Person', value: 'Priya Sharma' },
        { label: 'Person', value: 'Vikram' },
        { label: 'Metric', value: '4,500 msg/s' },
        { label: 'Deadline', value: 'Wednesday' },
      ],
    },
    actionItems: items('c1002', [
      { text: 'Send Q4 proposal deck to Priya', type: 'deadline', owner: 'me', priority: 'high', due: dueIn(2, 18) },
      { text: 'Add DLT compliance slide & scrubbing-flow diagram', type: 'task', owner: 'me', priority: 'high', due: dueIn(1, 17) },
      { text: 'Schedule ops failover call (Thu 3 PM) & invite Vikram', type: 'commitment', owner: 'me', priority: 'medium', due: dueIn(3, 15) },
      { text: 'Share cost estimate with finance', type: 'deadline', owner: 'me', priority: 'medium', due: dueIn(4, 12) },
    ]),
  },

  // 3 ─ Unknown, delivery (Hindi)
  {
    id: 'c1003',
    phone: '+91 70123 45678',
    callerName: 'Delivery Agent · QuickShip',
    known: false,
    category: 'Delivery',
    identifiedBy: 'Inferred from conversation',
    confidence: 0.91,
    direction: 'incoming',
    startedAt: at(1, 13, 5),
    durationSec: 72,
    language: 'Hindi',
    recorded: true,
    consent: true,
    transcript: [
      { speaker: 'caller', at: 0, text: 'नमस्ते सर, मैं QuickShip से बोल रहा हूँ। आपका पार्सल आया है।', translation: 'Hello sir, I am calling from QuickShip. Your parcel has arrived.' },
      { speaker: 'me', at: 5, text: 'हाँ, मैं अभी ऑफिस में हूँ। शाम को डिलीवर कर सकते हैं?', translation: 'Yes, I am at the office right now. Can you deliver in the evening?' },
      { speaker: 'caller', at: 11, text: 'ठीक है सर, शाम 7 बजे के बाद आऊँगा। OTP तैयार रखिए।', translation: 'Okay sir, I will come after 7 PM. Please keep the OTP ready.' },
      { speaker: 'me', at: 18, text: 'ठीक है, गेट पर सिक्योरिटी को दे देना अगर मैं न मिलूँ।', translation: 'Okay, hand it to the security at the gate if I am not around.' },
      { speaker: 'caller', at: 24, text: 'जी सर, धन्यवाद।', translation: 'Yes sir, thank you.' },
    ],
    summary:
      'A QuickShip delivery agent called about a parcel. Delivery was rescheduled to after 7 PM; keep the OTP ready. If you are unavailable, the parcel can be left with gate security.',
    insights: {
      topics: ['Parcel delivery', 'Reschedule', 'OTP'],
      sentiment: 'neutral',
      sentimentScore: 0.1,
      intent: 'Delivery coordination',
      keyPoints: ['Delivery after 7 PM', 'Keep OTP ready', 'Fallback: leave with gate security'],
      entities: [
        { label: 'Organization', value: 'QuickShip' },
        { label: 'Time', value: 'After 7 PM' },
      ],
    },
    actionItems: items('c1003', [
      { text: 'Keep delivery OTP ready (parcel after 7 PM)', type: 'task', owner: 'me', priority: 'low', due: at(1, 19), done: true },
    ]),
  },

  // 4 ─ Known contact, family (Telugu)
  {
    id: 'c1004',
    phone: '+91 94400 55667',
    callerName: 'Amma',
    known: true,
    category: 'Contact',
    identifiedBy: 'Saved contact',
    confidence: 1,
    direction: 'incoming',
    startedAt: at(1, 20, 30),
    durationSec: 342,
    language: 'Telugu',
    recorded: true,
    consent: true,
    starred: true,
    transcript: [
      { speaker: 'caller', at: 0, text: 'హలో నాన్నా, భోజనం చేశావా?', translation: 'Hello dear, did you have dinner?' },
      { speaker: 'me', at: 4, text: 'ఇప్పుడే చేశాను అమ్మా. నువ్వు ఎలా ఉన్నావు?', translation: 'Just had it, Amma. How are you?' },
      { speaker: 'caller', at: 9, text: 'బాగానే ఉన్నాను. నాన్నగారి BP మందులు అయిపోయాయి, వచ్చేటప్పుడు తీసుకురా.', translation: 'I am fine. Father\'s BP medicines are over, bring them when you come.' },
      { speaker: 'me', at: 18, text: 'సరే, ఆదివారం వస్తాను. మందుల పేరు WhatsApp లో పంపు.', translation: 'Okay, I will come on Sunday. Send the medicine name on WhatsApp.' },
      { speaker: 'caller', at: 26, text: 'పంపుతాను. అలాగే మామయ్య పెళ్లి రోజు 15న ఉంది, గుర్తుంచుకో.', translation: 'I will send it. Also, uncle\'s wedding anniversary is on the 15th, remember it.' },
      { speaker: 'me', at: 35, text: 'సరే అమ్మా, గుర్తు పెట్టుకుంటాను.', translation: 'Okay Amma, I will remember.' },
    ],
    summary:
      'Amma called to check in. Father\'s BP medicines have run out — she asked you to bring them when you visit on Sunday (she will send the name on WhatsApp). She also reminded you that uncle\'s wedding anniversary is on the 15th.',
    insights: {
      topics: ['Family', 'Medicines', 'Visit', 'Anniversary'],
      sentiment: 'positive',
      sentimentScore: 0.55,
      intent: 'Personal check-in',
      keyPoints: ['Buy father\'s BP medicines', 'Visit home on Sunday', 'Uncle\'s anniversary on the 15th'],
      entities: [
        { label: 'Person', value: 'Amma' },
        { label: 'Date', value: 'Sunday' },
        { label: 'Date', value: '15th' },
      ],
    },
    actionItems: items('c1004', [
      { text: 'Buy father\'s BP medicines', type: 'task', owner: 'me', priority: 'high', due: dueIn(0, 20) },
      { text: 'Visit home on Sunday', type: 'commitment', owner: 'me', priority: 'medium', due: dueIn(6, 10) },
      { text: 'Wish uncle on wedding anniversary (15th)', type: 'task', owner: 'me', priority: 'low', due: dueIn(8, 9) },
      { text: 'Amma to send medicine name on WhatsApp', type: 'follow-up', owner: 'caller', priority: 'low' },
    ]),
  },

  // 5 ─ Unknown, telemarketing / suspected spam
  {
    id: 'c1005',
    phone: '+91 14045 67890',
    callerName: 'Unknown · Insurance telemarketer',
    known: false,
    category: 'Telemarketing',
    identifiedBy: 'Number series 140 + conversation pattern',
    confidence: 0.94,
    direction: 'incoming',
    startedAt: at(2, 11, 20),
    durationSec: 48,
    language: 'English',
    recorded: true,
    consent: true,
    transcript: [
      { speaker: 'caller', at: 0, text: 'Congratulations sir! You are pre-approved for a life insurance plan with guaranteed 12% returns.' },
      { speaker: 'me', at: 7, text: 'I am not interested. How did you get my number?' },
      { speaker: 'caller', at: 11, text: 'Sir, it is a limited offer, just share your date of birth and PAN to check eligibility.' },
      { speaker: 'me', at: 18, text: 'No. Please remove my number from your list.' },
      { speaker: 'caller', at: 22, text: 'Sir, only two minutes—' },
      { speaker: 'me', at: 24, text: 'I said no. Do not call again.' },
    ],
    summary:
      'Unsolicited insurance telemarketing call promising "guaranteed 12% returns". The caller asked for date of birth and PAN, which you declined. You asked to be removed from their list. Flagged as likely telemarketing; the request for personal data is a risk signal.',
    insights: {
      topics: ['Insurance', 'Telemarketing', 'Data request'],
      sentiment: 'negative',
      sentimentScore: -0.71,
      intent: 'Unsolicited sales',
      keyPoints: ['Claimed guaranteed 12% returns', 'Requested DOB & PAN — declined', 'Asked to be removed from list'],
      entities: [
        { label: 'Risk', value: 'Requested PAN / DOB' },
        { label: 'Number series', value: '140 (promotional)' },
      ],
    },
    actionItems: items('c1005', [
      { text: 'Block number and report on DND / Sanchar Saathi', type: 'task', owner: 'me', priority: 'medium' },
    ]),
  },

  // 6 ─ Known client, escalation (Telugu + English)
  {
    id: 'c1006',
    phone: '+91 98480 12345',
    callerName: 'Arjun Reddy · Vertex Logistics',
    known: true,
    category: 'Contact',
    identifiedBy: 'Saved contact',
    confidence: 1,
    direction: 'incoming',
    startedAt: at(2, 16, 10),
    durationSec: 655,
    language: 'Telugu',
    recorded: true,
    consent: true,
    transcript: [
      { speaker: 'caller', at: 0, text: 'నమస్తే, నిన్న సాయంత్రం నుండి మా OTP messages చాలా late గా వెళ్తున్నాయి.', translation: 'Hello, since yesterday evening our OTP messages are going out very late.' },
      { speaker: 'me', at: 8, text: 'Sorry Arjun garu. ఎంత delay అవుతోంది?', translation: 'Sorry Arjun sir. How much delay are you seeing?' },
      { speaker: 'caller', at: 13, text: 'కొన్ని 2 నుండి 3 నిమిషాలు. Customers login అవ్వలేకపోతున్నారు, complaints వస్తున్నాయి.', translation: 'Some take 2 to 3 minutes. Customers can\'t log in, we are getting complaints.' },
      { speaker: 'me', at: 24, text: 'అర్థమైంది. ఇప్పుడే engineering team తో escalate చేస్తాను, traffic ని backup route కి మారుస్తాం.', translation: 'Understood. I will escalate with the engineering team right now and move traffic to the backup route.' },
      { speaker: 'caller', at: 36, text: 'Please. శుక్రవారం లోపు RCA report కావాలి, మా management అడుగుతున్నారు.', translation: 'Please. We need the RCA report before Friday, our management is asking.' },
      { speaker: 'me', at: 45, text: 'తప్పకుండా. శుక్రవారం మధ్యాహ్నం లోపు RCA పంపుతాను, ప్రతి 2 గంటలకు update ఇస్తాను.', translation: 'Definitely. I will send the RCA by Friday afternoon and give an update every 2 hours.' },
      { speaker: 'caller', at: 56, text: 'సరే, SLA credit గురించి కూడా మాట్లాడాలి.', translation: 'Okay, we also need to talk about SLA credits.' },
      { speaker: 'me', at: 62, text: 'Account manager తో కలిసి ఆ discussion schedule చేస్తాను.', translation: 'I will schedule that discussion along with the account manager.' },
    ],
    summary:
      'Arjun Reddy (Vertex Logistics) escalated OTP delivery delays of 2–3 minutes since yesterday evening, causing login failures and customer complaints. You committed to escalate to engineering immediately, move traffic to a backup route, provide updates every 2 hours, and deliver an RCA report by Friday afternoon. Arjun also wants to discuss SLA credits.',
    insights: {
      topics: ['OTP latency', 'Escalation', 'RCA', 'SLA credits'],
      sentiment: 'negative',
      sentimentScore: -0.58,
      intent: 'Service complaint / escalation',
      keyPoints: [
        'OTP delays of 2–3 min since yesterday evening',
        'Customer login failures & complaints',
        'Commitment: RCA by Friday afternoon',
        'Updates every 2 hours; SLA credit discussion requested',
      ],
      entities: [
        { label: 'Organization', value: 'Vertex Logistics' },
        { label: 'Issue', value: 'OTP latency 2–3 min' },
        { label: 'Deadline', value: 'Friday afternoon' },
      ],
    },
    actionItems: items('c1006', [
      { text: 'Escalate OTP latency to engineering & switch to backup route', type: 'task', owner: 'me', priority: 'high', due: at(2, 17), done: true },
      { text: 'Send RCA report to Vertex Logistics', type: 'deadline', owner: 'me', priority: 'high', due: dueIn(1, 14) },
      { text: 'Share status update every 2 hours until resolved', type: 'commitment', owner: 'me', priority: 'high', due: dueIn(0, 18) },
      { text: 'Schedule SLA-credit discussion with account manager', type: 'follow-up', owner: 'me', priority: 'medium', due: dueIn(3, 12) },
    ]),
  },

  // 7 ─ Known, healthcare
  {
    id: 'c1007',
    phone: '+91 40 2345 6789',
    callerName: 'Dr. Kavitha\'s Clinic',
    known: true,
    category: 'Healthcare',
    identifiedBy: 'Saved contact',
    confidence: 1,
    direction: 'incoming',
    startedAt: at(3, 9, 50),
    durationSec: 95,
    language: 'English',
    recorded: true,
    consent: true,
    transcript: [
      { speaker: 'caller', at: 0, text: 'Good morning, this is the front desk at Dr. Kavitha\'s clinic. Your follow-up appointment on Tuesday needs to be rescheduled.' },
      { speaker: 'me', at: 9, text: 'Oh, okay. What slots are available?' },
      { speaker: 'caller', at: 13, text: 'We have Thursday at 6:30 PM or Saturday at 10 AM.' },
      { speaker: 'me', at: 19, text: 'Thursday 6:30 PM works for me.' },
      { speaker: 'caller', at: 23, text: 'Done. Please bring your previous blood test reports and come 10 minutes early, fasting is not required.' },
      { speaker: 'me', at: 32, text: 'Sure, thank you.' },
    ],
    summary:
      'The clinic rescheduled your follow-up from Tuesday to Thursday 6:30 PM. Bring previous blood test reports and arrive 10 minutes early. Fasting is not required.',
    insights: {
      topics: ['Appointment', 'Reschedule', 'Health'],
      sentiment: 'neutral',
      sentimentScore: 0.2,
      intent: 'Appointment scheduling',
      keyPoints: ['New slot: Thursday 6:30 PM', 'Bring previous blood reports', 'Arrive 10 min early; no fasting'],
      entities: [
        { label: 'Organization', value: 'Dr. Kavitha\'s Clinic' },
        { label: 'Date', value: 'Thursday 6:30 PM' },
      ],
    },
    actionItems: items('c1007', [
      { text: 'Doctor follow-up appointment', type: 'commitment', owner: 'me', priority: 'high', due: dueIn(3, 18, 20) },
      { text: 'Carry previous blood test reports', type: 'task', owner: 'me', priority: 'medium', due: dueIn(3, 17) },
    ]),
  },

  // 8 ─ Unknown, bank loan officer (Hindi)
  {
    id: 'c1008',
    phone: '+91 80950 33221',
    callerName: 'Neha · City Bank Home Loans',
    known: false,
    category: 'Bank / Finance',
    identifiedBy: 'Inferred from conversation',
    confidence: 0.82,
    direction: 'incoming',
    startedAt: at(4, 15, 35),
    durationSec: 268,
    language: 'Hindi',
    recorded: true,
    consent: true,
    transcript: [
      { speaker: 'caller', at: 0, text: 'नमस्ते, मैं नेहा, City Bank होम लोन डिपार्टमेंट से। आपने लोन के लिए अप्लाई किया था।', translation: 'Hello, I am Neha from City Bank\'s home loan department. You had applied for a loan.' },
      { speaker: 'me', at: 8, text: 'हाँ, स्टेटस क्या है?', translation: 'Yes, what is the status?' },
      { speaker: 'caller', at: 11, text: 'आपका 1.1 करोड़ तक का लोन प्री-अप्रूव्ड है, ब्याज दर 8.4% है।', translation: 'Your loan is pre-approved up to 1.1 crore at an 8.4% interest rate.' },
      { speaker: 'me', at: 20, text: 'अच्छा। आगे क्या करना होगा?', translation: 'Good. What do I need to do next?' },
      { speaker: 'caller', at: 24, text: 'पिछले 6 महीने की सैलरी स्लिप, 2 साल का ITR और बैंक स्टेटमेंट सोमवार तक ईमेल कर दीजिए।', translation: 'Please email the last 6 months\' salary slips, 2 years of ITR and bank statements by Monday.' },
      { speaker: 'me', at: 36, text: 'ठीक है, मैं सोमवार तक भेज दूँगा। प्रोसेसिंग फीस कितनी है?', translation: 'Okay, I will send them by Monday. What is the processing fee?' },
      { speaker: 'caller', at: 43, text: '0.5% है, लेकिन इस महीने 50% की छूट है।', translation: 'It is 0.5%, but there is a 50% waiver this month.' },
    ],
    summary:
      'Neha from City Bank Home Loans confirmed your home loan is pre-approved up to ₹1.1 Cr at 8.4% interest. You committed to email 6 months of salary slips, 2 years of ITR and bank statements by Monday. Processing fee is 0.5% with a 50% waiver this month.',
    insights: {
      topics: ['Home loan', 'Documents', 'Interest rate'],
      sentiment: 'positive',
      sentimentScore: 0.44,
      intent: 'Loan processing',
      keyPoints: ['Pre-approved up to ₹1.1 Cr @ 8.4%', 'Send salary slips, ITR, bank statements by Monday', 'Processing fee 0.5% (50% waiver this month)'],
      entities: [
        { label: 'Organization', value: 'City Bank' },
        { label: 'Amount', value: '₹1.1 Cr' },
        { label: 'Rate', value: '8.4%' },
        { label: 'Deadline', value: 'Monday' },
      ],
    },
    actionItems: items('c1008', [
      { text: 'Email salary slips (6 mo), ITR (2 yrs) & bank statements to City Bank', type: 'deadline', owner: 'me', priority: 'high', due: dueIn(0, 23) },
      { text: 'Confirm processing-fee waiver in writing', type: 'follow-up', owner: 'me', priority: 'low' },
    ]),
  },

  // 9 ─ Known teammate (English)
  {
    id: 'c1009',
    phone: '+91 90100 77889',
    callerName: 'Vikram Rao',
    known: true,
    category: 'Contact',
    identifiedBy: 'Saved contact',
    confidence: 1,
    direction: 'outgoing',
    startedAt: at(5, 18, 5),
    durationSec: 301,
    language: 'English',
    recorded: true,
    consent: true,
    transcript: [
      { speaker: 'me', at: 0, text: 'Hey Vikram, is the release for the WhatsApp Business connector on track?' },
      { speaker: 'caller', at: 5, text: 'Mostly. Two bugs left — template rendering for Hindi and a retry issue on webhooks.' },
      { speaker: 'me', at: 13, text: 'Can we fix both before the code freeze on Wednesday?' },
      { speaker: 'caller', at: 18, text: 'The Hindi one, yes. The webhook retry needs a review from you — I will raise the PR tonight.' },
      { speaker: 'me', at: 27, text: 'Okay, I will review it first thing tomorrow morning.' },
      { speaker: 'caller', at: 31, text: 'Thanks. Also QA wants updated test data for Telugu templates.' },
      { speaker: 'me', at: 37, text: 'I will ask Priya\'s team to share it.' },
    ],
    summary:
      'Status check with Vikram on the WhatsApp Business connector release. Two bugs remain: Hindi template rendering and webhook retries. Vikram will raise a PR for the webhook fix tonight; you committed to review it the next morning. QA needs updated Telugu template test data — you will ask Priya\'s team.',
    insights: {
      topics: ['Release', 'Bugs', 'Code review', 'QA'],
      sentiment: 'neutral',
      sentimentScore: 0.15,
      intent: 'Engineering sync',
      keyPoints: ['Code freeze on Wednesday', 'Bugs: Hindi template rendering, webhook retry', 'PR review needed from you'],
      entities: [
        { label: 'Person', value: 'Vikram Rao' },
        { label: 'Product', value: 'WhatsApp Business connector' },
        { label: 'Deadline', value: 'Wednesday (code freeze)' },
      ],
    },
    actionItems: items('c1009', [
      { text: 'Review Vikram\'s webhook-retry PR', type: 'commitment', owner: 'me', priority: 'high', due: at(4, 10), done: true },
      { text: 'Ask Priya\'s team for Telugu template test data', type: 'follow-up', owner: 'me', priority: 'medium', due: dueIn(1, 11) },
      { text: 'Vikram to raise PR for webhook retry fix', type: 'follow-up', owner: 'caller', priority: 'medium', done: true },
    ]),
  },

  // 10 ─ Missed call, unknown
  {
    id: 'c1010',
    phone: '+91 63000 99887',
    callerName: 'Unknown caller',
    known: false,
    category: 'Unknown',
    identifiedBy: 'Not enough information',
    confidence: 0.2,
    direction: 'missed',
    startedAt: at(0, 8, 2),
    durationSec: 0,
    language: 'English',
    recorded: false,
    consent: false,
    transcript: [],
    summary: 'Missed call from an unknown number. No recording or transcript is available. The number has no spam reports.',
    insights: {
      topics: ['Missed call'],
      sentiment: 'neutral',
      sentimentScore: 0,
      intent: 'Unknown',
      keyPoints: [],
      entities: [],
    },
    actionItems: items('c1010', [
      { text: 'Call back +91 63000 99887', type: 'follow-up', owner: 'me', priority: 'low' },
    ]),
  },
];
