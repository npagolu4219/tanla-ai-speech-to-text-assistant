import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { AiProvider, MockAiProvider } from './core/ai.service';
import { SmartTtsProvider, TtsProvider } from './core/tts.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    // Swap MockAiProvider for an implementation backed by your STT service + GPT / enterprise LLM.
    { provide: AiProvider, useClass: MockAiProvider },
    // Text-to-speech: Sarvam Bulbul via the backend proxy when chosen in Settings (Indian languages),
    // browser voices otherwise (and always for Bahasa, which Bulbul does not speak).
    { provide: TtsProvider, useClass: SmartTtsProvider },
  ],
};
