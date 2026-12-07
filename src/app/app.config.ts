import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { AiProvider, MockAiProvider } from './core/ai.service';
import { BrowserTtsProvider, TtsProvider } from './core/tts.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    // Swap MockAiProvider for an implementation backed by your STT service + GPT / enterprise LLM.
    { provide: AiProvider, useClass: MockAiProvider },
    // Text-to-speech: browser voices for the demo. Swap for BackendTtsProvider (Azure / Google / Bhashini via your API).
    { provide: TtsProvider, useClass: BrowserTtsProvider },
  ],
};
