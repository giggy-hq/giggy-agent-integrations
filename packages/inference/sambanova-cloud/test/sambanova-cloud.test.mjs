import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMBANOVA_BASE_URL,
  SAMBANOVA_DEFAULT_MODEL,
  buildSambaNovaRequest,
  streamSambaNovaCompletion,
  createSambaNovaBrainServer,
  parseSseEvents
} from '../src/index.mjs';

test('buildSambaNovaRequest applies default Llama 3.3 70B model and prompt', () => {
  const req = buildSambaNovaRequest({
    preset: 'lowLatency',
    messages: [{ role: 'user', content: 'Where is my package?' }]
  });
  assert.equal(req.model, SAMBANOVA_DEFAULT_MODEL);
  assert.equal(req.max_tokens, 256);
  assert.equal(req.messages[0].role, 'system');
  assert.equal(req.messages[1].content, 'Where is my package?');
});

test('streamSambaNovaCompletion posts to SambaNova endpoint with Bearer key', async () => {
  let capturedUrl = '';
  let capturedInit = null;
  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return new Response('data: {"choices":[{"delta":{"content":"SambaNova reply"}}]}\n\ndata: [DONE]\n\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' }
    });
  };

  const res = await streamSambaNovaCompletion({
    apiKey: 'test-placeholder',
    messages: [{ role: 'user', content: 'Hello' }],
    fetchImpl: mockFetch
  });
  assert.equal(capturedUrl, `${SAMBANOVA_BASE_URL}/chat/completions`);
  assert.equal(capturedInit.headers.authorization, 'Bearer test-placeholder');
  const events = parseSseEvents(await res.text());
  assert.equal(events[0].data.choices[0].delta.content, 'SambaNova reply');
  assert.equal(events[1].done, true);
});

test('createSambaNovaBrainServer serves /health and streams /giggy/respond', async () => {
  const mockFetch = async () =>
    new Response('data: {"choices":[{"delta":{"content":"Fast response"}}]}\n\ndata: [DONE]\n\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' }
    });

  const server = createSambaNovaBrainServer({
    apiKey: 'test-placeholder',
    fetchImpl: mockFetch
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  try {
    const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(health.provider, 'sambanova-cloud');
    assert.equal(health.defaultModel, SAMBANOVA_DEFAULT_MODEL);

    const res = await fetch(`http://127.0.0.1:${port}/giggy/respond`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ transcript: 'Status update' })
    });
    assert.equal(res.status, 200);
    const events = parseSseEvents(await res.text());
    assert.equal(events[0].data.choices[0].delta.content, 'Fast response');
    assert.equal(events[1].done, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
