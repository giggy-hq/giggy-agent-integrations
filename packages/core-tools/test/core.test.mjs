import test from 'node:test';
import assert from 'node:assert/strict';
import { defineTool, createToolKit, signGiggyWebhook } from '../src/index.mjs';

test('createToolKit validates inputs, executes MCP tools/call, and verifies Giggy webhooks', async () => {
  const kit = createToolKit({
    name: 'test-kit',
    provider: 'test',
    tools: [
      defineTool({
        name: 'echo_lead',
        description: 'Echo a lead',
        inputSchema: {
          type: 'object',
          properties: { email: { type: 'string' } },
          required: ['email']
        },
        execute: async ({ email }) => ({ saved: email })
      })
    ],
    webhookHandlers: {
      'session.completed': async (payload) => ({ loggedSession: payload.session_id })
    }
  });

  const bad = await kit.callTool('echo_lead', {});
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Missing required field: email/);

  const mcp = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: 'echo_lead', arguments: { email: 'a@b.com' } }
  });
  assert.equal(mcp.result.isError, false);
  assert.match(mcp.result.content[0].text, /a@b\.com/);

  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_1' });
  const sig = signGiggyWebhook(rawBody, 'whsec_test');
  const whOk = await kit.handleGiggyWebhook({ rawBody, signatureHeader: `sha256=${sig}`, secret: 'whsec_test' });
  assert.equal(whOk.status, 200);
  assert.equal(whOk.body.data.loggedSession, 'sess_1');

  const whBad = await kit.handleGiggyWebhook({ rawBody, signatureHeader: 'sha256=bad', secret: 'whsec_test' });
  assert.equal(whBad.status, 401);
});
