import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createSalesforceToolKit } from '../src/index.mjs';

function makeMockFetch(calls) {
  return async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ ok: true, id: '003TEST000001', records: [{ Id: '003TEST000001' }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
}

test('salesforce tools execute and validate inputs', async () => {
  const calls = [];
  const kit = createSalesforceToolKit({
    instanceUrl: 'https://test.my.salesforce.com',
    accessToken: 'test-token',
    fetchImpl: makeMockFetch(calls)
  });

  const lookup = await kit.callTool('salesforce_lookup_contact', { email: 'ada@example.com' });
  assert.equal(lookup.ok, true);
  assert.match(calls[0].url, /\/services\/data\/v60\.0\/query\?q=/);
  assert.equal(calls[0].options.headers.authorization, 'Bearer test-token');

  const lead = await kit.callTool('salesforce_create_lead', { last_name: 'Lovelace', company: 'Analytical Inc' });
  assert.equal(lead.ok, true);
  assert.match(calls[1].url, /\/sobjects\/Lead$/);

  const sfCase = await kit.callTool('salesforce_create_case', { subject: 'Billing issue', priority: 'High' });
  assert.equal(sfCase.ok, true);
  assert.match(calls[2].url, /\/sobjects\/Case$/);

  const callLog = await kit.callTool('salesforce_log_call_activity', { subject: 'Follow-up call', duration_seconds: 120 });
  assert.equal(callLog.ok, true);
  assert.match(calls[3].url, /\/sobjects\/Task$/);

  const badLead = await kit.callTool('salesforce_create_lead', { email: 'missing@example.com' });
  assert.equal(badLead.ok, false);
  assert.match(badLead.error, /Missing required field: last_name/);
});

test('salesforce MCP tools/call and signed webhook dispatch', async () => {
  const calls = [];
  const kit = createSalesforceToolKit({
    instanceUrl: 'https://test.my.salesforce.com',
    accessToken: 'test-token',
    fetchImpl: makeMockFetch(calls)
  });

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'salesforce_create_case', arguments: { subject: 'API outage' } }
  });
  assert.equal(rpc.id, 7);
  assert.equal(rpc.result.isError, false);

  const rawBody = JSON.stringify({
    event: 'session.completed',
    session_id: 'sess_sf_1',
    summary: 'Resolved billing question',
    duration_seconds: 95
  });
  const secret = 'test_webhook_secret';
  const sig = signGiggyWebhook(rawBody, secret);

  const badWebhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: 'invalid', secret });
  assert.equal(badWebhook.status, 401);

  const okWebhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret });
  assert.equal(okWebhook.status, 200);
  assert.equal(okWebhook.body.event, 'session.completed');
  assert.match(calls[calls.length - 1].url, /\/sobjects\/Task$/);
});
