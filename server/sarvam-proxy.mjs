#!/usr/bin/env node
/**
 * Sarvam proxy for the call assistant demo. Node 20+, no dependencies.
 *
 * Keeps the API key on the server and exposes two endpoints to the Angular app:
 *   POST /api/tts   { text, lang, speaker?, rate? }      → audio/mpeg  (Sarvam Bulbul)
 *   POST /api/chat  { messages, temperature?, max_tokens? } → OpenAI-style chat completion
 *                   (Sarvam cloud, or any OpenAI-compatible server such as vLLM serving sarvam-m)
 *   GET  /api/health
 *
 * Configure with environment variables or a .env file in the project root (see .env.example).
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Languages this proxy voices with Sarvam Bulbul. The app uses English and Bahasa only, and
 * Bulbul has no Bahasa voice (Sarvam API reference, Dec 2026), so only English goes to Sarvam.
 * Bahasa requests get 415 and the app uses a browser / Google / Azure voice instead.
 */
export const SARVAM_TTS_LANGS = ['en-IN'];
const MAX_TTS_CHARS = 2500;
const MAX_BODY = 1_000_000;

/** Minimal .env loader: KEY=value lines, # comments, optional quotes. Existing env wins. */
export function loadEnvFile(path, env = process.env) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || env[m[1]] !== undefined) continue;
    env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

export function config(env = process.env) {
  const sarvamKey = env.SARVAM_API_KEY ?? '';
  return {
    port: Number(env.PORT ?? 8787),
    sarvamKey,
    ttsUrl: env.SARVAM_TTS_URL ?? 'https://api.sarvam.ai/text-to-speech',
    ttsModel: env.SARVAM_TTS_MODEL ?? 'bulbul:v3',
    ttsSpeaker: env.SARVAM_TTS_SPEAKER ?? '',
    llmBaseUrl: (env.LLM_BASE_URL ?? 'https://api.sarvam.ai/v1').replace(/\/$/, ''),
    llmModel: env.LLM_MODEL ?? 'sarvam-105b',
    llmKey: env.LLM_API_KEY ?? sarvamKey,
    /** Extra JSON merged into every chat request, e.g. {"reasoning_effort":null} */
    llmExtra: env.LLM_EXTRA ? JSON.parse(env.LLM_EXTRA) : {},
  };
}

const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw Object.assign(new Error('Request body too large'), { status: 413 });
    chunks.push(c);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw Object.assign(new Error('Body must be JSON'), { status: 400 });
  }
}

export function createHandler({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const cfg = config(env);

  async function tts(body, res) {
    const text = String(body.text ?? '').trim();
    const lang = String(body.lang ?? '');
    if (!text) return json(res, 400, { error: 'text is required' });
    if (text.length > MAX_TTS_CHARS) return json(res, 413, { error: `text is over ${MAX_TTS_CHARS} characters; split it` });
    if (!SARVAM_TTS_LANGS.includes(lang)) {
      return json(res, 415, { error: 'unsupported_language', message: `Sarvam Bulbul has no voice for ${lang}. Use a browser, Google or Azure voice.` });
    }
    if (!cfg.sarvamKey) return json(res, 503, { error: 'SARVAM_API_KEY is not set on the proxy' });

    const pace = Math.min(2, Math.max(0.5, Number(body.rate) || 1));
    const call = (speaker) =>
      fetchImpl(cfg.ttsUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-subscription-key': cfg.sarvamKey },
        body: JSON.stringify({
          text,
          language_code: lang,
          model: cfg.ttsModel,
          ...(speaker ? { speaker } : {}),
          pace,
          output_audio_codec: 'mp3',
          speech_sample_rate: 24000,
        }),
      });

    const speaker = body.speaker || cfg.ttsSpeaker;
    let r = await call(speaker);
    // Speaker names are model-specific (e.g. bulbul:v3 vs bulbul:v4-flash): retry with the model's default.
    if (r.status === 400 && speaker) r = await call('');
    if (!r.ok) return json(res, 502, { error: 'sarvam_tts_failed', status: r.status, detail: (await r.text()).slice(0, 500) });

    const data = await r.json();
    const audio = data?.audios?.[0];
    if (!audio) return json(res, 502, { error: 'sarvam_tts_empty' });
    const buf = Buffer.from(audio, 'base64');
    res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': buf.length, 'Cache-Control': 'no-store' });
    res.end(buf);
  }

  async function chat(body, res) {
    if (!Array.isArray(body.messages) || !body.messages.length) return json(res, 400, { error: 'messages is required' });
    const isSarvam = /(^|\.)sarvam\.ai$/.test(new URL(cfg.llmBaseUrl).hostname);
    if (isSarvam && !cfg.llmKey) return json(res, 503, { error: 'SARVAM_API_KEY is not set on the proxy' });

    const headers = { 'Content-Type': 'application/json' };
    if (cfg.llmKey) headers.Authorization = `Bearer ${cfg.llmKey}`;
    if (isSarvam) headers['api-subscription-key'] = cfg.llmKey;

    const r = await fetchImpl(`${cfg.llmBaseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: cfg.llmModel,
        messages: body.messages,
        temperature: body.temperature ?? 0.2,
        max_tokens: Math.min(Number(body.max_tokens) || 1200, 4096),
        ...cfg.llmExtra,
      }),
    });
    const text = await r.text();
    res.writeHead(r.ok ? 200 : 502, { 'Content-Type': 'application/json' });
    res.end(r.ok ? text : JSON.stringify({ error: 'llm_failed', status: r.status, detail: text.slice(0, 500) }));
  }

  return async (req, res) => {
    try {
      const path = new URL(req.url ?? '/', 'http://localhost').pathname;
      if (req.method === 'GET' && path === '/api/health') {
        return json(res, 200, {
          ok: true,
          sarvamKeySet: !!cfg.sarvamKey,
          tts: { model: cfg.ttsModel, languages: SARVAM_TTS_LANGS },
          llm: { baseUrl: cfg.llmBaseUrl, model: cfg.llmModel },
        });
      }
      if (req.method === 'POST' && path === '/api/tts') return await tts(await readJson(req), res);
      if (req.method === 'POST' && path === '/api/chat') return await chat(await readJson(req), res);
      json(res, 404, { error: 'not_found' });
    } catch (e) {
      json(res, e.status ?? 500, { error: e.message ?? 'proxy_error' });
    }
  };
}

// Started directly (npm run server): load .env and listen.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  loadEnvFile(join(dirname(fileURLToPath(import.meta.url)), '..', '.env'));
  const cfg = config();
  createServer(createHandler()).listen(cfg.port, () => {
    console.log(`Sarvam proxy on http://localhost:${cfg.port}`);
    console.log(`  TTS ${cfg.ttsModel} · LLM ${cfg.llmModel} at ${cfg.llmBaseUrl}`);
    if (!cfg.sarvamKey) console.warn('  SARVAM_API_KEY is not set: /api/tts and Sarvam-hosted /api/chat will return 503.');
  });
}
