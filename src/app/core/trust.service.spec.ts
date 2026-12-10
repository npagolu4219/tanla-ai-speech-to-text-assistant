import { TestBed } from '@angular/core/testing';
import { TrustService } from './trust.service';
import { MOCK_CALLS } from '../data/mock-calls';
import { LIVE_SCENARIOS } from '../data/live-scenarios';
import { businessByNumber } from '../data/verified-businesses';

describe('TrustService', () => {
  let trust: TrustService;
  beforeEach(() => (trust = TestBed.inject(TrustService)));

  it('identifies verified businesses before the call is answered, whatever the number formatting', () => {
    const l = trust.lookup('918047182000');
    expect(l.trust).toBe('verified');
    expect(l.business?.id).toBe('citybank');
    expect(businessByNumber('+62 21 5099 1234')?.languages).toContain('Bahasa');
  });

  it('flags the promotional 140 series and heavily reported numbers as spam', () => {
    expect(trust.lookup('+91 14022 33445')).toMatchObject({ trust: 'spam', reports: 1284 });
    expect(trust.lookup('+91 99887 76655').trust).toBe('spam');
    expect(trust.lookup('+91 70654 32109').trust).toBe('unverified');
    expect(trust.lookup('+91 70654 32109', 'Ravi').trust).toBe('verified');
  });

  it('detects OTP requests, threats and payment demands in Bahasa and English', () => {
    const caller = (text: string, translation?: string) => [{ speaker: 'caller' as const, text, translation }];
    expect(trust.scan(caller('Tolong sebutkan kode OTP yang masuk ke HP Anda.'), '+62 812 0000 0000').scam).toBe(true);
    expect(trust.scan(caller('Rekening Anda akan diblokir hari ini.'), '+62 812 0000 0000').scam).toBe(true);
    expect(trust.scan(caller('Silakan transfer dulu untuk melepas paket dari bea cukai.'), '+62 812 0000 0000').scam).toBe(true);
    expect(trust.scan(caller('Anda telah memenangkan undian berhadiah mobil.'), '+62 812 0000 0000').scam).toBe(true);
    expect(trust.scan(caller('Kalau tidak, Anda akan ditangkap polisi.'), '+62 812 0000 0000').scam).toBe(true);
    // Bahasa with no matching Bahasa rule is still caught through the English translation
    expect(trust.scan(caller('Bacakan nomor kartu dan CVV Anda.', 'Read out your card number and CVV.'), '+62 812 0000 0000').scam).toBe(true);
    expect(trust.scan(caller('Your SIM will be blocked in two hours.'), '+91 70000 00000').scam).toBe(true);
    expect(trust.scan(caller('Please install AnyDesk so I can help.'), '+91 70000 00000').scam).toBe(true);
  });

  it('does not flag harmless mentions of an OTP, or what the user says', () => {
    expect(trust.scan([{ speaker: 'caller', text: 'Please keep the OTP ready for the delivery.' }], '+91 70000 00000').scam).toBe(false);
    expect(trust.scan([{ speaker: 'caller', text: 'We will never ask you for an OTP on a call.' }], '+91 70000 00000').scam).toBe(false);
    expect(trust.scan([{ speaker: 'me', text: 'Should I tell you the OTP?' }], '+91 70000 00000').scam).toBe(false);
    expect(trust.scan([{ speaker: 'caller', text: 'I will send the location pin on WhatsApp.' }], '+91 70000 00000').scam).toBe(false);
    expect(trust.scan([{ speaker: 'caller', text: 'Please tell me your ATM pin to verify.' }], '+91 70000 00000').scam).toBe(true);
  });

  it('treats claiming a verified brand from an unregistered number as a caution, not a scam by itself', () => {
    const s = trust.scan([{ speaker: 'caller', text: 'Hi, this is Neha from City Bank about your loan.' }], '+91 70000 00000');
    expect(s.scam).toBe(false);
    expect(s.signals[0]).toMatch(/Claims to be City Bank/);
    // …but not when the business calls from its own registered number
    expect(trust.scan([{ speaker: 'caller', text: 'Hi, this is City Bank.' }], '+91 80950 33221').signals).toEqual([]);
  });

  it('dummy calls carry the trust the classifier would give them', () => {
    for (const c of MOCK_CALLS) {
      const r = trust.classify(c.phone, c.transcript, c.known ? c.callerName : undefined);
      expect([c.id, r.trust]).toEqual([c.id, c.trust]);
      expect([c.id, r.reason]).toEqual([c.id, c.trustReason]);
      expect(r.business?.id).toBe(c.businessId);
    }
  });

  it('every simulator scenario classifies as its call type, and covers all four', () => {
    expect(LIVE_SCENARIOS.map((s) => s.trust).sort()).toEqual(['scam', 'spam', 'unverified', 'verified']);
    for (const s of LIVE_SCENARIOS) expect([s.key, trust.classify(s.phone, s.lines).trust]).toEqual([s.key, s.trust]);
  });

  it('builds spoken announcements in the user language, with the business voice and an English fallback', () => {
    const b = businessByNumber('+91 80950 33221');
    const v = trust.announcement('verified', 'Bahasa', b);
    expect(v.lang).toBe('id-ID');
    expect(v.text).toMatch(/^Panggilan terverifikasi dari City Bank/);
    expect(v.text).toContain('City Bank');
    expect(v.speaker).toBe('ritu');
    expect(v.fallback).toMatch(/^Verified call from City Bank/);
    expect(trust.announcement('scam', 'English').text).toMatch(/^Warning/);
    expect(trust.announcement('spam', 'Bahasa').text).toBe('Peringatan: kemungkinan panggilan spam.');
  });
});
