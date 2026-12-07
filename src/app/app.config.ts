import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { AiProvider, MockAiProvider } from './core/ai.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    // Swap MockAiProvider for an implementation backed by your STT service + GPT / enterprise LLM.
    { provide: AiProvider, useClass: MockAiProvider },
  ],
};
