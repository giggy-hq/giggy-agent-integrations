import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createAsanaToolKit } from '../src/index.mjs';

function makeMockFetch(calls) {
  return async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ data: { gid: 'task_123' } }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
}

test('asana tools execute and validate inputs', async () => {
  const calls = [];
  const kit = createAsanaToolKit({ accessToken: 'asana-tok', fetchImpl: makeMockFetch(calls) });

  const list = await kit.callTool('asana_list_tasks', { project_gid: 'proj_1' });
  assert.equal(list.ok, true);
  assert.match(calls[0].url, /\/tasks\?project=proj_1/);

  const create = await kit.callTool('asana_create_task', { name: 'Follow up', projects: ['proj_1'] });
  assert.equal(create.ok, true);
  assert.equal(calls[1].options.method, 'POST');

  const update = await kit.callTool('asana_update_task', { task_gid: 'task_123', completed: true });
  assert.equal(update.ok, true);
  assert.equal(calls[2].options.method, 'PUT');

  const comment = await kit.callTool('asana_add_comment', { task_gid: 'task_123', text: 'Called customer' });
  assert.equal(comment.ok, true);
  assert.match(calls[3].url, /\/tasks\/task_123\/stories$/);

  const bad = await kit.callTool('asana_add_comment', { task_gid: 'task_123' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Missing required field: text/);
});

test('asana MCP tools/call and signed webhook', async () => {
  const calls = [];
  const kit = createAsanaToolKit({ accessToken: 'asana-tok', fetchImpl: makeMockFetch(calls) });

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 9,
    method: 'tools/call',
    params: { name: 'asana_list_tasks', arguments: { project_gid: 'proj_1' } }
  });
  assert.equal(rpc.result.isError, false);

  const rawBody = JSON.stringify({
    event: 'session.completed',
    session_id: 'sess_asana_1',
    summary: 'Task confirmed',
    metadata: { task_gid: 'task_123' }
  });
  const secret = 'test_asana_secret';
  const sig = signGiggyWebhook(rawBody, secret);

  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret });
  assert.equal(webhook.status, 200);
  assert.match(calls[1].url, /\/tasks\/task_123\/stories$/);
});
