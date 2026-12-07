import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { LiveCall } from './live-call';
import { AiProvider, AiService, MockAiProvider } from '../../core/ai.service';
import { CallStore } from '../../core/call-store.service';
import { BrowserTtsProvider, TtsProvider } from '../../core/tts.service';

describe('LiveCall flow (unknown caller scenario)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      imports: [LiveCall],
      providers: [provideRouter([]), { provide: AiProvider, useClass: MockAiProvider }, { provide: TtsProvider, useClass: BrowserTtsProvider }],
    });
  });
  afterEach(() => vi.useRealTimers());

  it('detects → consents → transcribes → identifies → summarises → saves the call', async () => {
    const store = TestBed.inject(CallStore);
    const before = store.calls().length;
    const fixture = TestBed.createComponent(LiveCall);
    const cmp = fixture.componentInstance as any;
    const el = fixture.nativeElement as HTMLElement;

    cmp.ring();
    fixture.detectChanges();
    expect(cmp.phase()).toBe('ringing');
    expect(el.textContent).toContain('Unknown number');

    cmp.accept();
    expect(cmp.phase()).toBe('consent');
    cmp.startRecording();
    expect(cmp.phase()).toBe('live');

    await vi.advanceTimersByTimeAsync(5000);
    expect(cmp.shown().length).toBeGreaterThan(2);
    expect(cmp.identified()).toBe(true);

    // call auto-ends, then the AI pipeline runs
    await vi.advanceTimersByTimeAsync(30000);
    expect(cmp.phase()).toBe('done');
    expect(store.calls().length).toBe(before + 1);
    const saved = store.calls()[0];
    expect(saved.known).toBe(false);
    expect(saved.callerName).toContain('Nimbus');
    expect(saved.actionItems.length).toBe(3);
    expect(saved.transcript.length).toBe(9);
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
});
