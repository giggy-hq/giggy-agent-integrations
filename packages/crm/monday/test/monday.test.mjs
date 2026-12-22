import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createMondayToolKit } from '../src/index.mjs';

function makeMockFetch(calls) {
  return async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ data: { id: '9001' } }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
}

test('monday GraphQL tools execute and validate inputs', async () => {
  const calls = [];
  const kit = createMondayToolKit({ apiToken: 'mon-tok', fetchImpl: makeMockFetch(calls) });

  const q = await kit.callTool('monday_query_items', { board_id: '12345', limit: 10 });
  assert.equal(q.ok, true);
  assert.equal(calls[0].url, 'https://api.monday.com/v2');
  assert.match(calls[0].options.body, /items_page/);

  const create = await kit.callTool('monday_create_item', {
    board_id: '12345',
    item_name: 'New Lead',
    column_values: { status: { label: 'New' } }
  });
  assert.equal(create.ok, true);
  assert.match(calls[1].options.body, /create_item/);

  const upd = await kit.callTool('monday_update_columns', {
    board_id: '12345',
    item_id: '9001',
    column_values: { status: { label: 'Contacted' } }
  });
  assert.equal(upd.ok, true);
  assert.match(calls[2].options.body, /change_multiple_column_values/);

  const comment = await kit.callTool('monday_add_update', { item_id: '9001', body: 'Called prospect' });
  assert.equal(comment.ok, true);
  assert.match(calls[3].options.body, /create_update/);

  const bad = await kit.callTool('monday_add_update', { item_id: '9001' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Missing required field: body/);
});

test('monday MCP tools/call and signed webhook', async () => {
  const calls = [];
  const kit = createMondayToolKit({ apiToken: 'mon-tok', fetchImpl: makeMockFetch(calls) });

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: { name: 'monday_add_update', arguments: { item_id: '9001', body: 'MCP update' } }
  });
  assert.equal(rpc.result.isError, false);

  const rawBody = JSON.stringify({
    event: 'session.completed',
    session_id: 'sess_mon_1',
    summary: 'Follow-up scheduled',
    metadata: { item_id: '9001' }
  });
  const secret = 'test_mon_secret';
  const sig = signGiggyWebhook(rawBody, secret);

  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret });
  assert.equal(webhook.status, 200);
  assert.match(calls[1].options.body, /create_update/);
});
