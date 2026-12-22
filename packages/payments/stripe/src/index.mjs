import crypto from 'node:crypto';
import { createToolKit, defineTool, providerFetch } from '@giggy-integrations/core-tools';

const FORBIDDEN_PCI_FIELDS = new Set([
  'pan',
  'cardnumber',
  'card_number',
  'cvc',
  'cvv',
  'securitycode',
  'security_code',
  'expmonth',
  'exp_month',
  'expyear',
  'exp_year',
  'expiry',
  'trackdata',
  'track_data',
  'rawcard',
  'raw_card'
]);

function assertPciSafe(obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const [key, value] of Object.entries(obj)) {
    const normalized = key.toLowerCase().replace(/[^a-z_]/g, '');
    if (FORBIDDEN_PCI_FIELDS.has(normalized)) {
      throw new Error(
        `PCI safety violation: field "${key}" is not allowed. Use Stripe Payment Links or hosted Checkout Sessions only.`
      );
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      assertPciSafe(value);
    }
  }
}

function toFormBody(params) {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    body.append(key, String(value));
  }
  return body.toString();
}

export function verifyStripeWebhookSignature(rawBody, signatureHeader, secret, toleranceSeconds = 300) {
  if (!rawBody || !signatureHeader || !secret) return false;
  const parts = String(signatureHeader).split(',').map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith('t='));
  const signatures = parts.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  if (!timestampPart || signatures.length === 0) return false;

  const timestamp = Number(timestampPart.slice(2));
  if (!Number.isFinite(timestamp)) return false;

  if (toleranceSeconds > 0) {
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) return false;
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const expected = crypto.createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');

  return signatures.some((sig) => {
    const sigBuf = Buffer.from(sig, 'utf8');
    return sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);
  });
}

export function createStripeToolKit({
  secretKey = process.env.STRIPE_SECRET_KEY,
  apiBaseUrl = 'https://api.stripe.com',
  fetchImpl = globalThis.fetch,
  onSessionCompleted
} = {}) {
  const baseUrl = apiBaseUrl.replace(/\/$/, '');

  const authHeaders = (contentType) => {
    if (!secretKey) throw new Error('Stripe secretKey is required');
    const headers = { Authorization: `Bearer ${secretKey}` };
    if (contentType) headers['Content-Type'] = contentType;
    return headers;
  };

  const tools = [
    defineTool({
      name: 'stripe_lookup_customer',
      description: 'Look up a Stripe customer by customerId or email address.',
      inputSchema: {
        type: 'object',
        properties: {
          customerId: { type: 'string' },
          email: { type: 'string' }
        },
        required: []
      },
      execute: async (input) => {
        assertPciSafe(input);
        const { customerId, email } = input;
        if (!customerId && !email) {
          throw new Error('Provide either customerId or email');
        }
        if (customerId) {
          const customer = await providerFetch(
            `${baseUrl}/v1/customers/${encodeURIComponent(customerId)}`,
            { method: 'GET', headers: authHeaders() },
            fetchImpl
          );
          return { found: true, customer };
        }
        const res = await providerFetch(
          `${baseUrl}/v1/customers?email=${encodeURIComponent(email)}&limit=1`,
          { method: 'GET', headers: authHeaders() },
          fetchImpl
        );
        const customer = res?.data?.[0] || null;
        return { found: Boolean(customer), customer };
      }
    }),
    defineTool({
      name: 'stripe_create_payment_link',
      description: 'Create a PCI-safe Stripe Payment Link for a price ID (never accepts raw card data).',
      inputSchema: {
        type: 'object',
        properties: {
          priceId: { type: 'string' },
          quantity: { type: 'number' },
          customerEmail: { type: 'string' },
          metadata: { type: 'object' }
        },
        required: ['priceId']
      },
      execute: async (input) => {
        assertPciSafe(input);
        const { priceId, quantity = 1, customerEmail, metadata = {} } = input;
        const form = {
          'line_items[0][price]': priceId,
          'line_items[0][quantity]': quantity
        };
        if (customerEmail) form['metadata[customer_email]'] = customerEmail;
        for (const [k, v] of Object.entries(metadata)) {
          form[`metadata[${k}]`] = v;
        }
        const link = await providerFetch(
          `${baseUrl}/v1/payment_links`,
          {
            method: 'POST',
            headers: authHeaders('application/x-www-form-urlencoded'),
            body: toFormBody(form)
          },
          fetchImpl
        );
        return { id: link.id, url: link.url, active: link.active };
      }
    }),
    defineTool({
      name: 'stripe_create_checkout_session',
      description: 'Create a hosted Stripe Checkout Session (PCI-safe; never accepts raw card data).',
      inputSchema: {
        type: 'object',
        properties: {
          priceId: { type: 'string' },
          quantity: { type: 'number' },
          successUrl: { type: 'string' },
          cancelUrl: { type: 'string' },
          customerEmail: { type: 'string' },
          mode: { type: 'string' },
          metadata: { type: 'object' }
        },
        required: ['priceId', 'successUrl', 'cancelUrl']
      },
      execute: async (input) => {
        assertPciSafe(input);
        const {
          priceId,
          quantity = 1,
          successUrl,
          cancelUrl,
          customerEmail,
          mode = 'payment',
          metadata = {}
        } = input;
        const form = {
          mode,
          success_url: successUrl,
          cancel_url: cancelUrl,
          'line_items[0][price]': priceId,
          'line_items[0][quantity]': quantity,
          customer_email: customerEmail
        };
        for (const [k, v] of Object.entries(metadata)) {
          form[`metadata[${k}]`] = v;
        }
        const session = await providerFetch(
          `${baseUrl}/v1/checkout/sessions`,
          {
            method: 'POST',
            headers: authHeaders('application/x-www-form-urlencoded'),
            body: toFormBody(form)
          },
          fetchImpl
        );
        return { id: session.id, url: session.url, status: session.status, mode: session.mode };
      }
    }),
    defineTool({
      name: 'stripe_get_invoice_status',
      description: 'Retrieve the status, amount due, and hosted URL for a Stripe invoice.',
      inputSchema: {
        type: 'object',
        properties: {
          invoiceId: { type: 'string' }
        },
        required: ['invoiceId']
      },
      execute: async (input) => {
        assertPciSafe(input);
        const { invoiceId } = input;
        const invoice = await providerFetch(
          `${baseUrl}/v1/invoices/${encodeURIComponent(invoiceId)}`,
          { method: 'GET', headers: authHeaders() },
          fetchImpl
        );
        return {
          id: invoice.id,
          status: invoice.status,
          amountDue: invoice.amount_due,
          amountPaid: invoice.amount_paid,
          currency: invoice.currency,
          hostedInvoiceUrl: invoice.hosted_invoice_url
        };
      }
    })
  ];

  const webhookHandlers = {
    'session.completed': async (payload, ctx) => {
      if (typeof onSessionCompleted === 'function') {
        return onSessionCompleted(payload, ctx);
      }
      return {
        recorded: true,
        sessionId: payload.session_id || payload.sessionId || null,
        paymentReference: payload.metadata?.payment_link_id || payload.metadata?.checkout_session_id || null
      };
    }
  };

  return createToolKit({
    name: 'giggy-stripe-toolkit',
    version: '1.0.0',
    provider: 'stripe',
    tools,
    webhookHandlers
  });
}
