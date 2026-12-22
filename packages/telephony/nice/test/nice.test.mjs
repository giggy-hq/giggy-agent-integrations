import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildNiceSipConfig,
  handleNiceVahRequest,
  buildNiceAgentTransfer,
  createNiceToolKit
} from '../src/index.mjs';

test('buildNiceSipConfig returns valid NiCE CXone BYOC SIP config', () => {
  const cfg = buildNiceSipConfig({
    trunkName: 'Giggy-NiCE',
    region: 'eu1',
    terminationUri: 'sip:giggy.example.com:5061;transport=tls'
  });
  assert.equal(cfg.provider, 'nice-cxone');
  assert.equal(cfg.region, 'eu1');
  assert.equal(cfg.media.giggyOutputFormat, 'ulaw_8000');
});

test('buildNiceAgentTransfer builds context-rich transfer payload', () => {
  const transfer = buildNiceAgentTransfer({
    contactId: 'nice-101',
    skillId: '2040',
    summary: 'Caller verified identity and needs account unlock',
    intent: 'account_unlock',
    customVariables: { tier: 'enterprise' }
  });
  assert.equal(transfer.nextAction, 'HANDOFF');
  assert.equal(transfer.destination.skillId, '2040');
  assert.equal(transfer.context.variables.tier, 'enterprise');
});

test('handleNiceVahRequest verifies HMAC and returns VAH prompt response', async () => {
  const secret = 'nice-test-secret';
  const rawBody = JSON.stringify({ contactId: 'nice-55', userInput: 'Reset my password' });
  const sig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  const unauth = await handleNiceVahRequest({ rawBody, signatureHeader: 'invalid', secret });
  assert.equal(unauth.status, 401);

  const ok = await handleNiceVahRequest({
    rawBody,
    signatureHeader: sig,
    secret,
    onTurn: async ({ userUtterance }) => ({
      prompt: `I can help you with: ${userUtterance}`,
      nextAction: 'CONTINUE',
      variables: { intent: 'password_reset' }
    })
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.prompts[0].text, 'I can help you with: Reset my password');
  assert.equal(ok.body.variables.intent, 'password_reset');
});

test('createNiceToolKit dispatches transfer tool with mocked provider fetch', async () => {
  let calledUrl = '';
  const mockFetch = async (url) => {
    calledUrl = url;
    return new Response(JSON.stringify({ transferred: true }), { status: 200 });
  };

  const kit = createNiceToolKit({
    apiBaseUrl: 'https://nice.mock.local/services/v26.0',
    accessToken: 'mock_access_token',
    defaultSkillId: '3001',
    fetchImpl: mockFetch
  });

  const res = await kit.callTool('nice_transfer_to_agent', {
    contactId: 'nice-88',
    summary: 'Escalation requested'
  });
  assert.equal(res.ok, true);
  assert.equal(res.data.mode, 'dispatched');
  assert.ok(calledUrl.endsWith('/contacts/nice-88/transfer'));
});
