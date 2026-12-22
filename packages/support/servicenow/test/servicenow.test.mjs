import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createServiceNowToolKit } from '../src/index.mjs';

function makeMockFetch(calls) {
  return async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ result: { sys_id: 'sn_001', number: 'INC0010001' } }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
}

test('servicenow tools execute and validate inputs', async () => {
  const calls = [];
  const kit = createServiceNowToolKit({
    instanceUrl: 'https://acme.service-now.com',
    username: 'api_user',
    password: 'api_password',
    fetchImpl: makeMockFetch(calls)
  });

  const byNum = await kit.callTool('servicenow_get_incident', { number: 'INC0010001' });
  assert.equal(byNum.ok, true);
  assert.match(calls[0].url, /\/api\/now\/table\/incident\?sysparm_query=number%3DINC0010001/);

  const create = await kit.callTool('servicenow_create_incident', { short_description: 'VPN down', urgency: '1' });
  assert.equal(create.ok, true);
  assert.equal(calls[1].options.method, 'POST');

  const update = await kit.callTool('servicenow_update_incident', { sys_id: 'sn_001', work_notes: 'Restarted tunnel' });
  assert.equal(update.ok, true);
  assert.equal(calls[2].options.method, 'PATCH');

  const user = await kit.callTool('servicenow_lookup_user', { email: 'ada@acme.example' });
  assert.equal(user.ok, true);
  assert.match(calls[3].url, /\/api\/now\/table\/sys_user\?/);

  const bad = await kit.callTool('servicenow_create_incident', { urgency: '2' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Missing required field: short_description/);
});

test('servicenow MCP tools/call and signed webhook', async () => {
  const calls = [];
  const kit = createServiceNowToolKit({
    instanceUrl: 'https://acme.service-now.com',
    bearerToken: 'sn-bearer',
    fetchImpl: makeMockFetch(calls)
  });

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 8,
    method: 'tools/call',
    params: { name: 'servicenow_get_incident', arguments: { sys_id: 'sn_001' } }
  });
  assert.equal(rpc.result.isError, false);
  assert.equal(calls[0].options.headers.authorization, 'Bearer sn-bearer');

  const rawBody = JSON.stringify({
    event: 'session.completed',
    session_id: 'sess_sn_1',
    summary: 'Verified recovery',
    metadata: { incident_sys_id: 'sn_001' }
  });
  const secret = 'test_sn_secret';
  const sig = signGiggyWebhook(rawBody, secret);

  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret });
  assert.equal(webhook.status, 200);
  assert.equal(calls[1].options.method, 'PATCH');
});
