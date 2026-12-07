import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { AiProvider, MockAiProvider } from './core/ai.service';
import { SearchService } from './core/search.service';
import { BrowserTtsProvider, TtsProvider } from './core/tts.service';
import { MOCK_CALLS } from './data/mock-calls';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), { provide: AiProvider, useClass: MockAiProvider }, { provide: TtsProvider, useClass: BrowserTtsProvider }],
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

  it('matches Telugu calls about medicines via translation', () => {
    const r = svc.search('telugu medicines', MOCK_CALLS);
    expect(r.hits[0]?.call.id).toBe('c1004');
  });

  it('expands synonyms (loan → bank)', () => {
    const r = svc.search('loan', MOCK_CALLS);
    expect(r.hits.some((h) => h.call.id === 'c1008')).toBe(true);
  });
});
