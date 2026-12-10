import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHandler } from './sarvam-proxy.mjs';

/** Start the proxy on a random port with a fake upstream fetch. */
async function start(env, upstream) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return upstream(url, JSON.parse(init.body), calls.length);
  };
  const server = createServer(createHandler({ env, fetchImpl }));
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { base, post, calls, close: () => new Promise((r) => server.close(r)) };
}

const ok = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

test('TTS: calls Sarvam Bulbul with the key header and returns decoded audio', async () => {
  const p = await start({ SARVAM_API_KEY: 'k1' }, () => ok({ request_id: 'r', audios: [Buffer.from('MP3DATA').toString('base64')] }));
  const r = await p.post('/api/tts', { text: 'Hello there', lang: 'en-IN', speaker: 'ritu', rate: 1.25 });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'audio/mpeg');
  assert.equal(Buffer.from(await r.arrayBuffer()).toString(), 'MP3DATA');
  const c = p.calls[0];
  assert.equal(c.url, 'https://api.sarvam.ai/text-to-speech');
  assert.equal(c.init.headers['api-subscription-key'], 'k1');
  assert.deepEqual(
    { language_code: c.body.language_code, model: c.body.model, speaker: c.body.speaker, pace: c.body.pace, codec: c.body.output_audio_codec },
    { language_code: 'en-IN', model: 'bulbul:v3', speaker: 'ritu', pace: 1.25, codec: 'mp3' },
  );
  await p.close();
});

test('TTS: Bahasa (id-ID) is refused with 415, without calling Sarvam', async () => {
  const p = await start({ SARVAM_API_KEY: 'k1' }, () => assert.fail('should not call upstream'));
  const r = await p.post('/api/tts', { text: 'Halo', lang: 'id-ID' });
  assert.equal(r.status, 415);
  assert.equal((await r.json()).error, 'unsupported_language');
  await p.close();
});

test('TTS: retries without the speaker when the model rejects it', async () => {
  const p = await start({ SARVAM_API_KEY: 'k1', SARVAM_TTS_MODEL: 'bulbul:v4-flash' }, (_u, body, n) =>
    n === 1 ? new Response('bad speaker', { status: 400 }) : ok({ audios: [Buffer.from('A').toString('base64')] }),
  );
  const r = await p.post('/api/tts', { text: 'Hello', lang: 'en-IN', speaker: 'ritu' });
  assert.equal(r.status, 200);
  assert.equal(p.calls.length, 2);
  assert.equal(p.calls[1].body.speaker, undefined);
  await p.close();
});

test('TTS: 503 with a clear message when no API key is configured', async () => {
  const p = await start({}, () => assert.fail('should not call upstream'));
  const r = await p.post('/api/tts', { text: 'Hello', lang: 'en-IN' });
  assert.equal(r.status, 503);
  assert.match((await r.json()).error, /SARVAM_API_KEY/);
  await p.close();
});

test('Chat: forwards to Sarvam with model, both auth headers and extra body', async () => {
  const p = await start({ SARVAM_API_KEY: 'k2', LLM_EXTRA: '{"reasoning_effort":null}' }, () =>
    ok({ object: 'chat.completion', choices: [{ message: { role: 'assistant', content: '{"intro":"hi","bullets":[]}' } }] }),
  );
  const r = await p.post('/api/chat', { messages: [{ role: 'user', content: 'hi' }], max_tokens: 99999 });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).choices[0].message.content, '{"intro":"hi","bullets":[]}');
  const c = p.calls[0];
  assert.equal(c.url, 'https://api.sarvam.ai/v1/chat/completions');
  assert.equal(c.init.headers.Authorization, 'Bearer k2');
  assert.equal(c.init.headers['api-subscription-key'], 'k2');
  assert.equal(c.body.model, 'sarvam-105b');
  assert.equal(c.body.max_tokens, 4096);
  assert.equal(c.body.reasoning_effort, null);
  await p.close();
});

test('Chat: self-hosted OpenAI-compatible server (vLLM) needs no Sarvam key', async () => {
  const p = await start({ LLM_BASE_URL: 'http://gpu-box:8000/v1/', LLM_MODEL: 'sarvamai/sarvam-m' }, () => ok({ choices: [{ message: { content: 'ok' } }] }));
  const r = await p.post('/api/chat', { messages: [{ role: 'user', content: 'hi' }] });
  assert.equal(r.status, 200);
  assert.equal(p.calls[0].url, 'http://gpu-box:8000/v1/chat/completions');
  assert.equal(p.calls[0].body.model, 'sarvamai/sarvam-m');
  assert.equal(p.calls[0].init.headers['api-subscription-key'], undefined);
  await p.close();
});

test('Health reports configuration without leaking the key', async () => {
  const p = await start({ SARVAM_API_KEY: 'secret-key' }, () => assert.fail());
  const r = await fetch(p.base + '/api/health');
  const body = await r.text();
  assert.equal(r.status, 200);
  assert.ok(!body.includes('secret-key'));
  assert.equal(JSON.parse(body).sarvamKeySet, true);
  await p.close();
});
