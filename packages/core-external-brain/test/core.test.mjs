import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOpenAICompatibleRequest,
  parseSseEvents,
  createOpenAICompatibleBrainServer
} from '../src/index.mjs';

test('buildOpenAICompatibleRequest injects systemPrompt when missing', () => {
  const req = buildOpenAICompatibleRequest({
    model: 'llama-3.3-70b',
    systemPrompt: 'Be brief.',
    messages: [{ role: 'user', content: 'Hi' }]
  });
  assert.equal(req.messages.length, 2);
  assert.equal(req.messages[0].role, 'system');
  assert.equal(req.stream, true);
});

test('parseSseEvents parses JSON data chunks and [DONE]', () => {
  const events = parseSseEvents('data: {"choices":[{"delta":{"content":"Hello"}}]}\n\ndata: [DONE]\n');
  assert.equal(events.length, 2);
  assert.equal(events[0].data.choices[0].delta.content, 'Hello');
  assert.equal(events[1].done, true);
});

test('createOpenAICompatibleBrainServer enforces bearer auth and streams SSE', async () => {
  const mockFetch = async () =>
    new Response('data: {"choices":[{"delta":{"content":"Hi"}}]}\n\ndata: [DONE]\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' }
    });

  const server = createOpenAICompatibleBrainServer({
    providerName: 'test-provider',
    baseUrl: 'https://example.invalid/v1',
    apiKey: 'test-key',
    defaultModel: 'test-model',
    authSecret: 'brain-secret',
    fetchImpl: mockFetch
  });

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  try {
    const unauth = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'ping' }] })
    });
    assert.equal(unauth.status, 401);

    const ok = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer brain-secret'
      },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'ping' }] })
    });
    assert.equal(ok.status, 200);
    const body = await ok.text();
    assert.match(body, /"content":"Hi"/);
    assert.match(body, /\[DONE\]/);
  } finally {
    server.close();
  }
});
