import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  N8N_COMMUNITY_NODE,
  N8N_REFERENCE,
  buildN8nWorkflowBlueprint,
  createN8nToolKit,
  signGiggyWebhook
} from '../src/index.mjs';

test('references verified n8n-nodes-giggy community node and blueprint JSON is valid', () => {
  assert.equal(N8N_COMMUNITY_NODE, 'n8n-nodes-giggy');
  assert.equal(N8N_REFERENCE.packageName, 'n8n-nodes-giggy');

  const filePath = path.resolve(import.meta.dirname, '..', 'n8n-voice-agent-workflow.json');
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.equal(raw.meta.communityNode, 'n8n-nodes-giggy');
  assert.ok(Array.isArray(raw.nodes) && raw.nodes.length >= 3);

  const built = buildN8nWorkflowBlueprint({ webhookPath: 'custom-giggy' });
  assert.equal(built.nodes[0].parameters.path, 'custom-giggy');
});

test('createN8nToolKit triggers n8n webhook, callback, and verifies Giggy webhook HMAC', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, auth: init.headers.authorization, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ message: 'Workflow started' }), { status: 200 });
  };

  const kit = createN8nToolKit({
    defaultWebhookUrl: 'https://n8n.example.com/webhook/giggy-voice-agent',
    webhookToken: 'n8n-tok',
    fetchImpl: mockFetch
  });

  const trig = await kit.callTool('trigger_n8n_webhook', {
    event: 'session.completed',
    sessionId: 'sess_n8n_1',
    transcript: 'Thanks for calling'
  });
  assert.equal(trig.ok, true);
  assert.equal(calls[0].auth, 'Bearer n8n-tok');
  assert.equal(calls[0].body.community_node, 'n8n-nodes-giggy');

  const cb = await kit.callTool('send_external_brain_callback', {
    callbackUrl: 'https://n8n.example.com/webhook/callback',
    sessionId: 'sess_n8n_1',
    reply: 'Your appointment is confirmed.'
  });
  assert.equal(cb.ok, true);
  assert.equal(calls[1].body.reply, 'Your appointment is confirmed.');

  const rawBody = JSON.stringify({ event: 'call.escalated', session_id: 'sess_n8n_2' });
  const sig = signGiggyWebhook(rawBody, 'n8n-secret');
  const webhook = await kit.handleGiggyWebhook({
    rawBody,
    signatureHeader: `sha256=${sig}`,
    secret: 'n8n-secret'
  });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.event, 'call.escalated');
});
