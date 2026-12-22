import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createPalantirFoundryToolKit } from '../src/index.mjs';

function makeMockFetch(calls) {
  return async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ data: [{ primaryKey: 'cust_1' }], validation: { result: 'VALID' } }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
}

test('palantir foundry tools execute and validate inputs', async () => {
  const calls = [];
  const kit = createPalantirFoundryToolKit({
    hostname: 'acme.palantirfoundry.com',
    token: 'pf-tok',
    ontologyRid: 'ri.ontology.main.ontology.abc',
    fetchImpl: makeMockFetch(calls)
  });

  const search = await kit.callTool('foundry_search_objects', {
    object_type: 'Customer',
    where: { type: 'eq', field: 'status', value: 'active' }
  });
  assert.equal(search.ok, true);
  assert.match(calls[0].url, /\/api\/v2\/ontologies\/ri\.ontology\.main\.ontology\.abc\/objects\/Customer\/search$/);

  const get = await kit.callTool('foundry_get_object', { object_type: 'Customer', primary_key: 'cust_1' });
  assert.equal(get.ok, true);
  assert.match(calls[1].url, /\/objects\/Customer\/cust_1$/);

  const action = await kit.callTool('foundry_execute_action', {
    action_type: 'update-customer-tier',
    parameters: { customerId: 'cust_1', tier: 'enterprise' }
  });
  assert.equal(action.ok, true);
  assert.match(calls[2].url, /\/actions\/update-customer-tier\/apply$/);

  const bad = await kit.callTool('foundry_execute_action', { action_type: 'update-customer-tier' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Missing required field: parameters/);
});

test('palantir foundry MCP tools/call and signed webhook', async () => {
  const calls = [];
  const kit = createPalantirFoundryToolKit({
    hostname: 'acme.palantirfoundry.com',
    token: 'pf-tok',
    ontologyRid: 'ri.ontology.main.ontology.abc',
    fetchImpl: makeMockFetch(calls)
  });

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 10,
    method: 'tools/call',
    params: { name: 'foundry_get_object', arguments: { object_type: 'Customer', primary_key: 'cust_1' } }
  });
  assert.equal(rpc.result.isError, false);

  const rawBody = JSON.stringify({
    event: 'session.completed',
    session_id: 'sess_pf_1',
    summary: 'Ontology action recorded'
  });
  const secret = 'test_pf_secret';
  const sig = signGiggyWebhook(rawBody, secret);

  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret });
  assert.equal(webhook.status, 200);
  assert.match(calls[1].url, /\/actions\/log-voice-session\/apply$/);
});
