import test from 'node:test';
import assert from 'node:assert/strict';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createJotformToolKit, parseJotformWebhookToAgentContext } from '../src/index.mjs';

function makeMockFetch(calls) {
  return async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ responseCode: 200, content: { id: 'sub_1' } }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    });
  };
}

test('parseJotformWebhookToAgentContext extracts contact and fields', () => {
  const ctx = parseJotformWebhookToAgentContext({
    formID: '24001',
    submissionID: '5551234',
    rawRequest: JSON.stringify({
      q1_fullName: { first: 'Ada', last: 'Lovelace' },
      q2_email: 'ada@example.com',
      q3_phoneNumber: { full: '+15550101' },
      q4_interest: 'Voice AI Demo'
    })
  });

  assert.equal(ctx.source, 'jotform');
  assert.equal(ctx.form_id, '24001');
  assert.equal(ctx.submission_id, '5551234');
  assert.equal(ctx.contact.name, 'Ada Lovelace');
  assert.equal(ctx.contact.email, 'ada@example.com');
  assert.equal(ctx.contact.phone, '+15550101');
  assert.equal(ctx.fields.interest, 'Voice AI Demo');
});

test('jotform API tools, MCP tools/call, and signed webhook', async () => {
  const calls = [];
  const kit = createJotformToolKit({ apiKey: 'jf-key', fetchImpl: makeMockFetch(calls) });

  const single = await kit.callTool('jotform_get_submission', { submission_id: '5551234' });
  assert.equal(single.ok, true);
  assert.match(calls[0].url, /\/submission\/5551234$/);
  assert.equal(calls[0].options.headers.APIKEY, 'jf-key');

  const list = await kit.callTool('jotform_list_form_submissions', { form_id: '24001', limit: 5 });
  assert.equal(list.ok, true);
  assert.match(calls[1].url, /\/form\/24001\/submissions\?limit=5&offset=0$/);

  const bad = await kit.callTool('jotform_get_submission', {});
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Missing required field: submission_id/);

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'jotform_get_submission', arguments: { submission_id: '5551234' } }
  });
  assert.equal(rpc.result.isError, false);

  const rawBody = JSON.stringify({
    event: 'form.submitted',
    formID: '24001',
    submissionID: '5551234',
    answers: {
      1: { name: 'email', answer: 'grace@example.com' }
    }
  });
  const secret = 'test_jf_secret';
  const sig = signGiggyWebhook(rawBody, secret);

  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.contact.email, 'grace@example.com');
});
