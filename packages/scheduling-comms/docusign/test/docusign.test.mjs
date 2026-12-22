import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createDocusignToolKit } from '../src/index.mjs';

function mockResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(body);
    }
  };
}

test('docusign eSignature v2.1 tools execute via mocked fetch', async () => {
  const fetchImpl = async (url, opts) => {
    if (url.includes('/templates?')) {
      return mockResponse({ envelopeTemplates: [{ templateId: 'tpl_1', name: 'Service Agreement' }] });
    }
    if (url.endsWith('/envelopes') && opts.method === 'POST') {
      return mockResponse({ envelopeId: 'env_123', status: 'sent', uri: '/envelopes/env_123' }, 201);
    }
    if (url.includes('/envelopes/env_123')) {
      return mockResponse({ envelopeId: 'env_123', status: 'completed', emailSubject: 'Please sign' });
    }
    return mockResponse({ error: 'unexpected' }, 404);
  };

  const kit = createDocusignToolKit({
    accessToken: 'ds_test_placeholder',
    accountId: 'acc_123',
    fetchImpl
  });

  const tpls = await kit.callTool('docusign_list_templates', { searchText: 'Service' });
  assert.equal(tpls.ok, true);
  assert.equal(tpls.data.templates[0].templateId, 'tpl_1');

  const env = await kit.callTool('docusign_create_envelope_from_template', {
    templateId: 'tpl_1',
    emailSubject: 'Please sign',
    signerEmail: 'ada@example.com',
    signerName: 'Ada Lovelace'
  });
  assert.equal(env.ok, true);
  assert.equal(env.data.envelopeId, 'env_123');

  const status = await kit.callTool('docusign_get_envelope_status', { envelopeId: 'env_123' });
  assert.equal(status.ok, true);
  assert.equal(status.data.status, 'completed');
});

test('docusign validation, MCP tools/call, and signed webhook', async () => {
  const fetchImpl = async () => mockResponse({ envelopeId: 'env_5', status: 'delivered' });
  const kit = createDocusignToolKit({ accessToken: 'ds_test_placeholder', accountId: 'acc_1', fetchImpl });

  const bad = await kit.callTool('docusign_create_envelope_from_template', { templateId: 'tpl_1' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Missing required field/);

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 9,
    method: 'tools/call',
    params: { name: 'docusign_get_envelope_status', arguments: { envelopeId: 'env_5' } }
  });
  assert.equal(rpc.result.isError, false);
  assert.equal(JSON.parse(rpc.result.content[0].text).status, 'delivered');

  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_ds_1' });
  const sig = signGiggyWebhook(rawBody, 'wh_secret');
  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret: 'wh_secret' });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.recorded, true);
});
