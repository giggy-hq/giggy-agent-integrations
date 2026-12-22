import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createSlackToolKit } from '../src/index.mjs';

function mockResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(body);
    }
  };
}

test('slack tools execute including Block Kit call summary', async () => {
  let lastPayload = null;
  const fetchImpl = async (url, opts) => {
    if (url.includes('users.lookupByEmail')) {
      return mockResponse({ ok: true, user: { id: 'U123', name: 'ada' } });
    }
    if (url.includes('chat.postMessage')) {
      lastPayload = JSON.parse(opts.body);
      return mockResponse({ ok: true, channel: lastPayload.channel, ts: '1700000000.000100' });
    }
    return mockResponse({ ok: false, error: 'unexpected' }, 404);
  };

  const kit = createSlackToolKit({ botToken: 'xoxb_test_placeholder', defaultChannel: 'C123', fetchImpl });

  const user = await kit.callTool('slack_lookup_user_by_email', { email: 'ada@example.com' });
  assert.equal(user.ok, true);
  assert.equal(user.data.user.id, 'U123');

  const msg = await kit.callTool('slack_post_message', { text: 'Hello from Giggy' });
  assert.equal(msg.ok, true);
  assert.equal(msg.data.channel, 'C123');

  const summary = await kit.callTool('slack_post_call_summary', {
    callId: 'call_42',
    caller: '+15551234567',
    summary: 'Customer scheduled onboarding.',
    outcome: 'booked',
    actionItems: ['Send invite']
  });
  assert.equal(summary.ok, true);
  assert.equal(Array.isArray(lastPayload.blocks), true);
  assert.equal(lastPayload.blocks[0].type, 'header');
});

test('slack validation, MCP tools/call, and signed session.completed webhook', async () => {
  const fetchImpl = async (_url, opts) => {
    const body = JSON.parse(opts.body);
    return mockResponse({ ok: true, channel: body.channel, ts: '1700000001.000200' });
  };
  const kit = createSlackToolKit({ botToken: 'xoxb_test_placeholder', defaultChannel: 'C999', fetchImpl });

  const bad = await kit.callTool('slack_post_call_summary', {});
  assert.equal(bad.ok, false);
  assert.match(bad.error, /summary/);

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: { name: 'slack_post_message', arguments: { text: 'Test via MCP' } }
  });
  assert.equal(rpc.result.isError, false);
  assert.equal(JSON.parse(rpc.result.content[0].text).channel, 'C999');

  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_sl_1', summary: 'Resolved billing question.' });
  const sig = signGiggyWebhook(rawBody, 'wh_secret');
  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret: 'wh_secret' });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.posted, true);
});
