import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildFive9SipConfig,
  handleFive9Webhook,
  buildFive9HandoffPayload,
  createFive9ToolKit
} from '../src/index.mjs';

test('buildFive9SipConfig returns valid BYOC SIP configuration', () => {
  const cfg = buildFive9SipConfig({
    trunkName: 'Giggy-Five9',
    terminationUri: 'sip:giggy.example.com:5061;transport=tls',
    dnisNumbers: ['+15550100300']
  });
  assert.equal(cfg.provider, 'five9');
  assert.equal(cfg.media.giggyOutputFormat, 'ulaw_8000');
  assert.throws(() => buildFive9SipConfig({ trunkName: 'MissingUri' }));
});

test('buildFive9HandoffPayload constructs skill transfer with CAVs', () => {
  const payload = buildFive9HandoffPayload({
    callId: 'f9-call-1',
    skill: 'Billing_Tier2',
    summary: 'Caller asked for invoice refund',
    cavs: { 'CRM.AccountId': 'acct_123' }
  });
  assert.equal(payload.action, 'TRANSFER');
  assert.equal(payload.targetSkill, 'Billing_Tier2');
  assert.equal(payload.callAttachedVariables['Giggy.Summary'], 'Caller asked for invoice refund');
  assert.equal(payload.callAttachedVariables['CRM.AccountId'], 'acct_123');
});

test('handleFive9Webhook verifies HMAC signature and parses event', async () => {
  const secret = 'five9-test-secret';
  const rawBody = JSON.stringify({ event: 'iva.turn', callId: 'f9-99', utterance: 'Talk to agent' });
  const sig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  const unauth = await handleFive9Webhook({ rawBody, signatureHeader: 'bad', secret });
  assert.equal(unauth.status, 401);

  const ok = await handleFive9Webhook({
    rawBody,
    signatureHeader: `sha256=${sig}`,
    secret,
    onEvent: async ({ callId }) => ({ action: 'TRANSFER', target: `queue-${callId}` })
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.response.action, 'TRANSFER');
});

test('createFive9ToolKit dispatches transfer tool with mocked provider fetch', async () => {
  let calledUrl = '';
  const mockFetch = async (url) => {
    calledUrl = url;
    return new Response(JSON.stringify({ accepted: true }), { status: 200 });
  };

  const kit = createFive9ToolKit({
    apiBaseUrl: 'https://five9.mock.local/svc',
    apiToken: 'mock_token',
    defaultSkill: 'Support_Tier1',
    fetchImpl: mockFetch
  });

  const res = await kit.callTool('five9_transfer_to_skill', {
    callId: 'f9-77',
    summary: 'Needs billing help'
  });
  assert.equal(res.ok, true);
  assert.equal(res.data.mode, 'dispatched');
  assert.ok(calledUrl.endsWith('/calls/f9-77/transfer'));
});
