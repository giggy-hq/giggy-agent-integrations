import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createZohoToolKit } from '../src/index.mjs';

function makeMockFetch(calls) {
  return async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ data: [{ status: 'success', details: { id: 'ZOHO123' } }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
}

test('zoho region URLs and tool execution', async () => {
  const calls = [];
  const kitEu = createZohoToolKit({ accessToken: 'tok-eu', region: 'eu', fetchImpl: makeMockFetch(calls) });
  const kitIn = createZohoToolKit({ accessToken: 'tok-in', region: 'in', fetchImpl: makeMockFetch(calls) });

  assert.throws(() => createZohoToolKit({ accessToken: 'tok', region: 'jp' }), /Unsupported Zoho region/);

  const search = await kitEu.callTool('zoho_search_records', { module: 'Leads', email: 'test@example.com' });
  assert.equal(search.ok, true);
  assert.match(calls[0].url, /^https:\/\/www\.zohoapis\.eu\/crm\/v6\/Leads\/search\?/);
  assert.equal(calls[0].options.headers.authorization, 'Zoho-oauthtoken tok-eu');

  const upsert = await kitIn.callTool('zoho_upsert_lead', { last_name: 'Patel', email: 'patel@example.com' });
  assert.equal(upsert.ok, true);
  assert.match(calls[1].url, /^https:\/\/www\.zohoapis\.in\/crm\/v6\/Leads\/upsert$/);

  const call = await kitEu.callTool('zoho_log_call', { subject: 'Intro call', call_type: 'Outbound' });
  assert.equal(call.ok, true);
  assert.match(calls[2].url, /\/Calls$/);

  const deal = await kitEu.callTool('zoho_update_deal', { deal_id: 'D1', stage: 'Qualification', amount: 5000 });
  assert.equal(deal.ok, true);
  assert.match(calls[3].url, /\/Deals\/D1$/);

  const invalid = await kitEu.callTool('zoho_upsert_lead', { company: 'NoName' });
  assert.equal(invalid.ok, false);
  assert.match(invalid.error, /Missing required field: last_name/);
});

test('zoho MCP tools/call and signed webhook', async () => {
  const calls = [];
  const kit = createZohoToolKit({ accessToken: 'tok-us', region: 'us', fetchImpl: makeMockFetch(calls) });

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'zoho_update_deal', arguments: { deal_id: 'D99', stage: 'Closed Won' } }
  });
  assert.equal(rpc.result.isError, false);
  assert.match(calls[0].url, /^https:\/\/www\.zohoapis\.com\/crm\/v6\/Deals\/D99$/);

  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_zoho_1', summary: 'Qualified lead' });
  const secret = 'test_zoho_secret';
  const sig = signGiggyWebhook(rawBody, secret);

  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret });
  assert.equal(webhook.status, 200);
  assert.match(calls[1].url, /\/Calls$/);
});
