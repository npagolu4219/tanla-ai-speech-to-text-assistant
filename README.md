# AI-Powered Intelligent Call Assistant — Tanla (prototype)

Angular 22 front end for an AI call assistant that records, transcribes and analyses calls.
**This build runs entirely on local dummy data**: no backend, API keys or network calls.

## Run

```bash
npm install      # first time only
npm start        # http://localhost:4200
npm test         # unit + flow tests (Vitest)
npm run build    # production build → dist/
```

## What's in it

| Screen | Covers |
|---|---|
| **Dashboard** | KPIs, recent calls, upcoming commitments, unknown-caller identification, sentiment / language / topic insights |
| **Call history** | All calls grouped by day; filter by direction, known/unknown, language, starred |
| **Call detail** | Simulated playback with speaker waveform, speaker-separated transcript + English translation, AI summary, key points, action items (complete / remind / add), sentiment, intent, entities, caller identification |
| **Live call** | End-to-end simulation of an unknown caller: detect → consent → record → live transcription → identify caller → summarise → extract actions → save. Scenarios in English, Telugu and Hindi |
| **Smart search** | Natural-language search (understands "unknown", "telugu", "yesterday", "negative", "pending" … plus synonyms) or exact keyword mode, with highlighted snippets |
| **AI assistant** | Chat over call history: "What did I promise this week?", "Any spam calls?", etc., with links to source calls |
| **Action items** | Tasks, commitments, follow-ups and deadlines grouped by Overdue / Today / Next 7 days |
| **Settings** | Auto-record, consent disclosure, retention, language detection, STT/LLM/TTS provider choice, read-aloud voices & rate, reminders, browser notifications, reset demo data |

**Read aloud (text-to-speech)** works on every screen that has a speaker icon: call summaries, open action items, individual transcript lines (in the call's language, or the English translation when no voice is installed), AI assistant replies (one tap, or *Speak replies* to read every answer automatically), and the recording disclosure spoken to the caller in their language on the Live call screen.

Reminders: an in-app engine checks due action items every 30 s and shows toasts (and browser notifications if enabled).

## Project structure

```
src/app/
  core/
    models.ts               Call, TranscriptLine, ActionItem, Insights …
    call-store.service.ts   signal-based call repository (localStorage)
    ai.service.ts           AiProvider contract + MockAiProvider
    tts.service.ts          TtsProvider contract, BrowserTtsProvider, BackendTtsProvider, TtsService
    search.service.ts       NL query parsing, synonym expansion, scoring, highlighting
    notification.service.ts toasts + reminder engine
    settings.service.ts
  data/
    mock-calls.ts           10 dummy calls (English / Telugu / Hindi, known + unknown)
    live-scenarios.ts       scripted calls for the Live Call simulator
  pages/                    dashboard, calls, call-detail, live-call, search, assistant, actions, settings
  shared/                   icon set, call row, pipes, read-aloud button (speak-button.ts)
```

## Moving to real services

1. **Data**: replace `CallStore`'s localStorage source with HTTP calls to your backend (`GET /calls`, `PATCH /actions/:id` …).
2. **Speech-to-text**: stream audio from the device or telephony layer to Azure Speech, Google STT, Whisper or Bhashini, with diarization and `en-IN` / `te-IN` / `hi-IN` auto-detect.
3. **LLM**: write a class that `extends AiProvider` and calls your backend, which in turn calls GPT / Azure OpenAI / an enterprise LLM for the summary, insights, action items and RAG Q&A. Register it in `app.config.ts`:
   ```ts
   { provide: AiProvider, useClass: BackendAiProvider }
   ```
   Keep API keys on the server.
4. **Text-to-speech**: the demo uses the browser's own voices (`BrowserTtsProvider`, Web Speech API). It's free and needs no keys, but which voices exist depends on the OS and browser: English and Hindi are common, while Telugu, Tamil and Kannada are often missing. For production voices, register the backend provider in `app.config.ts`:
   ```ts
   { provide: TtsProvider, useClass: BackendTtsProvider },
   { provide: TTS_ENDPOINT, useValue: 'https://api.example.com/tts' }, // optional, default /api/tts
   ```
   The app POSTs `{ text, lang, voice, rate }` (`lang` is `en-IN`, `hi-IN`, `te-IN`, `ta-IN` or `kn-IN`) and plays the audio your server returns (`audio/mpeg` or `audio/wav`). On the server, call Azure Neural TTS (e.g. `hi-IN-SwaraNeural`, `te-IN-ShrutiNeural`), Google Cloud Text-to-Speech, Bhashini or ElevenLabs, and keep the API key there. Cache audio by text + voice to save cost. On a real call, the recording disclosure has to be played into the call audio by the telephony layer, not on the device speaker.
5. **Call recording** depends on the platform: Android call-recording / accessibility APIs, a VoIP or cloud-telephony integration, or an operator-side recording. iOS does not let third-party apps record native calls. Consent disclosure must meet local regulations.

All demo state is stored in the browser. Use **Settings → Restore demo data** to reset it.

## Brand & colour system

Derived from the Tanla logo (`public/brand/`): monochrome ink-on-white with one electric accent.

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0A0A0A` | Logo black: sidebar, primary buttons, known-contact avatars, headings |
| `--bg` | `#F5F5F2` | Warm paper canvas (softens the black) |
| `--surface` | `#FFFFFF` | Cards |
| `--line` | `#E6E6E1` | Borders, dividers |
| `--brand` | `#2B59FF` | Accent: links, focus rings, active nav, AI, "You" in transcripts |
| `--brand-2` | `#8B5CF6` | Only in the AI gradient (`--ai-gradient`) |
| `--caller` | `#F59E0B` | Caller speech, unknown-number avatars |
| success / warn / danger | `#16A34A` / `#D97706` / `#DC2626` | Sentiment, due dates, priorities |

All tokens are in `src/styles.scss`, so a change there re-themes the whole app.
