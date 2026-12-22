import http from 'node:http';
import crypto from 'node:crypto';

export function validateInput(schema = {}, input = {}) {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { valid: false, error: 'Input must be a JSON object' };
  }
  const required = Array.isArray(schema.required) ? schema.required : [];
  for (const field of required) {
    if (input[field] === undefined || input[field] === null || input[field] === '') {
      return { valid: false, error: `Missing required field: ${field}` };
    }
  }
  const props = schema.properties || {};
  for (const [key, def] of Object.entries(props)) {
    if (input[key] === undefined) continue;
    if (def.type === 'string' && typeof input[key] !== 'string') {
      return { valid: false, error: `Field "${key}" must be a string` };
    }
    if (def.type === 'number' && typeof input[key] !== 'number') {
      return { valid: false, error: `Field "${key}" must be a number` };
    }
    if (def.type === 'boolean' && typeof input[key] !== 'boolean') {
      return { valid: false, error: `Field "${key}" must be a boolean` };
    }
    if (def.type === 'array' && !Array.isArray(input[key])) {
      return { valid: false, error: `Field "${key}" must be an array` };
    }
    if (def.type === 'object' && (typeof input[key] !== 'object' || input[key] === null || Array.isArray(input[key]))) {
      return { valid: false, error: `Field "${key}" must be an object` };
    }
  }
  return { valid: true };
}

export function defineTool({ name, description, inputSchema, execute }) {
  if (!name || !description || typeof execute !== 'function') {
    throw new Error('Tool requires name, description, and execute()');
  }
  return {
    name,
    description,
    inputSchema: inputSchema || { type: 'object', properties: {}, required: [] },
    execute
  };
}

export async function providerFetch(url, options = {}, fetchImpl = globalThis.fetch) {
  const res = await fetchImpl(url, options);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    throw new Error(`Provider HTTP ${res.status}: ${(json?.message || json?.error || text).toString().slice(0, 240)}`);
  }
  return json ?? { raw: text };
}

export function signGiggyWebhook(rawBody, secret) {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function verifyGiggyWebhook(rawBody, signatureHeader, secret) {
  if (!rawBody || !signatureHeader || !secret) return false;
  const cleaned = String(signatureHeader).replace(/^sha256=/, '');
  const expected = signGiggyWebhook(rawBody, secret);
  const a = Buffer.from(cleaned);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function readRawBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > maxBytes) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export function createToolKit({ name, version = '1.0.0', provider, tools = [], webhookHandlers = {} }) {
  const toolMap = new Map(tools.map((t) => [t.name, t]));

  return {
    name,
    version,
    provider,
    listTools() {
      return tools.map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema
      }));
    },
    listOpenAITools() {
      return tools.map((t) => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.inputSchema
        }
      }));
    },
    async callTool(toolName, args = {}, ctx = {}) {
      const tool = toolMap.get(toolName);
      if (!tool) {
        return { ok: false, error: `Unknown tool: ${toolName}` };
      }
      const check = validateInput(tool.inputSchema, args);
      if (!check.valid) {
        return { ok: false, error: check.error };
      }
      try {
        const data = await tool.execute(args, ctx);
        return { ok: true, data };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    },
    async handleMcpJsonRpc(rpc, ctx = {}) {
      const id = rpc?.id ?? null;
      if (rpc?.method === 'initialize') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2025-03-26',
            serverInfo: { name, version },
            capabilities: { tools: {} }
          }
        };
      }
      if (rpc?.method === 'tools/list') {
        return { jsonrpc: '2.0', id, result: { tools: this.listTools() } };
      }
      if (rpc?.method === 'tools/call') {
        const { name: toolName, arguments: args = {} } = rpc.params || {};
        const result = await this.callTool(toolName, args, ctx);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            isError: !result.ok,
            content: [{ type: 'text', text: JSON.stringify(result.ok ? result.data : { error: result.error }) }]
          }
        };
      }
      return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } };
    },
    async handleGiggyWebhook({ rawBody, signatureHeader, secret, ctx = {} }) {
      if (secret && !verifyGiggyWebhook(rawBody, signatureHeader, secret)) {
        return { status: 401, body: { ok: false, error: 'invalid_signature' } };
      }
      let payload;
      try {
        payload = JSON.parse(rawBody || '{}');
      } catch {
        return { status: 400, body: { ok: false, error: 'invalid_json' } };
      }
      const event = payload.event || 'session.completed';
      const handler = webhookHandlers[event] || webhookHandlers['*'];
      if (!handler) {
        return { status: 200, body: { ok: true, ignored: true, event } };
      }
      const data = await handler(payload, ctx);
      return { status: 200, body: { ok: true, event, data } };
    },
    createHttpServer({ webhookSecret, ctx = {} } = {}) {
      return http.createServer(async (req, res) => {
        const url = new URL(req.url || '/', 'http://localhost');
        if (req.method === 'GET' && url.pathname === '/health') {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ ok: true, name, provider, tools: tools.length }));
          return;
        }
        if (req.method === 'GET' && url.pathname === '/tools') {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ tools: this.listTools(), openai_tools: this.listOpenAITools() }));
          return;
        }
        if (req.method === 'POST' && url.pathname === '/mcp') {
          const raw = await readRawBody(req);
          let rpc;
          try {
            rpc = JSON.parse(raw || '{}');
          } catch {
            res.writeHead(400, { 'content-type': 'application/json' });
            res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }));
            return;
          }
          const out = await this.handleMcpJsonRpc(rpc, ctx);
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify(out));
          return;
        }
        if (req.method === 'POST' && url.pathname === '/webhooks/giggy') {
          const raw = await readRawBody(req);
          const out = await this.handleGiggyWebhook({
            rawBody: raw,
            signatureHeader: req.headers['x-giggy-signature'],
            secret: webhookSecret,
            ctx
          });
          res.writeHead(out.status, { 'content-type': 'application/json' });
          res.end(JSON.stringify(out.body));
          return;
        }
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'not_found' }));
      });
    }
  };
}
