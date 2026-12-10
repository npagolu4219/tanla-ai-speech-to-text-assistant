import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { AiProvider, MockAiProvider } from './core/ai.service';
import { SearchService } from './core/search.service';
import { SmartTtsProvider, TtsProvider } from './core/tts.service';
import { MOCK_CALLS } from './data/mock-calls';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), { provide: AiProvider, useClass: MockAiProvider }, { provide: TtsProvider, useClass: SmartTtsProvider }],
    }).compileComponents();
  });

  it('should create the app shell with navigation', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand')?.textContent).toContain('Call Assistant');
    expect(el.querySelectorAll('nav a').length).toBe(7);
  });
});

describe('SearchService', () => {
  const svc = new SearchService();

  it('filters unknown callers from natural language', () => {
    const r = svc.search('unknown callers', MOCK_CALLS);
    expect(r.interpretation).toContain('Caller: unknown');
    expect(r.hits.every((h) => !h.call.known)).toBe(true);
  });

  it('matches Bahasa calls about a parcel via the translation', () => {
    const r = svc.search('bahasa parcel', MOCK_CALLS);
    expect(r.interpretation).toContain('Language: Bahasa');
    expect(r.hits[0]?.call.id).toBe('c1012');
  });

  it('understands "indonesian" as Bahasa', () => {
    const r = svc.search('indonesian calls', MOCK_CALLS);
    expect(r.hits.length).toBeGreaterThan(0);
    expect(r.hits.every((h) => h.call.language === 'Bahasa')).toBe(true);
  });

  it('expands synonyms (loan → bank)', () => {
    const r = svc.search('loan', MOCK_CALLS);
    expect(r.hits.some((h) => h.call.id === 'c1008')).toBe(true);
  });
});

describe('Dashboard caller trust', () => {
  it('shows the four call types with counts from the demo data', async () => {
    localStorage.clear();
    const { Dashboard } = await import('./pages/dashboard/dashboard');
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), { provide: AiProvider, useClass: MockAiProvider }, { provide: TtsProvider, useClass: SmartTtsProvider }],
    }).compileComponents();
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const tiles = [...el.querySelectorAll('.trust-tiles .tt')].map((t) => [t.querySelector('.trust')?.textContent?.trim(), t.querySelector('strong')?.textContent?.trim()]);
    expect(tiles).toEqual([['Verified', '8'], ['Unverified', '2'], ['Spam', '1'], ['Scam', '1']]);
    expect(el.querySelectorAll('.threat').length).toBe(2);
    expect(el.textContent).toContain('3 businesses · 5 contacts');
  });
});
