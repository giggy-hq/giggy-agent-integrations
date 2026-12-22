# @giggy-integrations/shopify

Shopify Admin & Storefront GraphQL integration for Giggy Voice Agents.

Status: Contract-tested (mocked responses; live provider qualification separate)

## Tools

- `shopify_search_products` — Search storefront products via Storefront GraphQL.
- `shopify_check_inventory` — Check inventory quantity by SKU or variant ID via Admin GraphQL.
- `shopify_get_order_status` — Look up order fulfillment and financial status.
- `shopify_create_cart_link` — Create a Storefront cart and return a hosted `checkoutUrl`.
- `shopify_initiate_return_note` — Append a return initiation note to an order.

## Environment Variables

- `SHOPIFY_SHOP_DOMAIN` — Store domain (e.g. `example-store.myshopify.com`).
- `SHOPIFY_ADMIN_ACCESS_TOKEN` — Shopify Admin API access token.
- `SHOPIFY_STOREFRONT_ACCESS_TOKEN` — Shopify Storefront API access token.
- `SHOPIFY_API_VERSION` — Optional API version (default `2025-01`).
- `GIGGY_WEBHOOK_SECRET` — Secret used to verify `x-giggy-signature` headers.

## Usage

```js
import { createShopifyToolKit } from '@giggy-integrations/shopify';

const kit = createShopifyToolKit({
  shopDomain: process.env.SHOPIFY_SHOP_DOMAIN,
  adminAccessToken: process.env.SHOPIFY_ADMIN_ACCESS_TOKEN,
  storefrontAccessToken: process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN
});

// MCP JSON-RPC, OpenAI tools for External Brain / LiveKit / Pipecat, and signed Giggy webhooks
const openaiTools = kit.listOpenAITools();
const rpc = await kit.handleMcpJsonRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: { name: 'shopify_search_products', arguments: { query: 'jacket' } }
});
const webhook = await kit.handleGiggyWebhook({ rawBody, signatureHeader, secret: process.env.GIGGY_WEBHOOK_SECRET });
```
