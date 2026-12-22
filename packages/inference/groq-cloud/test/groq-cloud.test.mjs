import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GROQ_BASE_URL,
  GROQ_DEFAULT_MODEL,
  VOICE_PRESETS,
  buildGroqRequest,
  streamGroqCompletion,
  createGroqBrainServer,
  parseSseEvents
} from '../src/index.mjs';

test('buildGroqRequest applies default voice preset and system prompt', () => {
  const req = buildGroqRequest({
    preset: 'ultraLowLatency',
    messages: [{ role: 'user', content: 'Check my order status' }]
  });
  assert.equal(req.model, VOICE_PRESETS.ultraLowLatency.model);
  assert.equal(req.stream, true);
  assert.equal(req.max_tokens, 256);
  assert.equal(req.messages[0].role, 'system');
  assert.equal(req.messages[1].content, 'Check my order status');
});

test('streamGroqCompletion sends OpenAI-compatible request to Groq endpoint', async () => {
  let capturedUrl = '';
  let capturedInit = null;
  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return new Response('data: {"choices":[{"delta":{"content":"Hi"}}]}\n\ndata: [DONE]\n\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' }
    });
  };

  const res = await streamGroqCompletion({
    apiKey: 'test-placeholder',
    messages: [{ role: 'user', content: 'Hello' }],
    fetchImpl: mockFetch
  });
  assert.equal(capturedUrl, `${GROQ_BASE_URL}/chat/completions`);
  assert.equal(capturedInit.headers.authorization, 'Bearer test-placeholder');
  const body = JSON.parse(capturedInit.body);
  assert.equal(body.model, GROQ_DEFAULT_MODEL);
  const events = parseSseEvents(await res.text());
  assert.equal(events.length, 2);
  assert.equal(events[0].data.choices[0].delta.content, 'Hi');
  assert.equal(events[1].done, true);
});

test('createGroqBrainServer serves /health, enforces auth, and streams /giggy/respond', async () => {
  const mockFetch = async () =>
    new Response('data: {"choices":[{"delta":{"content":"Hello from Groq"}}]}\n\ndata: [DONE]\n\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' }
    });

  const server = createGroqBrainServer({
    apiKey: 'test-placeholder',
    authSecret: 'brain-secret',
    fetchImpl: mockFetch
  });

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  try {
    const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.provider, 'groq-cloud');
    assert.equal(health.defaultModel, GROQ_DEFAULT_MODEL);

    const unauthRes = await fetch(`http://127.0.0.1:${port}/giggy/respond`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ transcript: 'Hello' })
    });
    assert.equal(unauthRes.status, 401);

    const streamRes = await fetch(`http://127.0.0.1:${port}/giggy/respond`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer brain-secret'
      },
      body: JSON.stringify({ transcript: 'Hello' })
    });
    assert.equal(streamRes.status, 200);
    assert.match(streamRes.headers.get('content-type') || '', /text\/event-stream/);
    const events = parseSseEvents(await streamRes.text());
    assert.equal(events[0].data.choices[0].delta.content, 'Hello from Groq');
    assert.equal(events[1].done, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
