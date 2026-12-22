export const DEFAULT_WORKERS_AI_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
export const DEFAULT_GIGGY_API_BASE = 'https://api.giggy.speech';
export const DEFAULT_SYSTEM_PROMPT = 'You are a concise, natural-sounding voice assistant powered by Giggy Speech.';

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' }
  });
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function bytesToHex(buffer) {
  const bytes = new Uint8Array(buffer);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export async function signGiggySignatureWeb(rawBody, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
  return bytesToHex(sig);
}

export async function verifyGiggySignatureWeb(rawBody, signatureHeader, secret) {
  if (!rawBody || !signatureHeader || !secret) return false;
  const cleaned = String(signatureHeader).replace(/^sha256=/, '').toLowerCase();
  const expected = await signGiggySignatureWeb(rawBody, secret);
  return timingSafeEqual(cleaned, expected);
}

export function buildWorkersChatPayload(body = {}, env = {}) {
  const rawMessages = Array.isArray(body.messages)
    ? body.messages
    : body.transcript
      ? [{ role: 'user', content: String(body.transcript) }]
      : [];

  const systemPrompt = body.system_prompt || env.SYSTEM_PROMPT || DEFAULT_SYSTEM_PROMPT;
  const messages = rawMessages.some((m) => m?.role === 'system')
    ? rawMessages
    : [{ role: 'system', content: systemPrompt }, ...rawMessages];

  return {
    model: body.model || env.WORKERS_AI_MODEL || DEFAULT_WORKERS_AI_MODEL,
    messages,
    stream: body.stream !== false,
    temperature: body.temperature ?? 0.4,
    max_tokens: body.max_tokens ?? 512,
    ...(Array.isArray(body.tools) && body.tools.length > 0 ? { tools: body.tools } : {})
  };
}

export function handleHealth(env = {}) {
  return jsonResponse({
    ok: true,
    provider: 'cloudflare-workers',
    mode: env.UPSTREAM_BASE_URL ? 'upstream-proxy' : env.AI ? 'workers-ai' : 'unconfigured',
    defaultModel: env.WORKERS_AI_MODEL || DEFAULT_WORKERS_AI_MODEL
  });
}

export async function handleExternalBrain(request, env = {}, fetchImpl = globalThis.fetch) {
  if (env.BRAIN_AUTH_SECRET) {
    const auth = request.headers.get('authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!timingSafeEqual(token, env.BRAIN_AUTH_SECRET)) {
      return jsonResponse({ error: 'unauthorized' }, 401);
    }
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const payload = buildWorkersChatPayload(body, env);

  if (env.UPSTREAM_BASE_URL) {
    const upstreamUrl = `${env.UPSTREAM_BASE_URL.replace(/\/$/, '')}/chat/completions`;
    const upstream = await fetchImpl(upstreamUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(env.UPSTREAM_API_KEY ? { authorization: `Bearer ${env.UPSTREAM_API_KEY}` } : {})
      },
      body: JSON.stringify(payload)
    });
    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => '');
      return jsonResponse({ error: 'upstream_failed', status: upstream.status, detail: detail.slice(0, 300) }, 502);
    }
    const headers = new Headers();
    headers.set(
      'content-type',
      payload.stream ? 'text/event-stream; charset=utf-8' : 'application/json; charset=utf-8'
    );
    if (payload.stream) {
      headers.set('cache-control', 'no-cache, no-transform');
    }
    return new Response(upstream.body, { status: 200, headers });
  }

  if (env.AI && typeof env.AI.run === 'function') {
    const result = await env.AI.run(payload.model, {
      messages: payload.messages,
      stream: payload.stream,
      temperature: payload.temperature,
      max_tokens: payload.max_tokens
    });
    if (payload.stream && result instanceof ReadableStream) {
      return new Response(result, {
        status: 200,
        headers: {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-cache, no-transform'
        }
      });
    }
    return jsonResponse(result, 200);
  }

  return jsonResponse({ error: 'no_inference_backend_configured' }, 503);
}

export async function handleGiggyTts(request, env = {}, fetchImpl = globalThis.fetch) {
  if (!env.GIGGY_API_KEY) {
    return jsonResponse({ error: 'missing_giggy_api_key' }, 500);
  }
  const base = (env.GIGGY_API_BASE || DEFAULT_GIGGY_API_BASE).replace(/\/$/, '');
  const payload = await request.text();
  const res = await fetchImpl(`${base}/v1/tts`, {
    method: 'POST',
    headers: {
      'content-type': request.headers.get('content-type') || 'application/json',
      authorization: `Bearer ${env.GIGGY_API_KEY}`
    },
    body: payload
  });
  return new Response(res.body, {
    status: res.status,
    headers: { 'content-type': res.headers.get('content-type') || 'audio/mpeg' }
  });
}

export async function handleGiggyStt(request, env = {}, fetchImpl = globalThis.fetch) {
  if (!env.GIGGY_API_KEY) {
    return jsonResponse({ error: 'missing_giggy_api_key' }, 500);
  }
  const base = (env.GIGGY_API_BASE || DEFAULT_GIGGY_API_BASE).replace(/\/$/, '');
  const body = await request.arrayBuffer();
  const res = await fetchImpl(`${base}/v1/stt`, {
    method: 'POST',
    headers: {
      'content-type': request.headers.get('content-type') || 'application/octet-stream',
      authorization: `Bearer ${env.GIGGY_API_KEY}`
    },
    body
  });
  return new Response(res.body, {
    status: res.status,
    headers: { 'content-type': res.headers.get('content-type') || 'application/json; charset=utf-8' }
  });
}

export async function handleGiggyWebhook(request, env = {}) {
  const rawBody = await request.text();
  if (env.GIGGY_WEBHOOK_SECRET) {
    const signature = request.headers.get('x-giggy-signature') || '';
    const valid = await verifyGiggySignatureWeb(rawBody, signature, env.GIGGY_WEBHOOK_SECRET);
    if (!valid) {
      return jsonResponse({ ok: false, error: 'invalid_signature' }, 401);
    }
  }
  let payload;
  try {
    payload = JSON.parse(rawBody || '{}');
  } catch {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }
  return jsonResponse({
    ok: true,
    verified: Boolean(env.GIGGY_WEBHOOK_SECRET),
    event: payload.event || 'session.completed',
    sessionId: payload.session_id || payload.sessionId || null
  });
}

export function createWorkerFetch(fetchImpl = globalThis.fetch) {
  return async function fetchHandler(request, env = {}) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') {
      return handleHealth(env);
    }
    if (request.method === 'POST' && (url.pathname === '/v1/chat/completions' || url.pathname === '/giggy/respond')) {
      return handleExternalBrain(request, env, fetchImpl);
    }
    if (request.method === 'POST' && url.pathname === '/giggy/tts') {
      return handleGiggyTts(request, env, fetchImpl);
    }
    if (request.method === 'POST' && url.pathname === '/giggy/stt') {
      return handleGiggyStt(request, env, fetchImpl);
    }
    if (request.method === 'POST' && url.pathname === '/webhooks/giggy') {
      return handleGiggyWebhook(request, env);
    }
    return jsonResponse({ error: 'not_found' }, 404);
  };
}

export default {
  fetch: createWorkerFetch()
};
