import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createAirtableToolKit } from '../src/index.mjs';

function makeMockFetch(calls) {
  return async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ id: 'rec123', fields: { Name: 'Ada' } }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
}

test('airtable tools execute and validate inputs', async () => {
  const calls = [];
  const kit = createAirtableToolKit({
    apiKey: 'at-tok',
    baseId: 'appTest123',
    fetchImpl: makeMockFetch(calls)
  });

  const query = await kit.callTool('airtable_query_records', {
    table: 'Contacts',
    filter_by_formula: "{Email}='ada@example.com'"
  });
  assert.equal(query.ok, true);
  assert.match(calls[0].url, /\/v0\/appTest123\/Contacts\?maxRecords=25&filterByFormula=/);

  const create = await kit.callTool('airtable_create_record', {
    table: 'Contacts',
    fields: { Name: 'Ada' }
  });
  assert.equal(create.ok, true);
  assert.equal(calls[1].options.method, 'POST');

  const update = await kit.callTool('airtable_update_record', {
    table: 'Contacts',
    record_id: 'rec123',
    fields: { Status: 'Qualified' }
  });
  assert.equal(update.ok, true);
  assert.equal(calls[2].options.method, 'PATCH');

  const bad = await kit.callTool('airtable_create_record', { table: 'Contacts' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Missing required field: fields/);
});

test('airtable MCP tools/call and signed webhook', async () => {
  const calls = [];
  const kit = createAirtableToolKit({
    apiKey: 'at-tok',
    baseId: 'appTest123',
    fetchImpl: makeMockFetch(calls)
  });

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 11,
    method: 'tools/call',
    params: { name: 'airtable_query_records', arguments: { table: 'Contacts' } }
  });
  assert.equal(rpc.result.isError, false);

  const rawBody = JSON.stringify({
    event: 'session.completed',
    session_id: 'sess_at_1',
    summary: 'Logged call summary'
  });
  const secret = 'test_at_secret';
  const sig = signGiggyWebhook(rawBody, secret);

  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret });
  assert.equal(webhook.status, 200);
  assert.equal(calls[1].options.method, 'POST');
  assert.match(calls[1].url, /\/appTest123\/CallLogs$/);
});
