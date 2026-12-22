import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOGETHER_BASE_URL,
  TOGETHER_DEFAULT_MODEL,
  buildTogetherRequest,
  streamTogetherCompletion,
  createTogetherBrainServer,
  parseSseEvents
} from '../src/index.mjs';

test('buildTogetherRequest uses default Turbo model and voice system prompt', () => {
  const req = buildTogetherRequest({
    messages: [{ role: 'user', content: 'Book a callback' }]
  });
  assert.equal(req.model, TOGETHER_DEFAULT_MODEL);
  assert.equal(req.stream, true);
  assert.equal(req.messages[0].role, 'system');
  assert.equal(req.messages[1].content, 'Book a callback');
});

test('streamTogetherCompletion posts to Together OpenAI-compatible endpoint', async () => {
  let capturedUrl = '';
  let capturedInit = null;
  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return new Response('data: {"choices":[{"delta":{"content":"Together reply"}}]}\n\ndata: [DONE]\n\n', {
      status: 200,
      headers: { 'content-type': 'text/event-stream' }
    });
  };

  const res = await streamTogetherCompletion({
    apiKey: 'test-placeholder',
    messages: [{ role: 'user', content: 'Hi' }],
    fetchImpl: mockFetch
  });
  assert.equal(capturedUrl, `${TOGETHER_BASE_URL}/chat/completions`);
  assert.equal(capturedInit.headers.authorization, 'Bearer test-placeholder');
  const events = parseSseEvents(await res.text());
  assert.equal(events[0].data.choices[0].delta.content, 'Together reply');
  assert.equal(events[1].done, true);
});

test('createTogetherBrainServer serves /health and proxies /v1/chat/completions', async () => {
  const mockFetch = async () =>
    new Response(JSON.stringify({ id: 'chatcmpl-1', choices: [{ message: { role: 'assistant', content: 'Ok' } }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });

  const server = createTogetherBrainServer({
    apiKey: 'test-placeholder',
    fetchImpl: mockFetch
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  try {
    const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(health.provider, 'together-ai');
    assert.equal(health.defaultModel, TOGETHER_DEFAULT_MODEL);

    const res = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ stream: false, messages: [{ role: 'user', content: 'Ping' }] })
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.choices[0].message.content, 'Ok');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
