# @giggy-integrations/stripe

PCI-safe Stripe Voice Commerce integration for Giggy Voice Agents. Raw card numbers (PAN), CVC, and expiry fields are explicitly rejected; payments are collected strictly through Stripe Payment Links and hosted Checkout Sessions.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `stripe_lookup_customer` — Look up a customer by `customerId` or `email`.
- `stripe_create_payment_link` — Create a PCI-safe Stripe Payment Link for a `priceId` and `quantity`.
- `stripe_create_checkout_session` — Create a hosted Stripe Checkout Session (`payment` or `subscription`).
- `stripe_get_invoice_status` — Fetch the payment status and hosted URL for an invoice.

## Environment Variables

- `STRIPE_SECRET_KEY` — Stripe secret API key.
- `STRIPE_WEBHOOK_SECRET` — Stripe webhook signing secret for `verifyStripeWebhookSignature`.
- `STRIPE_API_BASE_URL` — Optional override (default `https://api.stripe.com`).
- `GIGGY_WEBHOOK_SECRET` — Secret used to verify `x-giggy-signature` headers.

## Usage

```js
import { createStripeToolKit, verifyStripeWebhookSignature } from '@giggy-integrations/stripe';

const kit = createStripeToolKit({ secretKey: process.env.STRIPE_SECRET_KEY });

// MCP JSON-RPC
const res = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'stripe_lookup_customer', arguments: { email: 'ada@example.com' } }
});

// External Brain / LiveKit / Pipecat OpenAI tool definitions
const openaiTools = kit.listOpenAITools();

// Signed Giggy post-session webhook
const webhook = await kit.handleGiggyWebhook({
  rawBody,
  signatureHeader,
  secret: process.env.GIGGY_WEBHOOK_SECRET
});

// Direct Stripe webhook signature check
const valid = verifyStripeWebhookSignature(rawBody, stripeSigHeader, process.env.STRIPE_WEBHOOK_SECRET);
```
