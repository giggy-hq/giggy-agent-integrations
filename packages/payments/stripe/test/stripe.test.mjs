import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { signGiggyWebhook } from '@giggy-integrations/core-tools';
import { createStripeToolKit, verifyStripeWebhookSignature } from '../src/index.mjs';

function mockResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(body);
    }
  };
}

test('stripe tools execute with mocked fetch and enforce PCI safety', async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, opts });
    if (url.includes('/v1/customers?')) {
      return mockResponse({ data: [{ id: 'cus_123', email: 'ada@example.com' }] });
    }
    if (url.endsWith('/v1/payment_links')) {
      return mockResponse({ id: 'plink_123', url: 'https://buy.stripe.com/test_abc', active: true });
    }
    if (url.endsWith('/v1/checkout/sessions')) {
      return mockResponse({ id: 'cs_123', url: 'https://checkout.stripe.com/pay/cs_123', status: 'open', mode: 'payment' });
    }
    if (url.includes('/v1/invoices/in_123')) {
      return mockResponse({
        id: 'in_123',
        status: 'open',
        amount_due: 4900,
        amount_paid: 0,
        currency: 'usd',
        hosted_invoice_url: 'https://invoice.stripe.com/i/test'
      });
    }
    return mockResponse({ error: 'unexpected url' }, 404);
  };

  const kit = createStripeToolKit({ secretKey: 'test_secret_placeholder', fetchImpl });

  const lookup = await kit.callTool('stripe_lookup_customer', { email: 'ada@example.com' });
  assert.equal(lookup.ok, true);
  assert.equal(lookup.data.customer.id, 'cus_123');

  const link = await kit.callTool('stripe_create_payment_link', { priceId: 'price_123', quantity: 2 });
  assert.equal(link.ok, true);
  assert.equal(link.data.url, 'https://buy.stripe.com/test_abc');

  const session = await kit.callTool('stripe_create_checkout_session', {
    priceId: 'price_123',
    successUrl: 'https://example.com/ok',
    cancelUrl: 'https://example.com/cancel'
  });
  assert.equal(session.ok, true);
  assert.equal(session.data.id, 'cs_123');

  const invoice = await kit.callTool('stripe_get_invoice_status', { invoiceId: 'in_123' });
  assert.equal(invoice.ok, true);
  assert.equal(invoice.data.amountDue, 4900);

  // Explicit PCI rejection
  const pciBlocked = await kit.callTool('stripe_create_payment_link', {
    priceId: 'price_123',
    card_number: '4242000000000000'
  });
  assert.equal(pciBlocked.ok, false);
  assert.match(pciBlocked.error, /PCI safety violation/i);

  const cvcBlocked = await kit.callTool('stripe_create_checkout_session', {
    priceId: 'price_123',
    successUrl: 'https://example.com/ok',
    cancelUrl: 'https://example.com/cancel',
    metadata: { cvc: '123' }
  });
  assert.equal(cvcBlocked.ok, false);
  assert.match(cvcBlocked.error, /PCI safety violation/i);

  assert.equal(calls.length, 4);
});

test('stripe input validation, MCP tools/call, and signed webhooks', async () => {
  const fetchImpl = async () => mockResponse({ id: 'in_456', status: 'paid', amount_due: 0, amount_paid: 2500, currency: 'usd' });
  const kit = createStripeToolKit({ secretKey: 'test_secret_placeholder', fetchImpl });

  const invalid = await kit.callTool('stripe_create_payment_link', {});
  assert.equal(invalid.ok, false);
  assert.match(invalid.error, /priceId/);

  const rpc = await kit.handleMcpJsonRpc({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'stripe_get_invoice_status', arguments: { invoiceId: 'in_456' } }
  });
  assert.equal(rpc.result.isError, false);
  assert.equal(JSON.parse(rpc.result.content[0].text).status, 'paid');

  // Giggy signed webhook
  const rawBody = JSON.stringify({ event: 'session.completed', session_id: 'sess_1', metadata: { payment_link_id: 'plink_123' } });
  const sig = signGiggyWebhook(rawBody, 'giggy_wh_secret');
  const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader: `sha256=${sig}`, secret: 'giggy_wh_secret' });
  assert.equal(webhook.status, 200);
  assert.equal(webhook.body.data.paymentReference, 'plink_123');

  // Stripe webhook signature verification
  const ts = Math.floor(Date.now() / 1000);
  const stripeSecret = 'whsec_test_placeholder';
  const expected = crypto.createHmac('sha256', stripeSecret).update(`${ts}.${rawBody}`, 'utf8').digest('hex');
  assert.equal(verifyStripeWebhookSignature(rawBody, `t=${ts},v1=${expected}`, stripeSecret), true);
  assert.equal(verifyStripeWebhookSignature(rawBody, `t=${ts},v1=bad`, stripeSecret), false);
});
