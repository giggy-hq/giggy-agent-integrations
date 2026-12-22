import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createZendeskToolKit } from '../src/index.mjs';

function makeMockFetch(calls) {
  return async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ ticket: { id: 101 } }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
}

test('zendesk tools execute and validate inputs', async () => {
  const calls = [];
  const kit = createZendeskToolKit({
    subdomain: 'acme',
    email: 'agent@acme.example',
    apiToken: 'zd-tok',
    fetchImpl: makeMockFetch(calls)
  });

  const get = await kit.callTool('zendesk_get_ticket', { ticket_id: 101 });
  assert.equal(get.ok, true);
  assert.equal(calls[0].url, 'https://acme.zendesk.com/api/v2/tickets/101.json');
  assert.match(calls[0].options.headers.authorization, /^Basic /);

  const search = await kit.callTool('zendesk_search_tickets', { query: 'type:ticket status:open' });
  assert.equal(search.ok, true);
  assert.match(calls[1].url, /\/api\/v2\/search\.json\?query=/);

  const create = await kit.callTool('zendesk_create_ticket', { subject: 'Login help', body: 'Need password reset' });
  assert.equal(create.ok, true);
  assert.equal(calls[2].options.method, 'POST');

  const comment = await kit.callTool('zendesk_add_comment', { ticket_id: 101, body: 'Verified caller', is_public: false });
  assert.equal(comment.ok, true);
  assert.equal(calls[3].options.method, 'PUT');

  const bad = await kit.callTool('zendesk_create_ticket', { subject: 'Only subject' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Missing required field: body/);
});

test('zendesk MCP tools/call and signed webhook', async () => {
  const calls = [];
  const kit = createZendeskToolKit({
    subdomain: 'acme',
    email: 'agent@acme.example',
    apiToken: 'zd-tok',
    fetchImpl: makeMockFetch(calls)
  });

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: { name: 'zendesk_get_ticket', arguments: { ticket_id: 101 } }
  });
  assert.equal(rpc.result.isError, false);

  const rawBody = JSON.stringify({
    event: 'session.completed',
    session_id: 'sess_zd_1',
    summary: 'Resolved via voice agent',
    metadata: { ticket_id: 101 }
  });
  const secret = 'test_zd_secret';
  const sig = signGiggyWebhook(rawBody, secret);

  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret });
  assert.equal(webhook.status, 200);
  assert.equal(calls[1].options.method, 'PUT');
  assert.match(calls[1].url, /\/tickets\/101\.json$/);
});
