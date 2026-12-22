import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createPipedriveToolKit } from '../src/index.mjs';

function makeMockFetch(calls) {
  return async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ success: true, data: { id: 42 } }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
}

test('pipedrive tools execute and validate inputs', async () => {
  const calls = [];
  const kit = createPipedriveToolKit({ apiToken: 'pd-tok', fetchImpl: makeMockFetch(calls) });

  const find = await kit.callTool('pipedrive_find_person', { term: 'Ada' });
  assert.equal(find.ok, true);
  assert.match(calls[0].url, /\/persons\/search\?term=Ada/);

  const deal = await kit.callTool('pipedrive_create_deal', { title: 'Voice Rollout', value: 12000, currency: 'USD' });
  assert.equal(deal.ok, true);
  assert.match(calls[1].url, /\/deals$/);

  const act = await kit.callTool('pipedrive_add_call_activity', { subject: 'Discovery call', deal_id: 42 });
  assert.equal(act.ok, true);
  assert.match(calls[2].url, /\/activities$/);

  const note = await kit.callTool('pipedrive_add_note', { content: 'Interested in Q2 pilot', deal_id: 42 });
  assert.equal(note.ok, true);
  assert.match(calls[3].url, /\/notes$/);

  const bad = await kit.callTool('pipedrive_create_deal', { value: 100 });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Missing required field: title/);
});

test('pipedrive MCP tools/call and signed webhook', async () => {
  const calls = [];
  const kit = createPipedriveToolKit({ apiToken: 'pd-tok', fetchImpl: makeMockFetch(calls) });

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'pipedrive_add_note', arguments: { content: 'Follow up Friday' } }
  });
  assert.equal(rpc.result.isError, false);

  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_pd_1', summary: 'Booked demo' });
  const secret = 'test_pd_secret';
  const sig = signGiggyWebhook(rawBody, secret);

  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret });
  assert.equal(webhook.status, 200);
  assert.match(calls[1].url, /\/activities$/);
});
