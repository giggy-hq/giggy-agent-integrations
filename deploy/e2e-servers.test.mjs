import test from 'node:test';
import assert from 'node:assert/strict';
import { ALLOWED_PACKAGES, startIntegration } from './start-integration.mjs';

const SERVER_TARGETS = Array.from(ALLOWED_PACKAGES.values()).filter(
  (entry) => entry.kind === 'external-brain' || entry.kind === 'toolkit'
);
const BRAIN_TARGETS = SERVER_TARGETS.filter((entry) => entry.kind === 'external-brain');
const TOOLKIT_TARGETS = SERVER_TARGETS.filter((entry) => entry.kind === 'toolkit');

const TEST_WEBHOOK_SECRET = 'giggy-e2e-webhook-signing-value';
const TEST_BRAIN_SECRET = 'giggy-e2e-brain-bearer-value';

function closeServer(server) {
  return new Promise((resolve, reject) => {
    if (!server) {
      resolve();
      return;
    }
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    server.close((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

async function withEnv(overrides, fn) {
  const previous = new Map();
  for (const [key, value] of Object.entries(overrides)) {
    previous.set(key, process.env[key]);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  try {
    return await fn();
  } finally {
    for (const [key, value] of previous.entries()) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

test('server-capable target inventory covers all 3 external-brain and 24 toolkit packages', () => {
  assert.equal(BRAIN_TARGETS.length, 3, 'expected 3 external-brain targets');
  assert.equal(TOOLKIT_TARGETS.length, 24, 'expected 24 toolkit targets');
  assert.equal(SERVER_TARGETS.length, 27, 'expected 27 total server-capable targets');
});

for (const target of SERVER_TARGETS) {
  test(`e2e HTTP boot: ${target.packageName} (${target.kind})`, async () => {
    const envOverrides = {
      GIGGY_WEBHOOK_SECRET: TEST_WEBHOOK_SECRET,
      GIGGY_BRAIN_SECRET: TEST_BRAIN_SECRET
    };
    if (target.kind === 'external-brain' && target.apiKeyEnv) {
      envOverrides[target.apiKeyEnv] = 'placeholder-local-test-key';
    }

    await withEnv(envOverrides, async () => {
      let started;
      try {
        started = await startIntegration({
          packageName: target.packageName,
          port: 0,
          host: '127.0.0.1'
        });

        assert.equal(started.mode, 'server');
        assert.ok(started.server, 'expected HTTP server instance');

        const addr = started.server.address();
        assert.equal(typeof addr, 'object');
        assert.ok(addr && addr.port > 0, 'expected ephemeral port > 0');
        assert.equal(started.port, addr.port, 'expected startIntegration to report bound port');

        const baseUrl = `http://127.0.0.1:${addr.port}`;

        // 1. GET /health
        const healthRes = await fetch(`${baseUrl}/health`);
        assert.equal(healthRes.status, 200, `${target.packageName} /health should return 200`);
        const healthBody = await healthRes.json();
        assert.equal(healthBody.ok, true, `${target.packageName} /health ok should be true`);

        if (target.kind === 'toolkit') {
          // 2. GET /tools
          const toolsRes = await fetch(`${baseUrl}/tools`);
          assert.equal(toolsRes.status, 200, `${target.packageName} /tools should return 200`);
          const toolsBody = await toolsRes.json();
          assert.ok(Array.isArray(toolsBody.tools), 'tools should be an array');
          assert.ok(toolsBody.tools.length > 0, 'tools array should be non-empty');

          // 3. POST /mcp initialize
          const initRes = await fetch(`${baseUrl}/mcp`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              method: 'initialize',
              params: {}
            })
          });
          assert.equal(initRes.status, 200, `${target.packageName} /mcp initialize should return 200`);
          const initBody = await initRes.json();
          assert.equal(initBody.jsonrpc, '2.0');
          assert.equal(initBody.id, 1);
          assert.ok(initBody.result?.capabilities?.tools, 'initialize should advertise tools capability');

          // 4. POST /mcp tools/list
          const listRes = await fetch(`${baseUrl}/mcp`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: 2,
              method: 'tools/list',
              params: {}
            })
          });
          assert.equal(listRes.status, 200, `${target.packageName} /mcp tools/list should return 200`);
          const listBody = await listRes.json();
          assert.equal(listBody.jsonrpc, '2.0');
          assert.equal(listBody.id, 2);
          assert.ok(Array.isArray(listBody.result?.tools), 'tools/list result.tools should be an array');
          assert.equal(listBody.result.tools.length, toolsBody.tools.length);

          // 5. POST /mcp invalid JSON
          const badJsonRes = await fetch(`${baseUrl}/mcp`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{invalid-json'
          });
          assert.equal(badJsonRes.status, 400, `${target.packageName} /mcp invalid JSON should return 400`);
          const badJsonBody = await badJsonRes.json();
          assert.equal(badJsonBody.jsonrpc, '2.0');
          assert.equal(badJsonBody.error?.code, -32700);

          // 6. POST /webhooks/giggy with bad signature
          const webhookRes = await fetch(`${baseUrl}/webhooks/giggy`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-giggy-signature': 'sha256=invalid-signature'
            },
            body: JSON.stringify({ event: 'session.completed' })
          });
          assert.equal(webhookRes.status, 401, `${target.packageName} /webhooks/giggy bad signature should return 401`);
        } else if (target.kind === 'external-brain') {
          // 2. POST /v1/chat/completions without Bearer token
          const authRes = await fetch(`${baseUrl}/v1/chat/completions`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              messages: [{ role: 'user', content: 'ping' }]
            })
          });
          assert.equal(
            authRes.status,
            401,
            `${target.packageName} /v1/chat/completions without Bearer token should return 401`
          );
        }
      } finally {
        await closeServer(started?.server);
      }
    });
  });
}
