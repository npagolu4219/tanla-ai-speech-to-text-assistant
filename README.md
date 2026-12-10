# AI-Powered Intelligent Call Assistant: Tanla (prototype)

An Angular 22 app that records, transcribes and analyses phone calls. It tells the user who is calling and whether to trust them, warns them out loud about scams, and reads summaries back in their language.

This build is set up for a client demo with three requirements. **It supports two languages only: English and Bahasa Indonesia** (Hindi, Telugu, Tamil and Kannada were removed; see [§6](#6-r2-bahasa)).



| # | Client requirement | Status in this build | Where to read more |
|---|---|---|---|
| R1 | Preload instructions to install the LLM for verified businesses (text-to-speech LLM) | **Done.** Each verified business preloads its numbers, call purposes, "never asks for" rules, a spoken greeting per language and LLM instructions. The Sarvam LLM and Bulbul voices connect through a small proxy, and there are install steps for the cloud API, a self-hosted model and an on-device model. | [§4](#4-r1-verified-businesses-and-preloaded-instructions), [§5](#5-installing-the-llm-sarvam) |
| R2 | Bahasa as a language (English and Bahasa only) | **Done, with one constraint.** English and Bahasa Indonesia are the only languages in the app. **Sarvam has no Bahasa speech support**, so Bahasa speech goes to a browser, Google or Azure voice. | [§6](#6-r2-bahasa) |
| R3 | Verified, unverified, scam and spam calls in the simulator and on the dashboard | **Done.** The simulator has exactly these four scenarios, and the dashboard has a Caller trust card. | [§7](#7-r3-the-four-call-types) |

The client asked for a low-cost LLM such as Sarvam, so this build uses Sarvam for the LLM (`sarvam-105b`), and for English text-to-speech (Bulbul) and speech-to-text (Saaras). Sarvam has no Bahasa speech, so Bahasa goes elsewhere ([§6](#6-r2-bahasa)). Costs are in [§8](#8-cost-sarvam-pay-as-you-go).

---

## Contents

1. [Quick start](#1-quick-start)
2. [Client demo script (10 minutes)](#2-client-demo-script-10-minutes)
3. [Architecture](#3-architecture)
4. [R1: Verified businesses and preloaded instructions](#4-r1-verified-businesses-and-preloaded-instructions)
5. [Installing the LLM (Sarvam)](#5-installing-the-llm-sarvam)
6. [R2: Bahasa](#6-r2-bahasa)
7. [R3: The four call types](#7-r3-the-four-call-types)
8. [Cost (Sarvam pay-as-you-go)](#8-cost-sarvam-pay-as-you-go)
9. [Screens and features](#9-screens-and-features)
10. [Settings reference](#10-settings-reference)
11. [Project structure](#11-project-structure)
12. [Testing](#12-testing)
13. [What is real and what is simulated](#13-what-is-real-and-what-is-simulated)
14. [Moving to production](#14-moving-to-production)
15. [Security, privacy and compliance](#15-security-privacy-and-compliance)
16. [Brand and colour system](#16-brand-and-colour-system)
17. [Sources](#17-sources)

---

## 1. Quick start

You need Node.js 20 or later.

### Demo mode (no keys, no network)

```bash
npm install
npm start            # http://localhost:4200
```

The LLM is a local rule-based mock and the voices are the browser's own. You can run the full demo like this.

### With Sarvam (real LLM and Bulbul voices)

```bash
cp .env.example .env         # then set SARVAM_API_KEY=… (from dashboard.sarvam.ai)
npm run server               # terminal 1: Sarvam proxy on http://localhost:8787
npm start                    # terminal 2: app on http://localhost:4200 (forwards /api/* to the proxy)
```

Then open **Settings → AI providers** and set:
- **Language model** to *Sarvam LLM*.
- **Read aloud → Voice engine** to *Sarvam Bulbul*.

If the proxy is not running or the key is wrong, the app shows a warning and falls back to the demo model and browser voices, so the demo never stops on a network error.

### Other commands

```bash
npm test               # Angular unit + flow tests (Vitest), 37 tests
npm run test:server    # proxy tests (node:test), 7 tests
npm run build          # production build → dist/
```

All demo state lives in the browser's localStorage. **Settings → Restore demo data** resets it.

---

## 2. Client demo script (10 minutes)

Before the demo, check:
- **Default language:** Settings → Languages → *Default language* sets the language of spoken announcements. Pick English or Bahasa Indonesia.
- **Bahasa voice:** Settings → Read aloud → Voices shows which voices this machine has. Click **Test** next to Bahasa. Chrome on desktop and macOS usually include an Indonesian voice. If none is listed, the English translation is read instead.
- **Sarvam:** start the proxy if you'll use it (see [Quick start](#1-quick-start)). Without it, everything still works on the demo model.

| Step | Where | What to show | Requirement |
|---|---|---|---|
| 1 | **Dashboard** | The *Caller trust* card: 8 verified (3 businesses, 5 contacts), 2 unverified, 1 spam, 1 scam, plus the *Recent spam & scam* list with the reason each was flagged. | R3 |
| 2 | **Live call** → *Verified business* | It rings, and the phone shows **City Bank ✓ Verified business** before you answer. The assistant says "Verified call from City Bank. The bank will never ask for your OTP or PIN." The right panel shows what City Bank preloaded: purposes, never-asks list, languages, voice, and the exact LLM instructions. Answer, record, and watch the summary use those instructions. | R1, R3 |
| 3 | **Live call** → *Unverified caller* (Bahasa Indonesia) | Unknown +62 number with no reports. The transcript is in Bahasa with English translations. The caller is identified from the conversation, and the result is saved as *Unverified*. | R2, R3 |
| 4 | **Live call** → *Scam call* (Bahasa Indonesia) | It looks *Unverified* at ring. The caller claims to be Kilat Express, which triggers a **Caution**: the number isn't registered to Kilat Express. When the caller asks you to read out the OTP ("sebutkan kode OTP-nya"), the badge turns red (**Scam**), an alert lists the signals, and the assistant warns you out loud. The call is saved as *Scam*. | R1, R2, R3 |
| 5 | **Live call** → *Spam call* (English) | Flagged **before answering**: promotional 140 series, 1,284 spam reports. Decline it, or answer to show how it is filed as spam. | R3 |
| 6 | **Dashboard** | The counts have moved, and the new calls appear in *Recent spam & scam*. | R3 |
| 7 | **AI assistant** | Ask "Any spam or scam calls?" or "What did I promise this week?". Turn on *Speak replies* to hear answers. | R1 (TTS) |
| 8 | **Call detail** (open the Bahasa Kilat Express call) | Click **Listen** on the summary. Hover a Bahasa transcript line and click its speaker icon. | R2 |
| 9 | **Settings** | Show the provider choices and the note that Sarvam doesn't cover Bahasa. With the proxy running, switch to Sarvam and repeat step 2 to hear the Bulbul voice. | R1, R2 |

---

## 3. Architecture

```mermaid
flowchart LR
  subgraph client["Phone / Browser (Angular)"]
    UI["Screens"] --> Trust["TrustService<br/>registry · spam reports · scam rules"]
    UI --> AI["AiService"]
    UI --> TTS["TtsService → SmartTtsProvider"]
    AI -->|"llmProvider = mock"| Mock["MockAiProvider"]
    AI -->|"llmProvider = sarvam"| SAI["SarvamAiProvider"]
    TTS -->|"English + Sarvam selected"| BE["BackendTtsProvider"]
    TTS -->|"Bahasa, browser selected, or proxy down"| WS["Browser voices<br/>Web Speech API"]
    Reg[("Verified business registry<br/>+ preloaded instructions")] --> Trust
    Reg --> SAI
  end
  SAI -->|"POST /api/chat"| Proxy
  BE -->|"POST /api/tts"| Proxy
  subgraph server["server/sarvam-proxy.mjs (holds the API key)"]
    Proxy["Proxy"]
  end
  Proxy -->|"Bulbul TTS"| S1["api.sarvam.ai/text-to-speech"]
  Proxy -->|"chat completions"| S2["api.sarvam.ai/v1<br/>or self-hosted vLLM / SGLang"]
```

**How a call flows:**
1. **Ringing:** `TrustService.lookup(phone)` checks the verified-business registry, saved contacts and spam reports. The result is verified, spam or unverified. A verified business or a spam number is announced out loud.
2. **Consent and recording:** the disclosure is spoken in the caller's language.
3. **During the call:** each transcript line goes through `TrustService.scan()`. When strong scam signals appear, the call becomes *scam*, a red alert shows, and a spoken warning plays.
4. **After the call:** the pipeline runs speech-to-text (routed by language), the trust check, caller identification, and the LLM summary. Verified businesses add their preloaded instructions to the LLM prompt. Action items are then extracted and the call is saved with `trust`, `trustReason`, `trustSignals` and `businessId`.

**Providers are swappable.** The UI only talks to `AiService` and `TtsService`. Which engine runs is a setting (mock or Sarvam), and each engine falls back automatically:
- **LLM:** if Sarvam fails, `AiService` uses the mock model.
- **Text-to-speech:** if the proxy fails, `SmartTtsProvider` uses the browser voice for 60 seconds, then tries the proxy again.

**API keys never reach the browser.** The Angular app calls `/api/*` on its own origin. In development, `proxy.conf.json` forwards those calls to `server/sarvam-proxy.mjs`, which adds the key.

---

## 4. R1: Verified businesses and preloaded instructions

### What a verified business preloads

Each business is verified once (KYC, brand and number-ownership checks), then preloads a profile. The profiles are in [src/app/data/verified-businesses.ts](src/app/data/verified-businesses.ts).

| Field | Used for |
|---|---|
| `numbers` | Identifying the caller **before the call is answered**. Numbers are compared digits-only, so `+91 80950 33221` and `918095033221` match. |
| `verificationId`, `verifiedOn` | The badge and the audit trail ("Verified business · TVB-IN-000142"). |
| `purposes` | What the business is allowed to call about. Shown at ring and given to the LLM. |
| `neverAsks` | What the business will never ask for (OTP, PIN, CVV, remote-access apps …). Shown to the user at ring. If a call from this business asks for one, it is treated as a scam (likely spoofing). |
| `greeting` (per language) | The **text-to-speech greeting** played when the call rings, in the user's language, e.g. "Panggilan terverifikasi dari City Bank. Bank tidak pernah meminta OTP atau PIN Anda." |
| `voice.sarvamSpeaker` | The Sarvam Bulbul voice used for the greeting (e.g. `ritu`), so each brand has a consistent voice. |
| `instructions` | **LLM instructions** added to the system prompt when one of this business's calls is summarised. They cover what to extract, what counts as a policy violation and the summary style. |
| `brandTerms` | Words a caller would use to claim to be this business. Used to spot impersonation from unregistered numbers. |

Example (City Bank, fictional):

```ts
{
  id: 'citybank',
  name: 'City Bank',
  brandTerms: ['City Bank'],
  verificationId: 'TVB-IN-000142',
  verifiedOn: '2026-03-14',
  category: 'Bank / Finance',
  numbers: ['+91 80950 33221', '+91 80 4718 2000'],
  purposes: ['Home-loan status and documents', 'EMI reminders', 'Credit-card service'],
  neverAsks: ['OTP', 'PIN', 'CVV', 'full card number', 'net-banking password', 'remote-access apps (AnyDesk, TeamViewer)'],
  languages: ['English'],
  greeting: {
    English: 'Verified call from City Bank. The bank will never ask for your OTP or PIN.',
    Bahasa:  'Panggilan terverifikasi dari City Bank. Bank tidak pernah meminta OTP atau PIN Anda.',
  },
  voice: { sarvamSpeaker: 'ritu' },
  instructions: `The caller is City Bank (verified business TVB-IN-000142).
Allowed call purposes: home-loan status and documents, EMI reminders, credit-card service.
City Bank never asks for OTP, PIN, CVV, … If the caller asks for any of these, set "policyViolation" to true …
Always extract: loan or card reference numbers, amounts in ₹, due dates, and documents requested.
Write the summary for the customer, in plain English, at most 4 sentences.`,
}
```

The demo registry has three businesses: **City Bank** (bank, India), **QuickShip Logistics** (courier, India) and **Kilat Express** (courier, Indonesia, Bahasa). All are fictional.

### Where the preloaded data is used

| Moment | What happens | Code |
|---|---|---|
| Call rings | The number matches the registry, so the phone shows "✓ Verified business" and the first purpose. The greeting is spoken in the user's default language with the business's Bulbul voice. If the business has no greeting in that language, a generic "Verified call from {name}" is used. | `TrustService.lookup`, `TrustService.announcement`, `LiveCall.ring` |
| Before answering | The right panel shows the preloaded profile, including the full LLM instructions under *LLM instructions used for this call*. | `live-call.html` |
| During the call | A caller who claims to be a verified brand from an unregistered number raises a *Caution*. A strong signal, such as an OTP request, turns the call into a *Scam*. | `TrustService.scan` |
| Summary | `buildAnalysisPrompt()` adds the business's `instructions` to the system prompt. Unverified callers get "watch for scam signals" instead. | `ai.service.ts` |
| After the summary | If the LLM reports `policyViolation: true` (a verified business broke its own rules), the call is saved as a scam ("possible number spoofing"). | `LiveCall.runPipeline` |

### Adding or changing a business

- **For the demo:** add an entry to `VERIFIED_BUSINESSES` in [verified-businesses.ts](src/app/data/verified-businesses.ts). Nothing else changes. Lookup, greeting, prompt and impersonation checks all read from this list.
- **In production:** serve the same shape from your onboarding backend (e.g. `GET /api/businesses?since=<timestamp>`). Cache it on the device so lookups work before the call is answered and offline. A business can then edit its own greeting and instructions after verification, with review, without an app release.

**Guardrails for business-written instructions.** Businesses write their own instructions, so in production:
1. Keep them below the platform's system prompt (they're appended after it here).
2. Review changes before they go live.
3. Cap their length.
4. Never let them turn off scam detection.

The rules in `TrustService` run outside the LLM, so a badly written instruction can't hide an OTP request.

---

## 5. Installing the LLM (Sarvam)

There are three ways to run the LLM. The app doesn't change between them: only the proxy's `.env` does.

| Option | Best for | Cost | Data leaves your network? |
|---|---|---|---|
| **A. Sarvam cloud API** (`sarvam-105b`) | The client demo; fastest start | Pay per token ([§8](#8-cost-sarvam-pay-as-you-go)), ₹100 free credits at sign-up | Yes, to Sarvam (India) |
| **B. Self-hosted open weights** (`sarvam-m` 24B, `sarvam-30b`) | Production with data-residency needs | GPU servers | No |
| **C. On-device / laptop** (small GGUF model via llama.cpp or Ollama) | Offline demo, or a preinstalled model on a box | Free after download | No |

### A. Sarvam cloud API (recommended for the demo)

1. Create an account and API key at `https://dashboard.sarvam.ai`.
2. Configure the proxy:
   ```bash
   cp .env.example .env
   # .env
   SARVAM_API_KEY=sk_...
   LLM_BASE_URL=https://api.sarvam.ai/v1
   LLM_MODEL=sarvam-105b            # 128K context. sarvam-105b-conversations (32K) targets real-time voice agents
   LLM_EXTRA={"reasoning_effort":null}   # optional: no reasoning → faster, fewer output tokens
   SARVAM_TTS_MODEL=bulbul:v3       # or bulbul:v4-flash (cheaper; uses different speaker ids)
   ```
3. Run `npm run server`, then in Settings select *Sarvam LLM* and *Sarvam Bulbul*.
4. Check it: `curl localhost:8787/api/health` should show `"sarvamKeySet": true`.

The proxy calls:
- **LLM:** `POST https://api.sarvam.ai/v1/chat/completions`, with `Authorization: Bearer <key>` and `api-subscription-key: <key>`.
- **Text-to-speech:** `POST https://api.sarvam.ai/text-to-speech`, with header `api-subscription-key` and body `{ text, language_code, model, speaker, pace, output_audio_codec: "mp3" }`. Sarvam returns base64 audio in `audios[0]`; the proxy decodes it and streams `audio/mpeg` to the app.
- **Speaker fallback:** speaker names differ between `bulbul:v3` (e.g. `ritu`, `aditya`, `shubh`) and `bulbul:v4-flash` (persona ids). If Sarvam rejects a speaker, the proxy retries with the model's default speaker.

### B. Self-hosted open weights

Sarvam publishes open weights on Hugging Face under Apache-2.0: `sarvamai/sarvam-m` (24B, built on Mistral Small) and `sarvamai/sarvam-30b` (mixture-of-experts, about 2.4B active parameters).

**sarvam-m with vLLM** (as given on the model card; needs `vllm>=0.8.5`):

```bash
pip install "vllm>=0.8.5"
vllm serve sarvamai/sarvam-m --port 8000
```

**Or with SGLang:**

```bash
python3 -m sglang.launch_server --model-path sarvamai/sarvam-m --host 0.0.0.0 --port 30000
```

**Point the proxy at it:**

```bash
# .env
LLM_BASE_URL=http://<gpu-host>:8000/v1
LLM_MODEL=sarvamai/sarvam-m
LLM_EXTRA={"chat_template_kwargs":{"enable_thinking":false}}   # non-thinking mode, per the model card
# LLM_API_KEY=...   only if you put auth in front of vLLM
```

**Notes:**
- **GPU size (estimate):** in BF16, 24B parameters need about 48 GB for the weights alone (24B × 2 bytes; this is our arithmetic, not a vendor figure). Plan for one 80 GB GPU, or two smaller GPUs with tensor parallelism, and measure with your context length.
- **sarvam-30b:** when we checked, the model card said vLLM support was still an open pull request and suggested a patched vLLM or SGLang (examples use 2–8-way tensor parallelism). Check the model card for current instructions before you choose it.
- **Text-to-speech and speech-to-text:** self-hosting the LLM doesn't cover these. Bulbul and Saaras remain Sarvam API calls, or you can use another engine.

### C. On-device / laptop (offline)

For a demo laptop or edge box without internet, a quantised small model can run locally. Community GGUF builds of `sarvamai/sarvam-1` exist on Hugging Face (e.g. `bartowski/sarvam-1-GGUF`, about 1.5–5 GB depending on quantisation). Run one with llama.cpp or Ollama; both expose an OpenAI-compatible endpoint:

```bash
# llama.cpp
llama-server -m sarvam-1-Q4_K_M.gguf --port 8000
# .env → LLM_BASE_URL=http://localhost:8000/v1   LLM_MODEL=sarvam-1
```

**Caveats:**
- **Model type:** check the model card for whether the build you pick is instruction-tuned. A base model needs fine-tuning or few-shot prompts to produce the JSON summaries this app expects.
- **Quality:** a model this small will summarise less reliably than options A or B. Use it to show offline capability, not quality.
- **Phones:** "preinstalling" a model on a phone also needs an on-device runtime (e.g. llama.cpp for Android) and is a separate engineering track from this web app.

### Using a different provider

The proxy talks to any OpenAI-compatible `/chat/completions` endpoint, so the same app also works with other low-cost or regional models (useful for Bahasa, see [§6](#6-r2-bahasa)). Set `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY`.

---

## 6. R2: Bahasa

### What "Bahasa" means here

**Bahasa Indonesia** (`id-ID`). The client brief says "Bahasa", which in practice usually means Indonesian. If the client means **Bahasa Melayu** (Malay, `ms-MY`), see [Switching to Malay](#switching-to-malay).

### What was added

- **Only two languages:** `Language` is `'English' | 'Bahasa'`. Hindi, Telugu, Tamil and Kannada were removed from the language list, settings, search, voices, spoken texts, scam rules, demo calls and simulator. Demo calls that were in Hindi or Telugu are now in English, and the simulator's scam call is now in Bahasa.
- **Search:** understands "bahasa", "indonesian" and "indonesia".
- **Simulator:** two of the four scenarios are full Bahasa calls with English translations: the *Unverified caller* (a property agent in Jakarta) and the *Scam call* (a fake Kilat Express courier asking for an OTP).
- **Demo data:** a verified Bahasa call from **Kilat Express** (Indonesian courier), with a Bahasa greeting in its preloaded profile.
- **Spoken text:** English and Bahasa versions of the recording disclosure, the voice test line, the verified / spam / scam announcements and the business greetings.
- **Saved data:** older browser data is replaced (calls storage key `tca.calls.v3`), and a saved default language that no longer exists resets to English.
- **Read aloud:** Bahasa transcript lines are read in Bahasa when a voice exists, otherwise the English translation is read.

### The constraint: Sarvam doesn't support Bahasa speech

Sarvam's own API reference (checked December 2026) lists:

| Sarvam product | English (`en-IN`)? | Bahasa? |
|---|---|---|
| Bulbul text-to-speech (`bulbul:v3`, `bulbul:v4-flash`) | **Yes** | **No** |
| Saaras speech-to-text (`saaras:v3`, `saaras:v4`) | **Yes** | **No** |
| LLMs (`sarvam-105b`, `sarvam-m`, `sarvam-30b`) | Yes | **Not stated.** Built for Indian languages; no full language list published. Test before committing. |

Sarvam's other supported languages are Indian languages this app no longer uses.

So the app routes by language:

| | English | Bahasa Indonesia |
|---|---|---|
| Text-to-speech | Sarvam Bulbul (when selected), else browser voice | **Browser voice** (Chrome and macOS usually ship an Indonesian voice). In production: Google Cloud TTS or Azure Neural TTS `id-ID` voices. |
| Speech-to-text | Sarvam Saaras | **Google Speech-to-Text `id-ID`** (or Azure / Whisper). The simulator shows this routing in the pipeline step. |
| LLM | Sarvam | Sarvam can be given the English translation. For native Indonesian reasoning, evaluate Indonesian-focused models such as SEA-LION (AI Singapore) or Sahabat-AI through the same OpenAI-compatible proxy. |
| Proxy | `/api/tts` calls Bulbul | `/api/tts` returns **415 `unsupported_language`** on purpose, and the app uses the browser voice. |

The routing is in [src/app/core/sarvam.ts](src/app/core/sarvam.ts) (`SARVAM_TTS_LANGS`, `SARVAM_STT_LANGS`, `sttRoute`, `ttsRoute`) and `SmartTtsProvider` in [tts.service.ts](src/app/core/tts.service.ts).

### What English + Bahasa only means for Sarvam

With Hindi and Telugu gone, Sarvam's speech products only help with **English** calls. Every Bahasa call needs a second vendor for speech-to-text and text-to-speech.
- **Speech:** Sarvam still makes sense for English, at the prices in [§8](#8-cost-sarvam-pay-as-you-go). Its strength (Indian languages) is no longer used. If most calls are Bahasa, compare one vendor for both languages (Google or Azure speech) against Sarvam + Google. Fewer vendors means fewer keys, contracts and failure modes.
- **LLM:** Sarvam's LLM works with the English translation either way, but its Bahasa quality is unpublished. Before the client commits, run the same Bahasa calls through `sarvam-105b` and an Indonesian-focused model (SEA-LION, Sahabat-AI) via the proxy (`LLM_BASE_URL` / `LLM_MODEL`), and compare the summaries.
- **Demo:** this build already handles both setups. English uses Bulbul when *Sarvam* is selected; Bahasa always uses the browser voice.

### Switching to Malay

Change the language code and the Bahasa texts:
1. `LANG_TAGS.Bahasa` in [tts.service.ts](src/app/core/tts.service.ts) and `TAG.Bahasa` in [sarvam.ts](src/app/core/sarvam.ts): `'id-ID'` → `'ms-MY'`.
2. Bahasa strings in `SAMPLE_TEXT`, `DISCLOSURE` (tts.service.ts), `ANNOUNCE` ([trust.service.ts](src/app/core/trust.service.ts)) and `greeting.Bahasa` ([verified-businesses.ts](src/app/data/verified-businesses.ts)).
3. The Bahasa scenario and demo call text in [live-scenarios.ts](src/app/data/live-scenarios.ts) and [mock-calls.ts](src/app/data/mock-calls.ts), plus the scam rules' Indonesian words (`diblokir`, `sebutkan` … mostly shared with Malay).
4. The label `'Bahasa Indonesia'` in the simulator and Settings templates.

Sarvam doesn't support Malay either, so the routing above stays the same.

---

## 7. R3: The four call types

| Type | Meaning | Decided | Signal |
|---|---|---|---|
| **Verified** | The number belongs to a **verified business** in the registry, or to a **saved contact** | Before answering | Registry / contacts lookup |
| **Unverified** | Not in the registry or contacts, no spam reports, no scam signals | Before answering (can become *scam* during the call) | Absence of the above |
| **Spam** | Unsolicited marketing | Before answering | Indian promotional number series **140**, or ≥ 50 crowd spam reports |
| **Scam** | Fraud | **During** the call | Strong signals in what the caller says (below) |

Saved contacts count as *verified* (the dashboard tile says "3 businesses · 5 contacts") so that every call falls into exactly one of the four types. If the client wants contacts kept separate, change `TrustService.lookup` to return `unverified` for contacts, or add a fifth type.

### Scam signals

Scam signals are checked in the caller's own words **and** in the English translation, so one rule set covers English and Bahasa (a Bahasa phrase without its own rule is still caught through its translation).

| Signal | Strength | Examples it catches |
|---|---|---|
| Asks for an OTP / PIN / CVV / password | Strong | "sebutkan kode OTP-nya", "tell me your ATM pin" |
| Threatens to block an account / card / SIM / KYC | Strong | "rekening Anda akan diblokir", "your SIM will be blocked" |
| Asks to install a remote-access app | Strong | AnyDesk, TeamViewer, QuickSupport, screen sharing |
| Asks for money to release / unlock / avoid something | Strong | "transfer … untuk melepas paket dari bea cukai", "pay to release the parcel", penalties |
| Police / arrest / "digital arrest" threat | Strong | "ditangkap", "pencucian uang", "digital arrest", "police case" |
| Prize / lottery / lucky draw | Strong | "undian berhadiah", "Anda telah memenangkan", "you have won" |
| Claims to be a verified business from an unregistered number | Caution (weak) | "I'm calling from City Bank" from a number City Bank never registered |

A call becomes **scam** on any strong signal. A caution alone shows an amber banner but doesn't change the type, because real employees sometimes call from personal numbers.

**False positives are tested.** "Keep the OTP ready" (delivery), "we will never ask for an OTP", "I will send the location pin" and the user's own words don't trigger. The test suite checks that every demo call and scenario gets the type the classifier would give it.

In production, keep these rules for the **instant, explainable** alert during the call, and use the LLM's assessment after the call as a second opinion.

### Simulator (Live call)

There are exactly four scenarios, one per type, and the type is **calculated**, not read from the script:

| Scenario | Language | Number | At ring | During call | Saved as |
|---|---|---|---|---|---|
| Verified business (City Bank EMI reminder) | English | `+91 80 4718 2000` (registered) | ✓ City Bank, spoken greeting, preloaded panel | — | Verified |
| Unverified caller (property agent, Jakarta) | **Bahasa Indonesia** | `+62 812 3456 7890` | Unverified, no reports | Identified from conversation | Unverified |
| Scam call (fake Kilat Express courier) | **Bahasa Indonesia** | `+62 813 9876 5432` | Unverified | Caution (impersonation), then **Scam** on the OTP request, spoken warning | Scam |
| Spam call (loan telemarketing) | English | `+91 14022 33445` | **Spam**: 140 series, 1,284 reports, spoken warning | — | Spam |

The pipeline step list shows the trust verdict, the speech-to-text route for the call language (e.g. "Google Speech-to-Text (id-ID); Sarvam has no Bahasa") and whether preloaded instructions were used.

### Dashboard

The **Caller trust** card shows:
- A proportional bar across the four types.
- A tile per type with its count, share of calls and meaning (*verified* is split into businesses and contacts).
- **Recent spam & scam**, with the reason each call was flagged, linking to the call.

The *Recent calls* list on the dashboard also shows *Verified business*, *Spam* and *Scam* badges.

The demo data has 12 calls: 8 verified (City Bank, QuickShip, Kilat Express and 5 contacts), 2 unverified, 1 spam and 1 scam. Each simulated call adds to these counts.

---

## 8. Cost (Sarvam pay-as-you-go)

These are list prices from Sarvam's pricing page in December 2026, in INR. `sarvam-105b` is marked as introductory pricing, so check before quoting.

| Service | Price |
|---|---|
| Saaras speech-to-text, real-time or batch | ₹0.49 / minute (₹0.59 / minute batch with diarization) |
| Bulbul v4 Flash text-to-speech | ₹2.00 / 1,000 characters |
| Bulbul v3 text-to-speech | ₹3.00 / 1,000 characters |
| `sarvam-105b` LLM | ₹10 / 1M input tokens · ₹0.25 / 1M cached input · ₹25 / 1M output |
| Sign-up credit | ₹100 free |

Volume tiers (Pro, Growth, Business) lower the speech prices slightly.

**Worked example: one 3-minute call (our estimate):**

| Step | Assumption | Cost |
|---|---|---|
| Speech-to-text with diarization | 3 min × ₹0.59 | ₹1.77 |
| LLM summary | ~2,500 input + ~500 output tokens (reasoning off) | ≈ ₹0.04 |
| Ring announcement (TTS) | ~60 characters, Bulbul v4 Flash | ≈ ₹0.12 |
| Optional: summary read aloud | ~600 characters | ≈ ₹1.20 |
| **Total** | | **≈ ₹1.9 per call** (≈ ₹3.1 with read-aloud) |

At 1,000 calls that's roughly ₹1,900–₹3,100. Speech-to-text is most of the cost, and the LLM is a rounding error at these prices.

**Ways to reduce cost:**
- Use Bulbul v4 Flash instead of v3 (`SARVAM_TTS_MODEL=bulbul:v4-flash`).
- Cache the fixed greetings and announcements; they're the same text every time.
- Keep reasoning off for summaries.
- Self-host the LLM (option B) at high volume.

---

## 9. Screens and features

| Screen | Covers |
|---|---|
| **Dashboard** | KPIs; **Caller trust** (4 types, recent spam & scam); recent calls with trust badges; upcoming commitments; unknown callers identified; sentiment, language (incl. Bahasa) and topic insights |
| **Call history** | All calls grouped by day; filter by direction, known/unknown, language, starred |
| **Call detail** | Simulated playback with speaker waveform; speaker-separated transcript + English translation; AI summary; key points; action items (complete / remind / add); sentiment, intent, entities; caller identification; **Listen** buttons (summary, action items, each transcript line in its language) |
| **Live call** | The four call-type scenarios end to end: trust check → spoken announcement → consent (spoken disclosure in the caller's language) → record → live transcription → **live scam detection with a spoken warning** → identify → summarise (with preloaded business instructions) → extract actions → save |
| **Smart search** | Natural-language search ("unknown", "telugu", "bahasa", "yesterday", "negative", "pending" … plus synonyms) or exact keyword mode, with highlighted snippets |
| **AI assistant** | Chat over call history ("What did I promise this week?", "Any spam or scam calls?") with links to source calls; per-reply **Listen**; *Speak replies* switch. Uses the mock or Sarvam LLM |
| **Action items** | Tasks, commitments, follow-ups and deadlines grouped by Overdue / Today / Next 7 days |
| **Settings** | Recording & consent; languages (incl. Bahasa Indonesia); speech-to-text / LLM / voice provider (mock, browser, Sarvam); read-aloud speed, voices per language with **Test**; announce callers; speak replies; reminders; notifications; reset demo data |

Reminders: an in-app engine checks due action items every 30 s and shows toasts (and browser notifications if enabled).

---

## 10. Settings reference

| Setting | Values | Effect |
|---|---|---|
| Default language | English, Bahasa Indonesia | Transcription default when auto-detect is off; **language of spoken announcements** |
| Speech-to-text | Mock · Sarvam Saaras (Google for Bahasa) · Google | Shows the routing in the simulator. Transcripts in this build are scripted ([§13](#13-what-is-real-and-what-is-simulated)) |
| Language model | Mock · Sarvam LLM | Summaries and assistant answers. Sarvam goes through `/api/chat` with automatic fallback to the mock |
| Read aloud | on / off | Shows or hides all Listen buttons |
| Voice engine | Browser voices · Sarvam Bulbul | Bulbul for English; browser for Bahasa and as a fallback |
| Speaking rate | 0.75× – 1.5× | Sent as `pace` to Bulbul and `rate` to browser voices |
| Announce callers | on / off | Spoken "Verified call from …", "Likely spam", and scam warnings |
| Speak assistant replies | on / off | Reads each assistant answer aloud as it arrives |
| Browser voices | per language | Pick an installed voice and **Test** it. "No voice installed" means the English translation is read |

---

## 11. Project structure

```
server/
  sarvam-proxy.mjs          Node 20+ proxy, no dependencies: /api/tts (Bulbul), /api/chat (Sarvam or any OpenAI-compatible), /api/health
  sarvam-proxy.test.mjs     proxy tests with a fake upstream
proxy.conf.json             dev server: forwards /api/* to the proxy on :8787
.env.example                proxy configuration template (copy to .env; .env is git-ignored)

src/app/
  core/
    models.ts               Call, Trust ('verified'|'unverified'|'spam'|'scam'), Language (incl. 'Bahasa'), settings …
    trust.service.ts        registry / spam lookup, multilingual scam rules, spoken announcements
    ai.service.ts           AiProvider contract, MockAiProvider, SarvamAiProvider, prompt builders, AiService (switch + fallback)
    tts.service.ts          TtsProvider contract, Browser / Backend / Smart providers, TtsService
    sarvam.ts               Sarvam language coverage and STT / TTS routing per language
    call-store.service.ts   signal-based call repository (localStorage, key tca.calls.v2) + trust counts
    search.service.ts       NL query parsing, synonym expansion, scoring, highlighting
    notification.service.ts toasts + reminder engine
    settings.service.ts
  data/
    verified-businesses.ts  verified business registry with preloaded greetings, voices and LLM instructions
    live-scenarios.ts       the four simulator scenarios (verified/English, unverified/Bahasa, scam/Bahasa, spam/English)
    mock-calls.ts           12 demo calls (11 English, 1 Bahasa; all four trust types)
  pages/                    dashboard, calls, call-detail, live-call, search, assistant, actions, settings
  shared/                   icon set, call row (with trust badge), pipes, read-aloud button
```

---

## 12. Testing

```bash
npm test               # 37 tests: trust rules, all four simulator flows, dashboard trust card, Bahasa search,
                       # Sarvam LLM prompt / parsing / fallback, TTS routing (Bulbul vs browser), read-aloud
npm run test:server    # 7 tests: Bulbul request shape and audio decoding, Bahasa → 415, speaker retry,
                       # missing key → 503, chat forwarding (Sarvam + self-hosted), health without leaking the key
```

**Highlights:**
- **Classifier consistency:** every demo call and simulator scenario must get the type the classifier computes, so the demo data can't drift from the rules.
- **False positives:** "keep the OTP ready", "location pin", and the user's own words don't trigger a scam.
- **Simulator flows:** each of the four scenarios is run end to end with fake timers. The scam scenario must be *unverified* at ring and *scam* mid-call.

---

## 13. What is real and what is simulated

Be clear about this in the client demo:

| Area | In this build |
|---|---|
| Trust lookup, scam rules, impersonation check, four-type classification | **Real logic**, running on every simulated call |
| Verified-business registry, spam reports | Real code; **demo data** (fictional businesses and numbers) |
| Spoken announcements, disclosure, read-aloud | **Real.** Browser voices, or Sarvam Bulbul through the proxy |
| Sarvam LLM and Bulbul integration | **Real code**, tested against a mocked Sarvam API. It hasn't been run against the live API in this repository's tests: run it once with a real key before the demo (`curl localhost:8787/api/health`, then step 2 of the demo script) |
| Speech-to-text | **Simulated.** The simulator plays scripted transcripts; the STT route is shown, not called |
| Call recording | **Simulated.** See [§14](#14-moving-to-production) |
| Action items in the simulator | From the script. With Sarvam, the summary and insights come from the LLM; extracting action items via the LLM is a next step |

---

## 14. Moving to production

1. **Data:** replace `CallStore`'s localStorage source with your backend (`GET /calls`, `PATCH /actions/:id` …).
2. **Verified business registry:** serve `VerifiedBusiness` records from your onboarding / KYC system and cache them on the device. Add review for business-edited greetings and instructions ([§4](#4-r1-verified-businesses-and-preloaded-instructions)).
3. **Spam reports:** replace `SPAM_REPORTS` with your reporting backend (user reports, DND complaints, operator data). Keep the promotional-series rule.
4. **Speech-to-text:** stream call audio to Sarvam Saaras for English and Google / Azure for `id-ID`, with diarization. Feed each final segment to `TrustService.scan()` for live scam alerts.
5. **LLM:** keep `SarvamAiProvider`. Move the prompt builders server-side if you don't want prompts in the client. Ask the model for action items too, and validate them as `analyze()` does for insights.
6. **Text-to-speech:** keep the proxy. Cache the fixed texts (greetings, announcements, disclosures). For Bahasa, add Google / Azure to the proxy and route `id-ID` to it.
7. **Call recording:** this depends on the platform:
   - **Android:** call-recording / accessibility APIs.
   - **VoIP or cloud telephony:** record through the integration.
   - **Operator side:** record in the network.
   - **iOS:** doesn't let third-party apps record native calls.
   - **On a real call:** the disclosure and announcements must be played **into the call audio** by the telephony layer, not on the phone speaker.

---

## 15. Security, privacy and compliance

- **API keys:** they live only in the proxy's `.env` (git-ignored; `.env.example` has no secrets). `/api/health` reports whether a key is set, never the key.
- **Proxy limits:** it accepts JSON bodies up to 1 MB and TTS text up to 2,500 characters (Sarvam's limit), and caps `max_tokens` at 4,096.
- **Consent:** recording needs consent. The app plays a disclosure in the caller's language and lets the user decline. Check local law:
  - **India:** Digital Personal Data Protection Act, 2023.
  - **Indonesia:** Personal Data Protection Law (UU PDP No. 27/2022).
- **Data residency:** option A sends transcripts to Sarvam's cloud. Options B and C keep them in your network.
- **Business instructions:** they're untrusted input to the LLM. Scam detection runs outside the LLM so instructions can't turn it off.

---

## 16. Brand and colour system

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
| success / warn / danger | `#16A34A` / `#D97706` / `#DC2626` | Sentiment, due dates, priorities; trust badges (verified / spam / scam) |

All tokens are in `src/styles.scss`, so a change there re-themes the whole app. Trust badges (`.trust.t-verified`, `.t-unverified`, `.t-spam`, `.t-scam`) are defined there too.

---

## 17. Sources

Sarvam facts in this README were checked against Sarvam's official pages in December 2026. Re-check them before quoting to the client; prices and model lists change.

- Sarvam API pricing: https://www.sarvam.ai/api-pricing
- Text-to-speech API reference (Bulbul): https://docs.sarvam.ai/api-reference-docs/text-to-speech/convert
- Chat completions API reference: https://docs.sarvam.ai/api-reference-docs/chat/completions
- Speech-to-text API reference (Saaras): https://docs.sarvam.ai/api-reference-docs/speech-to-text/transcribe
- sarvam-m model card: https://huggingface.co/sarvamai/sarvam-m
- sarvam-30b model card: https://huggingface.co/sarvamai/sarvam-30b
- Sarvam models on Hugging Face: https://huggingface.co/sarvamai/models
- Community GGUF build of sarvam-1: https://huggingface.co/bartowski/sarvam-1-GGUF
