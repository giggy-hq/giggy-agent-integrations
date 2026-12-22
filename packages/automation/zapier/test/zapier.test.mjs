import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ZAPIER_APP_ID,
  ZAPIER_APP_REFERENCE,
  normalizeZapierSubscription,
  normalizeZapierTriggerPayload,
  createZapierToolKit,
  signGiggyWebhook
} from '../src/index.mjs';

test('references existing giggy-examples/zapier App ID 253603', () => {
  assert.equal(ZAPIER_APP_ID, '253603');
  assert.equal(ZAPIER_APP_REFERENCE.examplePath, 'giggy-examples/zapier');
});

test('normalizeZapierSubscription and normalizeZapierTriggerPayload shape fields cleanly', () => {
  const sub = normalizeZapierSubscription({ targetUrl: 'https://hooks.zapier.com/hooks/catch/1/abc' });
  assert.equal(sub.appId, '253603');
  assert.equal(sub.event, 'session.completed');
  assert.equal(sub.active, true);

  const normalized = normalizeZapierTriggerPayload({
    event: 'session.completed',
    session_id: 'sess_42',
    caller_number: '+15551234567',
    summary: 'Resolved billing question',
    duration_seconds: 95
  });
  assert.equal(normalized.id, 'session.completed:sess_42');
  assert.equal(normalized.zapier_app_id, '253603');
  assert.equal(normalized.duration_seconds, 95);
});

test('createZapierToolKit triggers Catch Hook and handles signed Giggy webhook', async () => {
  let postedBody = null;
  const mockFetch = async (_url, init) => {
    postedBody = JSON.parse(init.body);
    return new Response(JSON.stringify({ status: 'success', id: 'zap_req_1' }), { status: 200 });
  };

  const kit = createZapierToolKit({
    defaultWebhookUrl: 'https://hooks.zapier.com/hooks/catch/1/mock',
    fetchImpl: mockFetch
  });

  const subRes = await kit.callTool('subscribe_zap_hook', {
    targetUrl: 'https://hooks.zapier.com/hooks/catch/1/sub',
    event: 'call.started'
  });
  assert.equal(subRes.ok, true);

  const unsubRes = await kit.callTool('unsubscribe_zap_hook', { id: subRes.data.id });
  assert.equal(unsubRes.ok, true);
  assert.equal(unsubRes.data.removed, true);

  const trigRes = await kit.callTool('trigger_zap_webhook', {
    event: 'session.completed',
    sessionId: 'sess_99',
    summary: 'Booked demo'
  });
  assert.equal(trigRes.ok, true);
  assert.equal(postedBody.session_id, 'sess_99');
  assert.equal(postedBody.zapier_app_id, '253603');

  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_99' });
  const sig = signGiggyWebhook(rawBody, 'zap-secret');
  const webhookOut = await kit.handleGiggyWebhook({
    rawBody,
    signatureHeader: `sha256=${sig}`,
    secret: 'zap-secret'
  });
  assert.equal(webhookOut.status, 200);
  assert.equal(webhookOut.body.data.session_id, 'sess_99');
});
