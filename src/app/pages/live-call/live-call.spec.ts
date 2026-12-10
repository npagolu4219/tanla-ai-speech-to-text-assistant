import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { LiveCall } from './live-call';
import { AiProvider, AiService, MockAiProvider } from '../../core/ai.service';
import { CallStore } from '../../core/call-store.service';
import { SmartTtsProvider, TtsProvider } from '../../core/tts.service';
import { LIVE_SCENARIOS } from '../../data/live-scenarios';

describe('LiveCall simulator: the four call types', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      imports: [LiveCall],
      providers: [provideRouter([]), { provide: AiProvider, useClass: MockAiProvider }, { provide: TtsProvider, useClass: SmartTtsProvider }],
    });
  });
  afterEach(() => vi.useRealTimers());

  it('offers exactly one scenario per call type', () => {
    expect(LIVE_SCENARIOS.map((s) => s.key)).toEqual(['verified', 'unverified', 'scam', 'spam']);
    expect(LIVE_SCENARIOS.map((s) => s.language)).toEqual(['English', 'Bahasa', 'Bahasa', 'English']);
  });

  async function run(key: string) {
    const store = TestBed.inject(CallStore);
    const before = store.calls().length;
    const fixture = TestBed.createComponent(LiveCall);
    const cmp = fixture.componentInstance as any;
    const el = fixture.nativeElement as HTMLElement;
    cmp.pick(key);
    cmp.ring();
    fixture.detectChanges();
    const atRing = { trust: cmp.lookup().trust, identified: cmp.identified(), text: el.textContent ?? '' };
    cmp.accept();
    cmp.startRecording();
    await vi.advanceTimersByTimeAsync(9000);
    fixture.detectChanges();
    const midCall = { trust: cmp.liveTrust(), text: el.textContent ?? '' };
    await vi.advanceTimersByTimeAsync(40000);
    expect(cmp.phase()).toBe('done');
    expect(store.calls().length).toBe(before + 1);
    return { atRing, midCall, saved: store.calls()[0] };
  }

  it('verified business: known at ring with its preloaded details, saved as verified', async () => {
    const { atRing, saved } = await run('verified');
    expect(atRing).toMatchObject({ trust: 'verified', identified: true });
    expect(atRing.text).toContain('Preloaded by City Bank');
    expect(atRing.text).toContain('TVB-IN-000142');
    expect(saved).toMatchObject({ trust: 'verified', businessId: 'citybank', identifiedBy: 'Verified business registry' });
    expect(saved.actionItems.length).toBe(2);
  });

  it('unverified caller (Bahasa): identified from the conversation, saved as unverified', async () => {
    const { atRing, saved } = await run('unverified');
    expect(atRing).toMatchObject({ trust: 'unverified', identified: false });
    expect(saved).toMatchObject({ trust: 'unverified', language: 'Bahasa', callerName: 'Budi Santoso · property agent' });
    expect(saved.transcript.length).toBe(6);
  });

  it('scam (Bahasa): looks unverified at ring, raised to scam when the caller asks for the OTP', async () => {
    const { atRing, midCall, saved } = await run('scam');
    expect(saved.language).toBe('Bahasa');
    expect(saved.trustSignals).toContain('Claims to be Kilat Express, but this number is not registered to Kilat Express');
    expect(atRing.trust).toBe('unverified');
    expect(midCall.trust).toBe('scam');
    expect(midCall.text).toContain('Possible scam');
    expect(saved.trust).toBe('scam');
    expect(saved.trustSignals).toContain('Asked for an OTP / PIN / CVV');
  });

  it('spam: flagged before answering from the 140 series and reports', async () => {
    const { atRing, saved } = await run('spam');
    expect(atRing.trust).toBe('spam');
    expect(atRing.text).toContain('1,284 spam reports');
    expect(saved).toMatchObject({ trust: 'spam', language: 'English' });
  });

  it('assistant answers commitment questions from call data', async () => {
    const ai = TestBed.inject(AiService);
    const p = ai.ask('What did I promise this week?');
    await vi.advanceTimersByTimeAsync(2000);
    const r = await p;
    expect(r.intro).toMatch(/open commitment/);
    expect(r.bullets.length).toBeGreaterThan(3);
    expect(r.bullets.every((b) => !!b.callId)).toBe(true);
  });

  it('assistant lists spam and scam calls together', async () => {
    const ai = TestBed.inject(AiService);
    const p = ai.ask('Any spam or scam calls?');
    await vi.advanceTimersByTimeAsync(2000);
    const r = await p;
    expect(r.bullets.map((b) => b.text.split(':')[0]).sort()).toEqual(['Scam', 'Spam']);
  });
});
