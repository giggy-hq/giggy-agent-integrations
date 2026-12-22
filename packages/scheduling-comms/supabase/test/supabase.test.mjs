import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createSupabaseToolKit } from '../src/index.mjs';

function mockResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(body);
    }
  };
}

test('supabase PostgREST and pgvector tools execute via mocked fetch', async () => {
  const fetchImpl = async (url, opts) => {
    if (url.includes('/rest/v1/contacts') && opts.method === 'GET') {
      return mockResponse([{ id: 1, name: 'Grace' }]);
    }
    if (url.includes('/rest/v1/contacts') && opts.method === 'POST') {
      return mockResponse([{ id: 2, ...JSON.parse(opts.body) }], 201);
    }
    if (url.includes('/rest/v1/rpc/match_documents')) {
      return mockResponse([{ id: 'doc_1', content: 'Refund policy is 30 days', similarity: 0.91 }]);
    }
    return mockResponse({ error: 'unexpected' }, 404);
  };

  const kit = createSupabaseToolKit({
    url: 'https://example-project.supabase.co',
    serviceRoleKey: 'srk_test_placeholder',
    fetchImpl
  });

  const q = await kit.callTool('supabase_query_table', { table: 'contacts', limit: 5 });
  assert.equal(q.ok, true);
  assert.equal(q.data.rows[0].name, 'Grace');

  const ins = await kit.callTool('supabase_insert_row', { table: 'contacts', row: { name: 'Linus' } });
  assert.equal(ins.ok, true);
  assert.equal(ins.data.inserted[0].name, 'Linus');

  const rag = await kit.callTool('supabase_match_knowledge', { queryEmbedding: [0.1, 0.2, 0.3], matchCount: 3 });
  assert.equal(rag.ok, true);
  assert.equal(rag.data.matches[0].id, 'doc_1');
});

test('supabase validation, MCP tools/call, and session.completed webhook logger', async () => {
  let loggedRow = null;
  const fetchImpl = async (url, opts) => {
    if (url.includes('/rest/v1/giggy_sessions')) {
      loggedRow = JSON.parse(opts.body);
      return mockResponse([loggedRow], 201);
    }
    return mockResponse([{ id: 'doc_2', similarity: 0.88 }]);
  };

  const kit = createSupabaseToolKit({
    url: 'https://example-project.supabase.co',
    serviceRoleKey: 'srk_test_placeholder',
    fetchImpl
  });

  const invalid = await kit.callTool('supabase_match_knowledge', { queryEmbedding: 'invalid' });
  assert.equal(invalid.ok, false);
  assert.match(invalid.error, /array/);

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'supabase_match_knowledge', arguments: { queryEmbedding: [0.5, 0.5] } }
  });
  assert.equal(rpc.result.isError, false);
  assert.equal(JSON.parse(rpc.result.content[0].text).matches[0].id, 'doc_2');

  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_sb_1', summary: 'Answered FAQ' });
  const sig = signGiggyWebhook(rawBody, 'wh_secret');
  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret: 'wh_secret' });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.logged, true);
  assert.equal(loggedRow.session_id, 'sess_sb_1');
});
