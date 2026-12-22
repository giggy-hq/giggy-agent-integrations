import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createHubspotToolKit } from '../src/index.mjs';

function mockResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(body);
    }
  };
}

test('hubspot CRM v3 tools execute via mocked fetch', async () => {
  const fetchImpl = async (url, opts) => {
    if (url.endsWith('/contacts/search')) {
      return mockResponse({ results: [{ id: 'ct_1', properties: { email: 'ada@example.com' } }] });
    }
    if (url.endsWith('/contacts/ct_1') && opts.method === 'PATCH') {
      return mockResponse({ id: 'ct_1', properties: JSON.parse(opts.body).properties });
    }
    if (url.endsWith('/tickets') && opts.method === 'POST') {
      return mockResponse({ id: 'tk_1', properties: JSON.parse(opts.body).properties }, 201);
    }
    if (url.endsWith('/calls') && opts.method === 'POST') {
      return mockResponse({ id: 'cl_1', properties: JSON.parse(opts.body).properties }, 201);
    }
    if (url.endsWith('/deals/dl_1') && opts.method === 'PATCH') {
      return mockResponse({ id: 'dl_1', properties: JSON.parse(opts.body).properties });
    }
    return mockResponse({ error: 'unexpected' }, 404);
  };

  const kit = createHubspotToolKit({ accessToken: 'hs_test_placeholder', fetchImpl });

  const search = await kit.callTool('hubspot_search_contacts', { email: 'ada@example.com' });
  assert.equal(search.ok, true);
  assert.equal(search.data.contacts[0].id, 'ct_1');

  const upsert = await kit.callTool('hubspot_upsert_contact', { email: 'ada@example.com', firstName: 'Ada' });
  assert.equal(upsert.ok, true);
  assert.equal(upsert.data.action, 'updated');

  const ticket = await kit.callTool('hubspot_create_ticket', { subject: 'Billing help', contactId: 'ct_1' });
  assert.equal(ticket.ok, true);
  assert.equal(ticket.data.id, 'tk_1');

  const call = await kit.callTool('hubspot_log_call_engagement', { title: 'Follow-up', body: 'Confirmed renewal', contactId: 'ct_1' });
  assert.equal(call.ok, true);
  assert.equal(call.data.id, 'cl_1');

  const deal = await kit.callTool('hubspot_update_deal', { dealId: 'dl_1', properties: { dealstage: 'closedwon' } });
  assert.equal(deal.ok, true);
  assert.equal(deal.data.properties.dealstage, 'closedwon');
});

test('hubspot validation, MCP tools/call, and signed session.completed webhook', async () => {
  const fetchImpl = async () => mockResponse({ id: 'cl_99', properties: {} }, 201);
  const kit = createHubspotToolKit({ accessToken: 'hs_test_placeholder', fetchImpl });

  const bad = await kit.callTool('hubspot_create_ticket', {});
  assert.equal(bad.ok, false);
  assert.match(bad.error, /subject/);

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 10,
    method: 'tools/call',
    params: { name: 'hubspot_log_call_engagement', arguments: { title: 'Call', body: 'Done' } }
  });
  assert.equal(rpc.result.isError, false);
  assert.equal(JSON.parse(rpc.result.content[0].text).id, 'cl_99');

  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_hs_1', summary: 'Qualified lead', duration_seconds: 120 });
  const sig = signGiggyWebhook(rawBody, 'wh_secret');
  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret: 'wh_secret' });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.logged, true);
  assert.equal(webhook.body.data.callId, 'cl_99');
});
