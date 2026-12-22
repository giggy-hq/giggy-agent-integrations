import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {
  DEFAULT_WORKERS_AI_MODEL,
  createWorkerFetch,
  signGiggySignatureWeb,
  verifyGiggySignatureWeb
} from '../src/index.mjs';

test('default export exposes standard Cloudflare Workers fetch handler', async () => {
  assert.equal(typeof worker.fetch, 'function');
  const res = await worker.fetch(new Request('https://edge.example.com/health'), {});
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.provider, 'cloudflare-workers');
  assert.equal(body.defaultModel, DEFAULT_WORKERS_AI_MODEL);
});

test('Web Crypto HMAC webhook verification accepts valid signature and rejects invalid', async () => {
  const secret = 'test-webhook-secret';
  const payload = JSON.stringify({ event: 'session.completed', session_id: 'sess_123' });
  const sig = await signGiggySignatureWeb(payload, secret);

  assert.equal(await verifyGiggySignatureWeb(payload, `sha256=${sig}`, secret), true);
  assert.equal(await verifyGiggySignatureWeb(payload, 'sha256=deadbeef', secret), false);

  const okRes = await worker.fetch(
    new Request('https://edge.example.com/webhooks/giggy', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-giggy-signature': `sha256=${sig}` },
      body: payload
    }),
    { GIGGY_WEBHOOK_SECRET: secret }
  );
  assert.equal(okRes.status, 200);
  const okBody = await okRes.json();
  assert.equal(okBody.verified, true);
  assert.equal(okBody.sessionId, 'sess_123');

  const badRes = await worker.fetch(
    new Request('https://edge.example.com/webhooks/giggy', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-giggy-signature': 'sha256=invalid' },
      body: payload
    }),
    { GIGGY_WEBHOOK_SECRET: secret }
  );
  assert.equal(badRes.status, 401);
});

test('Workers AI binding streams SSE response when UPSTREAM_BASE_URL is unset', async () => {
  let calledModel = '';
  const env = {
    AI: {
      async run(model) {
        calledModel = model;
        return new ReadableStream({
          start(controller) {
            const enc = new TextEncoder();
            controller.enqueue(enc.encode('data: {"response":"Edge hi"}\n\n'));
            controller.enqueue(enc.encode('data: [DONE]\n\n'));
            controller.close();
          }
        });
      }
    }
  };
  const res = await worker.fetch(
    new Request('https://edge.example.com/giggy/respond', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ transcript: 'Hello edge' })
    }),
    env
  );
  assert.equal(res.status, 200);
  assert.equal(calledModel, DEFAULT_WORKERS_AI_MODEL);
  assert.match(res.headers.get('content-type') || '', /text\/event-stream/);
  const text = await res.text();
  assert.match(text, /Edge hi/);
});

test('Giggy TTS and STT gateway routes forward xi-api-key to canonical Giggy API endpoints', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, apiKey: init.headers['xi-api-key'] });
    if (url.endsWith('/v1/text-to-speech')) {
      return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    }
    return new Response(JSON.stringify({ transcript: 'hello world' }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
  const handler = createWorkerFetch(mockFetch);
  const env = { GIGGY_API_KEY: 'test-placeholder', GIGGY_API_BASE: 'https://mock.giggy.ai' };

  const ttsRes = await handler(
    new Request('https://edge.example.com/giggy/tts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'Hello' })
    }),
    env
  );
  assert.equal(ttsRes.status, 200);
  assert.equal(ttsRes.headers.get('content-type'), 'audio/mpeg');

  const sttRes = await handler(
    new Request('https://edge.example.com/giggy/stt', {
      method: 'POST',
      headers: { 'content-type': 'audio/wav' },
      body: new Uint8Array([9, 8, 7])
    }),
    env
  );
  assert.equal(sttRes.status, 200);
  const sttBody = await sttRes.json();
  assert.equal(sttBody.transcript, 'hello world');
  assert.deepEqual(
    calls.map((c) => c.url),
    ['https://mock.giggy.ai/v1/text-to-speech', 'https://mock.giggy.ai/v1/audio/transcriptions']
  );
  assert.deepEqual(
    calls.map((c) => c.apiKey),
    ['test-placeholder', 'test-placeholder']
  );
});
