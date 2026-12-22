import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createMailchimpToolKit } from '../src/index.mjs';

function mockResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return body === null ? '' : JSON.stringify(body);
    }
  };
}

test('mailchimp upsert, tag, and get member execute with MD5 hash', async () => {
  const email = 'Ada@Example.com';
  const expectedHash = crypto.createHash('md5').update('ada@example.com').digest('hex');
  const seenUrls = [];

  const fetchImpl = async (url, opts) => {
    seenUrls.push({ url, method: opts.method });
    if (opts.method === 'PUT') return mockResponse({ id: expectedHash, email_address: 'ada@example.com', status: 'subscribed' });
    if (opts.method === 'POST') return mockResponse(null, 204);
    if (opts.method === 'GET') return mockResponse({ id: expectedHash, email_address: 'ada@example.com', status: 'subscribed' });
    return mockResponse({ error: 'unexpected' }, 404);
  };

  const kit = createMailchimpToolKit({ apiKey: 'mc_test_placeholder', serverPrefix: 'us1', defaultListId: 'list_1', fetchImpl });

  const up = await kit.callTool('mailchimp_upsert_member', { email, firstName: 'Ada' });
  assert.equal(up.ok, true);
  assert.equal(up.data.id, expectedHash);

  const tag = await kit.callTool('mailchimp_tag_member', { email, tags: ['vip', 'voice-lead'] });
  assert.equal(tag.ok, true);
  assert.equal(tag.data.tags.length, 2);

  const get = await kit.callTool('mailchimp_get_member', { email });
  assert.equal(get.ok, true);
  assert.equal(get.data.status, 'subscribed');

  assert.ok(seenUrls.every((s) => s.url.includes(expectedHash)));
});

test('mailchimp validation, MCP tools/call, and signed follow-up webhook', async () => {
  const fetchImpl = async (_url, opts) => {
    if (opts.method === 'POST') return mockResponse(null, 204);
    return mockResponse({ id: 'h1', email_address: 'user@example.com', status: 'subscribed' });
  };
  const kit = createMailchimpToolKit({ apiKey: 'mc_test_placeholder', serverPrefix: 'us1', defaultListId: 'list_9', fetchImpl });

  const bad = await kit.callTool('mailchimp_tag_member', { email: 'user@example.com', tags: 'not-array' });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /array/);

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'mailchimp_get_member', arguments: { email: 'user@example.com' } }
  });
  assert.equal(rpc.result.isError, false);
  assert.equal(JSON.parse(rpc.result.content[0].text).status, 'subscribed');

  const rawBody = JSON.stringify({ event: 'session.completed', email: 'user@example.com', outcome: 'interested' });
  const sig = signGiggyWebhook(rawBody, 'wh_secret');
  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: sig, secret: 'wh_secret' });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.followedUp, true);
});
