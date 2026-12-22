import http from 'node:http';
import crypto from 'node:crypto';

export function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function buildOpenAICompatibleRequest({
  model,
  messages = [],
  systemPrompt,
  stream = true,
  temperature = 0.4,
  maxTokens = 512,
  tools
}) {
  const normalizedMessages = [];
  if (systemPrompt && !messages.some((m) => m.role === 'system')) {
    normalizedMessages.push({ role: 'system', content: systemPrompt });
  }
  for (const m of messages) {
    if (m && typeof m.role === 'string' && m.content !== undefined) {
      normalizedMessages.push({ role: m.role, content: m.content });
    }
  }
  const body = {
    model,
    messages: normalizedMessages,
    stream,
    temperature,
    max_tokens: maxTokens
  };
  if (Array.isArray(tools) && tools.length > 0) {
    body.tools = tools;
  }
  return body;
}

export function parseSseEvents(text) {
  const events = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) continue;
    const payload = trimmed.slice(5).trim();
    if (!payload) continue;
    if (payload === '[DONE]') {
      events.push({ done: true, data: null });
      continue;
    }
    try {
      events.push({ done: false, data: JSON.parse(payload) });
    } catch {
      events.push({ done: false, raw: payload });
    }
  }
  return events;
}

export async function forwardOpenAIStream({
  baseUrl,
  apiKey,
  payload,
  extraHeaders = {},
  fetchImpl = globalThis.fetch,
  signal
}) {
  if (!baseUrl) throw new Error('baseUrl is required');
  if (!apiKey) throw new Error('apiKey is required');
  const url = `${baseUrl.replace(/\/$/, '')}/chat/completions`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
      ...extraHeaders
    },
    body: JSON.stringify(payload),
    signal
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Upstream inference error (${res.status}): ${errText.slice(0, 300)}`);
  }
  return res;
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

export function createOpenAICompatibleBrainServer({
  providerName,
  baseUrl,
  apiKey,
  defaultModel,
  systemPrompt = 'You are a concise, natural-sounding voice assistant powered by Giggy Speech.',
  authSecret,
  extraHeaders = {},
  fetchImpl = globalThis.fetch
}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost');

    if (req.method === 'GET' && url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, provider: providerName, defaultModel }));
      return;
    }

    if (authSecret) {
      const auth = req.headers.authorization || '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
      if (!timingSafeEqualStr(token, authSecret)) {
        res.writeHead(401, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'unauthorized' }));
        return;
      }
    }

    if (req.method === 'POST' && (url.pathname === '/v1/chat/completions' || url.pathname === '/giggy/respond')) {
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
        return;
      }

      const messages = Array.isArray(body.messages)
        ? body.messages
        : body.transcript
          ? [{ role: 'user', content: String(body.transcript) }]
          : [];

      const payload = buildOpenAICompatibleRequest({
        model: body.model || defaultModel,
        messages,
        systemPrompt: body.system_prompt || systemPrompt,
        stream: body.stream !== false,
        temperature: body.temperature ?? 0.4,
        maxTokens: body.max_tokens ?? 512,
        tools: body.tools
      });

      const controller = new AbortController();
      res.on('close', () => {
        if (!res.writableEnded) controller.abort();
      });

      try {
        const upstream = await forwardOpenAIStream({
          baseUrl,
          apiKey,
          payload,
          extraHeaders,
          fetchImpl,
          signal: controller.signal
        });

        if (payload.stream) {
          res.writeHead(200, {
            'content-type': 'text/event-stream; charset=utf-8',
            'cache-control': 'no-cache, no-transform',
            connection: 'keep-alive'
          });
          if (upstream.body && typeof upstream.body.getReader === 'function') {
            const reader = upstream.body.getReader();
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              res.write(Buffer.from(value));
            }
          } else {
            const text = await upstream.text();
            res.write(text);
          }
          res.end();
        } else {
          const text = await upstream.text();
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(text);
        }
      } catch (err) {
        if (!res.headersSent) {
          res.writeHead(502, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'upstream_failed', detail: err.message }));
        } else {
          res.end();
        }
      }
      return;
    }

    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'not_found' }));
  });
}
